-- =============================================================================
-- Raffles + tickets business rules (ported from apps/api/app/modules/raffles
-- and apps/api/app/modules/tickets use cases/services).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Internal: locked, owner-scoped lookups
-- ---------------------------------------------------------------------------

create or replace function private.get_owned_raffle(p_raffle_id uuid, p_owner uuid, p_lock boolean default false)
returns public.raffles
language plpgsql
set search_path = ''
as $$
declare
  v_raffle public.raffles;
begin
  if p_lock then
    select * into v_raffle from public.raffles r
    where r.id = p_raffle_id and r.owner_id = p_owner and r.deleted_at is null
    for update;
  else
    select * into v_raffle from public.raffles r
    where r.id = p_raffle_id and r.owner_id = p_owner and r.deleted_at is null;
  end if;
  if v_raffle.id is null then
    perform private.fail(404, 'Raffle not found.');
  end if;
  return v_raffle;
end;
$$;

-- Ticket row lock (SELECT ... FOR UPDATE) so concurrent writers serialize.
-- p_owner null = no owner scope (public reservation path).
create or replace function private.lock_ticket(p_ticket_id uuid, p_owner uuid)
returns public.tickets
language plpgsql
set search_path = ''
as $$
declare
  v_ticket public.tickets;
begin
  select * into v_ticket from public.tickets t
  where t.id = p_ticket_id
    and t.deleted_at is null
    and (p_owner is null or t.owner_id = p_owner)
  for update;
  if v_ticket.id is null then
    perform private.fail(404, 'Ticket not found.');
  end if;
  return v_ticket;
end;
$$;

create or replace function private.ensure_raffle_open(p_raffle_id uuid)
returns public.raffles
language plpgsql
set search_path = ''
as $$
declare
  v_raffle public.raffles;
begin
  select * into v_raffle from public.raffles r
  where r.id = p_raffle_id and r.deleted_at is null;
  if v_raffle.id is null or v_raffle.status <> 'published' then
    perform private.fail(409, 'This raffle is not published yet; tickets cannot be reserved.');
  end if;
  return v_raffle;
end;
$$;

create or replace function private.ensure_ticket_mutable(p_ticket public.tickets)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_ticket.status in ('paid', 'winner') then
    perform private.fail(409, 'A paid or winning ticket cannot be modified.');
  end if;
end;
$$;

