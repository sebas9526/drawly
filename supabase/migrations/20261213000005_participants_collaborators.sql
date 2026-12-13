-- =============================================================================
-- Participants + collaborators (ported from apps/api/app/modules/participants
-- and apps/api/app/modules/collaborators).
-- =============================================================================

create or replace function private.normalize_email(p_email text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail(422, 'Invalid email address.');
  end if;
  return v_email;
end;
$$;

-- ---------------------------------------------------------------------------
-- Participants
-- ---------------------------------------------------------------------------

create or replace function private.participant_json(p_participant public.participants)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select (to_jsonb(p_participant) - 'owner_id' - 'deleted_at') || jsonb_build_object(
    'ticket_count', coalesce(agg.ticket_count, 0),
    'ticket_numbers', coalesce(agg.ticket_numbers, '[]'::jsonb),
    'collaborator_names', coalesce(agg.collaborator_names, '[]'::jsonb)
  )
  from (select 1) as one
  left join lateral (
    select
      count(*)::integer as ticket_count,
      jsonb_agg(t.number order by t.number) as ticket_numbers,
      (
        select jsonb_agg(distinct c.name order by c.name)
        from public.tickets t2
        join public.collaborators c on c.id = t2.collaborator_id
        where t2.participant_id = p_participant.id and t2.deleted_at is null
      ) as collaborator_names
    from public.tickets t
    where t.participant_id = p_participant.id and t.deleted_at is null
  ) agg on true;
$$;

create or replace function private.ensure_phone_free(p_owner uuid, p_phone text, p_exclude uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.participants p
    where p.owner_id = p_owner and p.phone = p_phone and p.deleted_at is null
      and (p_exclude is null or p.id <> p_exclude)
  ) then
    perform private.fail(409, 'A participant with this phone already exists.');
  end if;
end;
$$;

create or replace function public.list_participants(
  p_page integer default 1, p_page_size integer default 20, p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_size integer := private.clamp_page_size(p_page_size, 20, 100);
  v_pattern text := case when nullif(btrim(p_search), '') is null then null else private.like_pattern(p_search) end;
  v_total integer;
  v_items jsonb;
begin
  select count(*) into v_total
  from public.participants p
  where p.owner_id = v_uid and p.deleted_at is null
    and (v_pattern is null or p.full_name ilike v_pattern or p.phone ilike v_pattern
         or p.document ilike v_pattern or p.email ilike v_pattern);

  select coalesce(jsonb_agg(private.participant_json(p) order by p.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select * from public.participants p
    where p.owner_id = v_uid and p.deleted_at is null
      and (v_pattern is null or p.full_name ilike v_pattern or p.phone ilike v_pattern
           or p.document ilike v_pattern or p.email ilike v_pattern)
    order by p.created_at desc
    offset private.page_offset(p_page, v_size) limit v_size
  ) p;

  return jsonb_build_object('items', v_items, 'total', v_total);
end;
$$;

create or replace function public.get_participant(p_participant_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_participant public.participants;
begin
  select * into v_participant from public.participants p
  where p.id = p_participant_id and p.owner_id = private.require_uid() and p.deleted_at is null;
  if v_participant.id is null then
    perform private.fail(404, 'Participant not found.');
  end if;
  return private.participant_json(v_participant);
end;
$$;

create or replace function public.create_participant(
  p_full_name text,
  p_phone text,
  p_email text default null,
  p_document text default null,
  p_address text default null,
  p_city text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_phone text := btrim(p_phone);
  v_participant public.participants;
begin
  perform private.ensure_phone_free(v_uid, v_phone, null);
  insert into public.participants (owner_id, full_name, phone, email, document, address, city, notes)
  values (
    v_uid, btrim(p_full_name), v_phone, private.normalize_email(p_email),
    nullif(btrim(p_document), ''), nullif(btrim(p_address), ''),
    nullif(btrim(p_city), ''), nullif(btrim(p_notes), '')
  )
  returning * into v_participant;
  return private.participant_json(v_participant);
end;
$$;

-- Partial update; a null argument means "leave unchanged".
create or replace function public.update_participant(
  p_participant_id uuid,
  p_full_name text default null,
  p_phone text default null,
  p_email text default null,
  p_document text default null,
  p_address text default null,
  p_city text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_participant public.participants;
begin
  select * into v_participant from public.participants p
  where p.id = p_participant_id and p.owner_id = v_uid and p.deleted_at is null
  for update;
  if v_participant.id is null then
    perform private.fail(404, 'Participant not found.');
  end if;
  if p_phone is not null and btrim(p_phone) <> v_participant.phone then
    perform private.ensure_phone_free(v_uid, btrim(p_phone), v_participant.id);
  end if;

  update public.participants p set
    full_name = coalesce(btrim(p_full_name), p.full_name),
    phone = coalesce(btrim(p_phone), p.phone),
    email = case when p_email is null then p.email else private.normalize_email(p_email) end,
    document = case when p_document is null then p.document else nullif(btrim(p_document), '') end,
    address = case when p_address is null then p.address else nullif(btrim(p_address), '') end,
    city = case when p_city is null then p.city else nullif(btrim(p_city), '') end,
    notes = case when p_notes is null then p.notes else nullif(btrim(p_notes), '') end
  where p.id = v_participant.id
  returning * into v_participant;
  return private.participant_json(v_participant);
end;
$$;

create or replace function public.delete_participant(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant public.participants;
begin
  select * into v_participant from public.participants p
  where p.id = p_participant_id and p.owner_id = private.require_uid() and p.deleted_at is null
  for update;
  if v_participant.id is null then
    perform private.fail(404, 'Participant not found.');
  end if;
  if exists (
    select 1 from public.tickets t where t.participant_id = v_participant.id and t.deleted_at is null
  ) then
    perform private.fail(409, 'Participant has tickets assigned and cannot be deleted.');
  end if;
  update public.participants p set deleted_at = now() where p.id = v_participant.id;
  return jsonb_build_object('deleted', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Collaborators
-- ---------------------------------------------------------------------------

create or replace function private.collaborator_json(p_collaborator public.collaborators)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select (to_jsonb(p_collaborator) - 'owner_id' - 'deleted_at' - 'user_id') || jsonb_build_object(
    'raffle_ids', coalesce(
      (
        select jsonb_agg(cr.raffle_id order by cr.created_at)
        from public.collaborator_raffles cr
        where cr.collaborator_id = p_collaborator.id and cr.deleted_at is null
      ),
      '[]'::jsonb
    )
  );
$$;

create or replace function private.get_owned_collaborator(p_collaborator_id uuid, p_owner uuid)
returns public.collaborators
language plpgsql
set search_path = ''
as $$
declare
  v_collaborator public.collaborators;
begin
  select * into v_collaborator from public.collaborators c
  where c.id = p_collaborator_id and c.owner_id = p_owner and c.deleted_at is null
  for update;
  if v_collaborator.id is null then
    perform private.fail(404, 'Collaborator not found.');
  end if;
  return v_collaborator;
end;
$$;

-- Replaces a collaborator's live raffle links; every raffle must be owned.
create or replace function private.set_collaborator_raffles(p_collaborator_id uuid, p_owner uuid, p_raffle_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_ids uuid[] := array(select distinct unnest(coalesce(p_raffle_ids, '{}'::uuid[])));
begin
  if exists (
    select 1 from unnest(v_ids) as wanted(id)
    where not exists (
      select 1 from public.raffles r
      where r.id = wanted.id and r.owner_id = p_owner and r.deleted_at is null
    )
  ) then
    perform private.fail(404, 'Raffle not found.');
  end if;

  update public.collaborator_raffles cr set deleted_at = now()
  where cr.collaborator_id = p_collaborator_id and cr.deleted_at is null
    and not (cr.raffle_id = any (v_ids));

  insert into public.collaborator_raffles (collaborator_id, raffle_id)
  select p_collaborator_id, id from unnest(v_ids) as wanted(id)
  where not exists (
    select 1 from public.collaborator_raffles cr
    where cr.collaborator_id = p_collaborator_id and cr.raffle_id = wanted.id and cr.deleted_at is null
  );
end;
$$;

create or replace function public.list_collaborators(
  p_page integer default 1,
  p_page_size integer default 20,
  p_search text default null,
  p_raffle_id uuid default null,
  p_is_active boolean default null,
  p_sort text default 'created_at',
  p_order text default 'desc'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_size integer := private.clamp_page_size(p_page_size, 20, 100);
  v_pattern text := case when nullif(btrim(p_search), '') is null then null else private.like_pattern(p_search) end;
  v_desc boolean := coalesce(lower(p_order), 'desc') <> 'asc';
  v_sort text := case when p_sort in ('created_at', 'name', 'is_active') then p_sort else 'created_at' end;
  v_total integer;
  v_items jsonb;
  v_offset integer := private.page_offset(p_page, v_size);
begin
  with filtered as (
    select c.* from public.collaborators c
    where c.owner_id = v_uid and c.deleted_at is null
      and (v_pattern is null or c.name ilike v_pattern or c.phone ilike v_pattern or c.email ilike v_pattern)
      and (p_is_active is null or c.is_active = p_is_active)
      and (p_raffle_id is null or exists (
        select 1 from public.collaborator_raffles cr
        where cr.collaborator_id = c.id and cr.raffle_id = p_raffle_id and cr.deleted_at is null
      ))
  ),
  ranked as (
    select c.id, row_number() over (
      order by
        case when v_sort = 'name' and not v_desc then c.name end asc,
        case when v_sort = 'name' and v_desc then c.name end desc,
        case when v_sort = 'is_active' and not v_desc then c.is_active end asc,
        case when v_sort = 'is_active' and v_desc then c.is_active end desc,
        case when v_sort = 'created_at' and not v_desc then c.created_at end asc,
        case when v_sort = 'created_at' and v_desc then c.created_at end desc,
        c.id
    ) as rn
    from filtered c
  )
  select
    (select count(*)::integer from filtered),
    coalesce(
      jsonb_agg(private.collaborator_json(c) order by r.rn)
        filter (where r.rn > v_offset and r.rn <= v_offset + v_size),
      '[]'::jsonb
    )
  into v_total, v_items
  from ranked r
  join public.collaborators c on c.id = r.id;

  if v_total is null then
    v_total := 0;
  end if;

  return jsonb_build_object('items', v_items, 'total', v_total);
end;
$$;

create or replace function public.get_collaborator(p_collaborator_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_collaborator public.collaborators;
begin
  select * into v_collaborator from public.collaborators c
  where c.id = p_collaborator_id and c.owner_id = private.require_uid() and c.deleted_at is null;
  if v_collaborator.id is null then
    perform private.fail(404, 'Collaborator not found.');
  end if;
  return private.collaborator_json(v_collaborator);
end;
$$;

-- Collaborators linked to a raffle, ordered by name (raffle side of the link).
create or replace function public.list_raffle_collaborators(p_raffle_id uuid, p_active_only boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.get_owned_raffle(p_raffle_id, v_uid);
  return coalesce((
    select jsonb_agg(private.collaborator_json(c) order by c.name)
    from public.collaborators c
    where c.owner_id = v_uid and c.deleted_at is null
      and (not coalesce(p_active_only, false) or c.is_active)
      and exists (
        select 1 from public.collaborator_raffles cr
        where cr.collaborator_id = c.id and cr.raffle_id = p_raffle_id and cr.deleted_at is null
      )
  ), '[]'::jsonb);
end;
$$;

-- reserved = RESERVED; paid = PAID + WINNER; value = price * (reserved + paid).
create or replace function public.raffle_collaborator_stats(p_raffle_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, v_uid);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'collaborator_id', c.id,
      'name', c.name,
      'color', c.color,
      'reserved', s.reserved,
      'paid', s.paid,
      'total', s.reserved + s.paid,
      'total_value', v_raffle.ticket_price * (s.reserved + s.paid)
    ) order by c.name)
    from public.collaborators c
    cross join lateral (
      select
        count(*) filter (where t.status = 'reserved')::integer as reserved,
        count(*) filter (where t.status in ('paid', 'winner'))::integer as paid
      from public.tickets t
      where t.raffle_id = v_raffle.id and t.collaborator_id = c.id and t.deleted_at is null
    ) s
    where c.owner_id = v_uid and c.deleted_at is null
      and exists (
        select 1 from public.collaborator_raffles cr
        where cr.collaborator_id = c.id and cr.raffle_id = v_raffle.id and cr.deleted_at is null
      )
  ), '[]'::jsonb);
end;
$$;

-- Replaces the full set of collaborators linked to a raffle (raffle form).
create or replace function public.set_raffle_collaborators(p_raffle_id uuid, p_collaborator_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ids uuid[] := array(select distinct unnest(coalesce(p_collaborator_ids, '{}'::uuid[])));
begin
  perform private.get_owned_raffle(p_raffle_id, v_uid, true);
  if exists (
    select 1 from unnest(v_ids) as wanted(id)
    where not exists (
      select 1 from public.collaborators c
      where c.id = wanted.id and c.owner_id = v_uid and c.deleted_at is null
    )
  ) then
    perform private.fail(404, 'Collaborator not found.');
  end if;

  update public.collaborator_raffles cr set deleted_at = now()
  where cr.raffle_id = p_raffle_id and cr.deleted_at is null
    and not (cr.collaborator_id = any (v_ids));

  insert into public.collaborator_raffles (collaborator_id, raffle_id)
  select wanted.id, p_raffle_id from unnest(v_ids) as wanted(id)
  where not exists (
    select 1 from public.collaborator_raffles cr
    where cr.collaborator_id = wanted.id and cr.raffle_id = p_raffle_id and cr.deleted_at is null
  );

  return public.list_raffle_collaborators(p_raffle_id, false);
end;
$$;

create or replace function public.create_collaborator(
  p_raffle_ids uuid[],
  p_name text,
  p_phone text default null,
  p_email text default null,
  p_color text default null,
  p_notes text default null,
  p_is_active boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_collaborator public.collaborators;
begin
  if coalesce(cardinality(p_raffle_ids), 0) = 0 then
    perform private.fail(422, 'At least one raffle is required.');
  end if;
  insert into public.collaborators (owner_id, name, phone, email, color, notes, is_active)
  values (
    v_uid, btrim(p_name), nullif(btrim(p_phone), ''), private.normalize_email(p_email),
    coalesce(nullif(btrim(p_color), ''), '#4F46E5'), nullif(btrim(p_notes), ''),
    coalesce(p_is_active, true)
  )
  returning * into v_collaborator;
  perform private.set_collaborator_raffles(v_collaborator.id, v_uid, p_raffle_ids);
  return private.collaborator_json(v_collaborator);
end;
$$;

-- Partial update; null means "leave unchanged". raffle_ids, when given,
-- replaces the collaborator's full set of raffles.
create or replace function public.update_collaborator(
  p_collaborator_id uuid,
  p_raffle_ids uuid[] default null,
  p_name text default null,
  p_phone text default null,
  p_email text default null,
  p_color text default null,
  p_notes text default null,
  p_is_active boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_collaborator public.collaborators := private.get_owned_collaborator(p_collaborator_id, v_uid);
begin
  update public.collaborators c set
    name = coalesce(btrim(p_name), c.name),
    phone = case when p_phone is null then c.phone else nullif(btrim(p_phone), '') end,
    email = case when p_email is null then c.email else private.normalize_email(p_email) end,
    color = coalesce(nullif(btrim(p_color), ''), c.color),
    notes = case when p_notes is null then c.notes else nullif(btrim(p_notes), '') end,
    is_active = coalesce(p_is_active, c.is_active)
  where c.id = v_collaborator.id
  returning * into v_collaborator;
  if p_raffle_ids is not null then
    perform private.set_collaborator_raffles(v_collaborator.id, v_uid, p_raffle_ids);
  end if;
  return private.collaborator_json(v_collaborator);
end;
$$;

create or replace function public.set_collaborator_active(p_collaborator_id uuid, p_is_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collaborator public.collaborators := private.get_owned_collaborator(p_collaborator_id, private.require_uid());
begin
  update public.collaborators c set is_active = p_is_active
  where c.id = v_collaborator.id
  returning * into v_collaborator;
  return private.collaborator_json(v_collaborator);
end;
$$;

create or replace function public.delete_collaborator(p_collaborator_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collaborator public.collaborators := private.get_owned_collaborator(p_collaborator_id, private.require_uid());
begin
  update public.collaborators c set deleted_at = now() where c.id = v_collaborator.id;
  return jsonb_build_object('deleted', true);
end;
$$;

grant execute on function
  public.list_participants(integer, integer, text),
  public.get_participant(uuid),
  public.create_participant(text, text, text, text, text, text, text),
  public.update_participant(uuid, text, text, text, text, text, text, text),
  public.delete_participant(uuid),
  public.list_collaborators(integer, integer, text, uuid, boolean, text, text),
  public.get_collaborator(uuid),
  public.list_raffle_collaborators(uuid, boolean),
  public.raffle_collaborator_stats(uuid),
  public.set_raffle_collaborators(uuid, uuid[]),
  public.create_collaborator(uuid[], text, text, text, text, text, boolean),
  public.update_collaborator(uuid, uuid[], text, text, text, text, text, boolean),
  public.set_collaborator_active(uuid, boolean),
  public.delete_collaborator(uuid)
to authenticated;
