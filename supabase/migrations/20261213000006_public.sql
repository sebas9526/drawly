-- =============================================================================
-- Public reservation portal (ported from apps/api/app/modules/public).
-- Callable by anon. Only the public fields of the old Public* views are
-- returned: no internal ids (except the collaborator id the referral link and
-- reservation form already use), no owner, no participant data.
-- =============================================================================

-- Published or closed raffle by slug; anything else is a 404.
create or replace function private.public_raffle_by_slug(p_slug text)
returns public.raffles
language plpgsql
stable
set search_path = ''
as $$
declare
  v_raffle public.raffles;
begin
  select * into v_raffle from public.raffles r
  where r.public_slug = p_slug and r.deleted_at is null and r.status in ('published', 'closed');
  if v_raffle.id is null then
    perform private.fail(404, 'Raffle not found.');
  end if;
  return v_raffle;
end;
$$;

create or replace function public.get_public_raffle(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.public_raffle_by_slug(p_slug);
  v_counts record;
  v_winner_number integer;
  v_winner_name text;
begin
  select
    count(*) filter (where t.status = 'available')::integer as available_count,
    count(*) filter (where t.status = 'reserved')::integer as reserved_count,
    count(*) filter (where t.status = 'paid')::integer as paid_count
  into v_counts
  from public.tickets t
  where t.raffle_id = v_raffle.id and t.deleted_at is null;

  if v_raffle.status = 'closed' and v_raffle.winner_ticket_id is not null then
    select t.number, p.full_name into v_winner_number, v_winner_name
    from public.tickets t
    left join public.participants p on p.id = t.participant_id
    where t.id = v_raffle.winner_ticket_id and t.status = 'winner';
  end if;

  return jsonb_build_object(
    'public_slug', v_raffle.public_slug,
    'title', v_raffle.title,
    'description', v_raffle.description,
    'prize', v_raffle.prize,
    'cover_image', v_raffle.cover_image,
    'ticket_price', v_raffle.ticket_price,
    'draw_date', v_raffle.draw_date,
    'total_tickets', v_raffle.total_tickets,
    'starting_number', v_raffle.starting_number,
    'available_count', v_counts.available_count,
    'reserved_count', v_counts.reserved_count,
    'paid_count', v_counts.paid_count,
    'winner_ticket_number', v_winner_number,
    'winner_participant_name', v_winner_name
  );
end;
$$;

create or replace function public.list_public_tickets(
  p_slug text, p_page integer default 1, p_page_size integer default 1000
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.public_raffle_by_slug(p_slug);
  v_size integer := private.clamp_page_size(p_page_size, 1000, 1000);
begin
  return jsonb_build_object(
    'total', (
      select count(*)::integer from public.tickets t
      where t.raffle_id = v_raffle.id and t.deleted_at is null
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('number', t.number, 'status', t.status) order by t.number)
      from (
        select t.number, t.status from public.tickets t
        where t.raffle_id = v_raffle.id and t.deleted_at is null
        order by t.number
        offset private.page_offset(p_page, v_size) limit v_size
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.list_public_collaborators(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.public_raffle_by_slug(p_slug);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'color', c.color) order by c.name)
    from public.collaborators c
    where c.deleted_at is null and c.is_active
      and exists (
        select 1 from public.collaborator_raffles cr
        where cr.collaborator_id = c.id and cr.raffle_id = v_raffle.id and cr.deleted_at is null
      )
  ), '[]'::jsonb);
end;
$$;

-- A collaborator's currently-published raffles (referral link /ref/{id}).
create or replace function public.get_referral_raffles(p_collaborator_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.collaborators c
    where c.id = p_collaborator_id and c.deleted_at is null and c.is_active
  ) then
    perform private.fail(404, 'This referral link is not valid.');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'public_slug', r.public_slug, 'title', r.title, 'prize', r.prize, 'cover_image', r.cover_image
    ) order by r.title)
    from public.raffles r
    join public.collaborator_raffles cr
      on cr.raffle_id = r.id and cr.deleted_at is null and cr.collaborator_id = p_collaborator_id
    where r.deleted_at is null and r.status = 'published'
  ), '[]'::jsonb);
end;
$$;

-- Self-service reservation. Now atomic: finding/creating the participant and
-- reserving the ticket commit together, so a failed reservation no longer
-- leaves an orphan participant behind (the old API committed them apart).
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
  -- reused as-is (never overwritten by anonymous input).
  select p.id into v_participant_id from public.participants p
  where p.owner_id = v_raffle.owner_id and p.phone = v_phone and p.deleted_at is null;
  if v_participant_id is null then
    insert into public.participants (owner_id, full_name, phone, email, document)
    values (
      v_raffle.owner_id, btrim(p_full_name), v_phone,
      private.normalize_email(p_email), nullif(btrim(p_document), '')
    )
    on conflict (owner_id, phone) where deleted_at is null do nothing
    returning id into v_participant_id;
    if v_participant_id is null then
      select p.id into v_participant_id from public.participants p
      where p.owner_id = v_raffle.owner_id and p.phone = v_phone and p.deleted_at is null;
    end if;
  end if;

  v_ticket := private.reserve_ticket(v_ticket_id, v_participant_id, p_collaborator_id, null);

  return jsonb_build_object(
    'ticket_number', v_ticket.number,
    'raffle_title', v_raffle.title,
    'status', v_ticket.status
  );
end;
$$;

grant execute on function
  public.get_public_raffle(text),
  public.list_public_tickets(text, integer, integer),
  public.list_public_collaborators(text),
  public.get_referral_raffles(uuid),
  public.public_reserve(text, integer, text, text, uuid, text, text)
to anon, authenticated;