-- Collaborator must be live and linked to the raffle. Admin (p_owner set):
-- owned by the organizer, inactive allowed. Public (p_owner null): active.
create or replace function private.ensure_collaborator_in_raffle(
  p_collaborator_id uuid, p_raffle_id uuid, p_owner uuid
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_collaborator_id is null then
    return;
  end if;
  if not exists (
    select 1
    from public.collaborators c
    join public.collaborator_raffles cr
      on cr.collaborator_id = c.id and cr.deleted_at is null
    where c.id = p_collaborator_id
      and c.deleted_at is null
      and cr.raffle_id = p_raffle_id
      and (case when p_owner is null then c.is_active else c.owner_id = p_owner end)
  ) then
    perform private.fail(404, 'Collaborator not found for this raffle.');
  end if;
end;
$$;

-- The participant must belong to the ticket's organizer (the old API only
-- relied on the FK, so another organizer's participant could be attached).
create or replace function private.ensure_participant_owned(p_participant_id uuid, p_owner uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_participant_id is null then
    return;
  end if;
  if not exists (
    select 1 from public.participants p
    where p.id = p_participant_id and p.owner_id is not distinct from p_owner and p.deleted_at is null
  ) then
    perform private.fail(404, 'Participant not found.');
  end if;
end;
$$;

-- Shared reservation rule (admin + public). Reservations now expire at the
-- raffle's draw date (migration 0013 of the old app), not after a fixed TTL.
create or replace function private.reserve_ticket(
  p_ticket_id uuid, p_participant_id uuid, p_collaborator_id uuid, p_owner uuid
)
returns public.tickets
language plpgsql
set search_path = ''
as $$
declare
  v_ticket public.tickets := private.lock_ticket(p_ticket_id, p_owner);
  v_raffle public.raffles := private.ensure_raffle_open(v_ticket.raffle_id);
begin
  perform private.ensure_collaborator_in_raffle(p_collaborator_id, v_ticket.raffle_id, p_owner);
  if v_ticket.status <> 'available' then
    perform private.fail(409, 'Ticket is not available for reservation.');
  end if;
  perform private.ensure_participant_owned(p_participant_id, v_ticket.owner_id);

  update public.tickets t set
    status = 'reserved',
    participant_id = p_participant_id,
    collaborator_id = p_collaborator_id,
    reserved_at = now(),
    expires_at = v_raffle.draw_date
  where t.id = v_ticket.id
  returning * into v_ticket;
  return v_ticket;
end;
$$;

create or replace function private.release_ticket(p_ticket_id uuid)
returns public.tickets
language sql
set search_path = ''
as $$
  update public.tickets t set
    status = 'available',
    participant_id = null,
    collaborator_id = null,
    reserved_at = null,
    expires_at = null
  where t.id = p_ticket_id
  returning *;
$$;

-- Hard delete of a raffle and its tickets (manual delete and cleanup sweep).
create or replace function private.hard_delete_raffle(p_raffle_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.raffles r set winner_ticket_id = null where r.id = p_raffle_id;
  delete from public.tickets t where t.raffle_id = p_raffle_id;
  delete from public.raffles r where r.id = p_raffle_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Raffles (admin)
-- ---------------------------------------------------------------------------

create or replace function public.create_raffle(
  p_title text,
  p_total_tickets integer,
  p_draw_date timestamptz,
  p_description text default '',
  p_prize text default '',
  p_ticket_price numeric default 0,
  p_starting_number integer default 1,
  p_publish_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_raffle public.raffles;
begin
  insert into public.raffles (
    owner_id, title, description, prize, ticket_price, total_tickets,
    starting_number, draw_date, publish_at, status, public_slug
  ) values (
    v_uid, p_title, coalesce(p_description, ''), coalesce(p_prize, ''),
    coalesce(p_ticket_price, 0), p_total_tickets, coalesce(p_starting_number, 1),
    p_draw_date, p_publish_at, 'draft', private.unique_raffle_slug(p_title)
  )
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

-- Partial update; a null argument means "leave unchanged" (old RaffleUpdate).
create or replace function public.update_raffle(
  p_raffle_id uuid,
  p_title text default null,
  p_description text default null,
  p_prize text default null,
  p_ticket_price numeric default null,
  p_total_tickets integer default null,
  p_draw_date timestamptz default null,
  p_publish_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
begin
  if v_raffle.status <> 'draft' then
    perform private.fail(409, 'Raffle can only be modified while in draft.');
  end if;
  update public.raffles r set
    title = coalesce(p_title, r.title),
    description = coalesce(p_description, r.description),
    prize = coalesce(p_prize, r.prize),
    ticket_price = coalesce(p_ticket_price, r.ticket_price),
    total_tickets = coalesce(p_total_tickets, r.total_tickets),
    draw_date = coalesce(p_draw_date, r.draw_date),
    publish_at = coalesce(p_publish_at, r.publish_at)
  where r.id = v_raffle.id
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

create or replace function public.delete_raffle(p_raffle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
begin
  if exists (
    select 1 from public.tickets t
    where t.raffle_id = v_raffle.id and t.participant_id is not null and t.deleted_at is null
  ) then
    perform private.fail(409, 'Raffle has tickets with participants and cannot be deleted.');
  end if;
  perform private.hard_delete_raffle(v_raffle.id);
  return jsonb_build_object('deleted', true);
end;
$$;

create or replace function public.generate_tickets(p_raffle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
begin
  if v_raffle.status <> 'draft' then
    perform private.fail(409, 'Raffle can only be modified while in draft.');
  end if;
  if exists (select 1 from public.tickets t where t.raffle_id = v_raffle.id and t.deleted_at is null) then
    perform private.fail(409, 'Tickets have already been generated for this raffle.');
  end if;
  if v_raffle.total_tickets not between 1 and 100000 then
    perform private.fail(400, 'Ticket quantity must be between 1 and 100000.');
  end if;

  insert into public.tickets (owner_id, raffle_id, number, status)
  select v_raffle.owner_id, v_raffle.id, n, 'available'
  from generate_series(v_raffle.starting_number, v_raffle.starting_number + v_raffle.total_tickets - 1) as n;

  return jsonb_build_object('raffle_id', v_raffle.id, 'generated', v_raffle.total_tickets);
end;
$$;

-- Shared publish precondition (manual publish + scheduled sweep).
create or replace function private.can_publish(p_raffle public.raffles)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_raffle.status = 'draft'
    and (p_raffle.publish_at is null or p_raffle.publish_at <= now())
    and exists (
      select 1 from public.tickets t where t.raffle_id = p_raffle.id and t.deleted_at is null
    );
$$;

create or replace function public.publish_raffle(p_raffle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
begin
  if not private.can_publish(v_raffle) then
    perform private.fail(409, 'Raffle cannot be published in its current state.');
  end if;
  update public.raffles r set status = 'published' where r.id = v_raffle.id
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

-- A paid ticket number closes the raffle (ticket -> winner) in one
-- transaction; any other existing number only records the attempt.
create or replace function public.register_winner(p_raffle_id uuid, p_ticket_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
  v_ticket public.tickets;
begin
  if v_raffle.status <> 'published' then
    perform private.fail(409, 'Raffle must be published to register a winner.');
  end if;
  if p_ticket_number is null or p_ticket_number < 0 then
    perform private.fail(422, 'ticket_number must be a non-negative integer.');
  end if;

  select * into v_ticket from public.tickets t
  where t.raffle_id = v_raffle.id and t.number = p_ticket_number and t.deleted_at is null
  for update;
  if v_ticket.id is null then
    perform private.fail(404, 'No ticket with that number exists in this raffle.');
  end if;

  if v_ticket.status = 'paid' then
    update public.tickets t set status = 'winner', winner_at = now()
    where t.id = v_ticket.id
    returning * into v_ticket;
    update public.raffles r set status = 'closed', closed_at = now(), winner_ticket_id = v_ticket.id
    where r.id = v_raffle.id;
    return jsonb_build_object(
      'valid', true,
      'ticket_number', v_ticket.number,
      'participant_id', v_ticket.participant_id,
      'winner_at', v_ticket.winner_at
    );
  end if;

  update public.raffles r set winner_ticket_id = v_ticket.id where r.id = v_raffle.id;
  return jsonb_build_object(
    'valid', false,
    'ticket_number', v_ticket.number,
    'participant_id', v_ticket.participant_id,
    'winner_at', null
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Tickets (admin)
-- ---------------------------------------------------------------------------

create or replace function public.reserve_ticket(
  p_ticket_id uuid, p_participant_id uuid default null, p_collaborator_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return private.ticket_json(
    private.reserve_ticket(p_ticket_id, p_participant_id, p_collaborator_id, private.require_uid())
  );
end;
$$;

create or replace function public.set_ticket_collaborator(p_ticket_id uuid, p_collaborator_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets := private.lock_ticket(p_ticket_id, private.require_uid());
begin
  perform private.ensure_collaborator_in_raffle(p_collaborator_id, v_ticket.raffle_id, v_ticket.owner_id);
  perform private.ensure_ticket_mutable(v_ticket);
  if v_ticket.status <> 'reserved' then
    perform private.fail(409, 'Only a reserved ticket can have its collaborator changed.');
  end if;
  update public.tickets t set collaborator_id = p_collaborator_id
  where t.id = v_ticket.id
  returning * into v_ticket;
  return private.ticket_json(v_ticket);
end;
$$;

create or replace function public.cancel_ticket_reservation(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets := private.lock_ticket(p_ticket_id, private.require_uid());
begin
  perform private.ensure_ticket_mutable(v_ticket);
  if v_ticket.status <> 'reserved' then
    perform private.fail(409, 'Ticket is not currently reserved.');
  end if;
  return private.ticket_json(private.release_ticket(v_ticket.id));
end;
$$;

-- Removing the participant releases the ticket (same rule as cancelling).
create or replace function public.unassign_ticket_participant(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.cancel_ticket_reservation(p_ticket_id);
end;
$$;

create or replace function public.mark_ticket_paid(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets := private.lock_ticket(p_ticket_id, private.require_uid());
begin
  perform private.ensure_raffle_open(v_ticket.raffle_id);
  perform private.ensure_ticket_mutable(v_ticket);
  if v_ticket.status <> 'reserved' then
    perform private.fail(409, 'Only a reserved ticket can be marked as paid.');
  end if;
  update public.tickets t set status = 'paid', sold_at = now(), expires_at = null
  where t.id = v_ticket.id
  returning * into v_ticket;
  return private.ticket_json(v_ticket);
end;
$$;

-- AVAILABLE -> reserved for the participant; RESERVED -> participant swapped.
create or replace function public.assign_ticket_participant(p_ticket_id uuid, p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets := private.lock_ticket(p_ticket_id, private.require_uid());
  v_raffle public.raffles := private.ensure_raffle_open(v_ticket.raffle_id);
begin
  perform private.ensure_ticket_mutable(v_ticket);
  perform private.ensure_participant_owned(p_participant_id, v_ticket.owner_id);

  if v_ticket.status = 'available' then
    update public.tickets t set
      status = 'reserved',
      participant_id = p_participant_id,
      collaborator_id = null,
      reserved_at = now(),
      expires_at = v_raffle.draw_date
    where t.id = v_ticket.id
    returning * into v_ticket;
  elsif v_ticket.status = 'reserved' then
    update public.tickets t set participant_id = p_participant_id
    where t.id = v_ticket.id
    returning * into v_ticket;
  else
    perform private.fail(409, 'Ticket cannot be assigned a participant in its current state.');
  end if;
  return private.ticket_json(v_ticket);
end;
$$;

grant execute on function
  public.create_raffle(text, integer, timestamptz, text, text, numeric, integer, timestamptz),
  public.update_raffle(uuid, text, text, text, numeric, integer, timestamptz, timestamptz),
  public.delete_raffle(uuid),
  public.generate_tickets(uuid),
  public.publish_raffle(uuid),
  public.register_winner(uuid, integer),
  public.reserve_ticket(uuid, uuid, uuid),
  public.set_ticket_collaborator(uuid, uuid),
  public.cancel_ticket_reservation(uuid),
  public.unassign_ticket_participant(uuid),
  public.mark_ticket_paid(uuid),
  public.assign_ticket_participant(uuid, uuid)
to authenticated;
