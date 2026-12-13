-- Imported data has two different people that share one phone (both with paid
-- tickets). Keep them as they are: the "one live participant per phone and
-- organizer" rule moves from a unique index to a transaction lock, which
-- protects every new write just as well (same as the old backend's app-level
-- check, now race-free).

drop index public.ux_participants_owner_phone_live;
create index ix_participants_owner_phone_live
  on public.participants (owner_id, phone)
  where deleted_at is null;

-- Serializes writers of the same (organizer, phone) until the transaction ends.
create or replace function private.lock_phone(p_owner uuid, p_phone text)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(p_owner::text || '|' || p_phone, 0));
$$;

create or replace function private.ensure_phone_free(p_owner uuid, p_phone text, p_exclude uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform private.lock_phone(p_owner, p_phone);
  if exists (
    select 1 from public.participants p
    where p.owner_id = p_owner and p.phone = p_phone and p.deleted_at is null
      and (p_exclude is null or p.id <> p_exclude)
  ) then
    perform private.fail(409, 'A participant with this phone already exists.');
  end if;
end;
$$;

create or replace function public.public_reserve(
  p_slug text,
  p_ticket_number integer,
  p_full_name text,
  p_phone text,
  p_collaborator_id uuid,
  p_email text default null,
  p_document text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles;
  v_ticket_id uuid;
  v_phone text := btrim(coalesce(p_phone, ''));
  v_participant_id uuid;
  v_ticket public.tickets;
begin
  perform private.enforce_rate_limit('reserve', 10, 60);
  v_raffle := private.public_raffle_by_slug(p_slug);

  if p_collaborator_id is null then
    perform private.fail(422, 'collaborator_id is required.');
  end if;
  if nullif(btrim(coalesce(p_full_name, '')), '') is null or v_phone = '' then
    perform private.fail(422, 'Participant name and phone are required.');
  end if;

  select t.id into v_ticket_id from public.tickets t
  where t.raffle_id = v_raffle.id and t.number = p_ticket_number and t.deleted_at is null;
  if v_ticket_id is null then
    perform private.fail(404, 'Ticket not found for this raffle.');
  end if;

  -- Find-or-create by phone within the organizer; an existing participant is
  -- reused as-is (never overwritten by anonymous input). The lock makes two
  -- simultaneous reservations with a new phone create a single participant;
  -- with legacy duplicates the oldest participant is reused.
  perform private.lock_phone(v_raffle.owner_id, v_phone);
  select p.id into v_participant_id from public.participants p
  where p.owner_id = v_raffle.owner_id and p.phone = v_phone and p.deleted_at is null
  order by p.created_at, p.id
  limit 1;
  if v_participant_id is null then
    insert into public.participants (owner_id, full_name, phone, email, document)
    values (
      v_raffle.owner_id, btrim(p_full_name), v_phone,
      private.normalize_email(p_email), nullif(btrim(p_document), '')
    )
    returning id into v_participant_id;
  end if;

  v_ticket := private.reserve_ticket(v_ticket_id, v_participant_id, p_collaborator_id, null);

  return jsonb_build_object(
    'ticket_number', v_ticket.number,
    'raffle_title', v_raffle.title,
    'status', v_ticket.status
  );
end;
$$;

-- create or replace keeps existing grants; restate the public surface anyway.
revoke all on function private.lock_phone(uuid, text) from public;
revoke all on function public.public_reserve(text, integer, text, text, uuid, text, text) from public;
grant execute on function public.public_reserve(text, integer, text, text, uuid, text, text) to anon, authenticated;
