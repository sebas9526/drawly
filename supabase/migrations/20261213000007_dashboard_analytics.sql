-- =============================================================================
-- Dashboard + analytics read models (ported from apps/api/app/modules/dashboard
-- and apps/api/app/modules/analytics). Owner-scoped, read-only.
--
-- Filter semantics kept from the old AnalyticsRepository:
--   * start/end dates bound date(reserved_at) (UTC), except sales_by_day which
--     buckets by date(sold_at).
--   * raffle_id / collaborator_id scope the counted tickets.
--   * status only narrows the executive dashboard's ticket aggregates.
-- =============================================================================

-- Shared ticket filter (UTC calendar day, like func.date() on the old DB).
create or replace function private.ticket_matches(
  p_ticket public.tickets,
  p_start_date date,
  p_end_date date,
  p_raffle_id uuid,
  p_collaborator_id uuid,
  p_date_column text default 'reserved_at'
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_raffle_id is null or p_ticket.raffle_id = p_raffle_id)
    and (p_collaborator_id is null or p_ticket.collaborator_id = p_collaborator_id)
    and (
      p_start_date is null
      or ((case when p_date_column = 'sold_at' then p_ticket.sold_at else p_ticket.reserved_at end)
          at time zone 'UTC')::date >= p_start_date
    )
    and (
      p_end_date is null
      or ((case when p_date_column = 'sold_at' then p_ticket.sold_at else p_ticket.reserved_at end)
          at time zone 'UTC')::date <= p_end_date
    );
$$;

-- ---------------------------------------------------------------------------
-- Dashboard (/dashboard/overview)
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_raffles jsonb;
  v_tickets jsonb;
  v_sales jsonb;
begin
  select jsonb_build_object(
    'total', count(*),
    'active', count(*) filter (where r.status in ('draft', 'published')),
    'draft', count(*) filter (where r.status = 'draft'),
    'published', count(*) filter (where r.status = 'published'),
    'closed', count(*) filter (where r.status = 'closed'),
    'archived', count(*) filter (where r.status = 'archived')
  ),
  jsonb_build_object(
    'potential_value', coalesce(sum(r.total_tickets * r.ticket_price), 0)
  )
  into v_raffles, v_sales
  from public.raffles r
  where r.owner_id = v_uid and r.deleted_at is null;

  select jsonb_build_object(
    'total', count(*),
    'available', count(*) filter (where t.status = 'available'),
    'reserved', count(*) filter (where t.status = 'reserved'),
    'paid', count(*) filter (where t.status = 'paid')
  ),
  v_sales || jsonb_build_object(
    'reserved_value', coalesce(sum(r.ticket_price) filter (where t.status = 'reserved'), 0),
    'paid_value', coalesce(sum(r.ticket_price) filter (where t.status = 'paid'), 0)
  )
  into v_tickets, v_sales
  from public.tickets t
  join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
  where t.owner_id = v_uid and t.deleted_at is null;

  return jsonb_build_object(
    'raffles', v_raffles,
    'tickets', v_tickets,
    'participants', (
      select count(*) from public.participants p where p.owner_id = v_uid and p.deleted_at is null
    ),
    'collaborators', (
      select count(*) from public.collaborators c where c.owner_id = v_uid and c.deleted_at is null
    ),
    'sales', v_sales,
    'recent_reservations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', x.number, 'raffle_title', x.title,
        'participant_name', x.full_name, 'reserved_at', x.reserved_at
      ) order by x.reserved_at desc)
      from (
        select t.number, r.title, p.full_name, t.reserved_at
        from public.tickets t
        join public.raffles r on r.id = t.raffle_id
        left join public.participants p on p.id = t.participant_id
        where t.owner_id = v_uid and t.deleted_at is null and t.status = 'reserved'
          and t.reserved_at is not null
        order by t.reserved_at desc
        limit 10
      ) x
    ), '[]'::jsonb),
    'recent_raffles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', x.title, 'status', x.status,
        'total_tickets', x.total_tickets, 'available_count', x.available_count
      ) order by x.created_at desc)
      from (
        select r.title, r.status, r.total_tickets, r.created_at,
          (select count(*) from public.tickets t
           where t.raffle_id = r.id and t.status = 'available' and t.deleted_at is null) as available_count
        from public.raffles r
        where r.owner_id = v_uid and r.deleted_at is null
        order by r.created_at desc
        limit 10
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Analytics: executive dashboard (/analytics/dashboard)
-- ---------------------------------------------------------------------------

create or replace function public.analytics_dashboard(
  p_start_date date default null,
  p_end_date date default null,
  p_raffle_id uuid default null,
  p_status public.ticket_status default null,
  p_collaborator_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_r record;
  v_t record;
begin
  select
    count(*)::integer as total,
    count(*) filter (where r.status = 'published')::integer as published,
    count(*) filter (where r.status = 'closed')::integer as closed,
    coalesce(sum(r.total_tickets * r.ticket_price), 0) as expected
  into v_r
  from public.raffles r
  where r.owner_id = v_uid and r.deleted_at is null
    and (p_raffle_id is null or r.id = p_raffle_id);

  select
    count(*)::integer as total,
    count(*) filter (where t.status = 'available')::integer as available,
    count(*) filter (where t.status = 'reserved')::integer as reserved,
    count(*) filter (where t.status = 'paid')::integer as paid,
    coalesce(sum(r.ticket_price) filter (where t.status = 'paid'), 0) as received
  into v_t
  from public.tickets t
  join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
  where t.owner_id = v_uid and t.deleted_at is null
    and (p_status is null or t.status = p_status)
    and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id);

  return jsonb_build_object(
    'raffles_total', v_r.total,
    'raffles_published', v_r.published,
    'raffles_closed', v_r.closed,
    'tickets_available', v_t.available,
    'tickets_reserved', v_t.reserved,
    'tickets_paid', v_t.paid,
    'participants_total', (
      select count(*) from public.participants p where p.owner_id = v_uid and p.deleted_at is null
    ),
    'collaborators_total', (
      select count(*) from public.collaborators c where c.owner_id = v_uid and c.deleted_at is null
    ),
    'expected_revenue', v_r.expected,
    'received_revenue', v_t.received,
    'percent_sold', case when v_t.total > 0 then v_t.paid::numeric / v_t.total * 100 else 0 end,
    'percent_reserved', case when v_t.total > 0 then v_t.reserved::numeric / v_t.total * 100 else 0 end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Analytics: raffles report (/analytics/raffles, /analytics/raffles/{id})
-- ---------------------------------------------------------------------------

create or replace function private.raffle_report_rows(
  p_owner uuid,
  p_start_date date,
  p_end_date date,
  p_raffle_id uuid,
  p_collaborator_id uuid,
  p_raffle_status public.raffle_status
)
returns table (row_data jsonb, created_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select
    jsonb_build_object(
      'id', r.id,
      'title', r.title,
      'status', r.status,
      'created_at', r.created_at,
      'draw_date', r.draw_date,
      'total_tickets', r.total_tickets,
      'available', greatest(r.total_tickets - c.reserved - c.paid, 0),
      'reserved', c.reserved,
      'paid', c.paid,
      'percent_sold', case when r.total_tickets > 0 then c.paid::numeric / r.total_tickets * 100 else 0 end,
      'expected_revenue', r.total_tickets * r.ticket_price
    ),
    r.created_at
  from public.raffles r
  cross join lateral (
    select
      count(*) filter (where t.status = 'reserved')::integer as reserved,
      count(*) filter (where t.status = 'paid')::integer as paid
    from public.tickets t
    where t.raffle_id = r.id and t.deleted_at is null
      and private.ticket_matches(t, p_start_date, p_end_date, null, p_collaborator_id)
  ) c
  where r.owner_id = p_owner and r.deleted_at is null
    and (p_raffle_id is null or r.id = p_raffle_id)
    and (p_raffle_status is null or r.status = p_raffle_status);
$$;

create or replace function public.analytics_raffles(
  p_page integer default 1,
  p_page_size integer default 20,
  p_start_date date default null,
  p_end_date date default null,
  p_raffle_id uuid default null,
  p_collaborator_id uuid default null,
  p_raffle_status public.raffle_status default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_size integer := private.clamp_page_size(p_page_size, 20, 1000);
begin
  return (
    select jsonb_build_object(
      'total', count(*),
      'items', coalesce(
        jsonb_agg(x.row_data order by x.created_at desc)
          filter (where x.rn > private.page_offset(p_page, v_size)
                    and x.rn <= private.page_offset(p_page, v_size) + v_size),
        '[]'::jsonb
      )
    )
    from (
      select rr.row_data, rr.created_at, row_number() over (order by rr.created_at desc) as rn
      from private.raffle_report_rows(v_uid, p_start_date, p_end_date, p_raffle_id, p_collaborator_id, p_raffle_status) rr
    ) x
  );
end;
$$;

create or replace function private.ranking(p_rows jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(e.value || jsonb_build_object('rank', e.ordinality) order by e.ordinality),
    '[]'::jsonb
  )
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) with ordinality as e(value, ordinality);
$$;

create or replace function public.analytics_raffle_detail(p_raffle_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row jsonb;
begin
  select rr.row_data into v_row
  from private.raffle_report_rows(v_uid, null, null, p_raffle_id, null, null) rr;
  if v_row is null then
    perform private.fail(404, 'Raffle not found.');
  end if;

  return v_row || jsonb_build_object(
    'top_collaborators', private.ranking((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'count', x.cnt, 'value', x.val)
                       order by x.cnt desc, x.name)
      from (
        select c.id, c.name, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.collaborators c on c.id = t.collaborator_id and c.deleted_at is null
        join public.raffles r on r.id = t.raffle_id
        where t.raffle_id = p_raffle_id and t.owner_id = v_uid and t.status = 'paid' and t.deleted_at is null
        group by c.id, c.name
        order by count(*) desc, c.name
        limit 5
      ) x
    )),
    'top_participants', private.ranking((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'count', x.cnt, 'value', x.val)
                       order by x.cnt desc, x.name)
      from (
        select p.id, p.full_name as name, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.participants p on p.id = t.participant_id and p.deleted_at is null
        join public.raffles r on r.id = t.raffle_id
        where t.raffle_id = p_raffle_id and t.owner_id = v_uid and t.status = 'paid' and t.deleted_at is null
        group by p.id, p.full_name
        order by count(*) desc, p.full_name
        limit 5
      ) x
    ))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Analytics: collaborators report (/analytics/collaborators)
-- One row per collaborator, ranked by expected amount (reserved + paid value).
-- ---------------------------------------------------------------------------

create or replace function private.collaborator_report_rows(
  p_owner uuid, p_start_date date, p_end_date date, p_raffle_id uuid, p_collaborator_id uuid
)
returns setof jsonb
language sql
stable
set search_path = ''
as $$
  with per_raffle as (
    select
      c.id, c.name, r.id as raffle_id, r.title as raffle_title, r.total_tickets,
      count(t.id) filter (where t.status = 'reserved') as reserved,
      count(t.id) filter (where t.status = 'paid') as paid,
      coalesce(sum(r.ticket_price) filter (where t.status in ('reserved', 'paid')), 0) as amount
    from public.collaborators c
    join public.collaborator_raffles cr on cr.collaborator_id = c.id and cr.deleted_at is null
    join public.raffles r on r.id = cr.raffle_id and r.deleted_at is null
    left join public.tickets t
      on t.collaborator_id = c.id and t.raffle_id = cr.raffle_id and t.deleted_at is null
      and t.status in ('reserved', 'paid', 'winner')
      and private.ticket_matches(t, p_start_date, p_end_date, null, null)
    where c.owner_id = p_owner and c.deleted_at is null
      and (p_raffle_id is null or cr.raffle_id = p_raffle_id)
      and (p_collaborator_id is null or c.id = p_collaborator_id)
    group by c.id, c.name, r.id, r.title, r.total_tickets
  ),
  per_collaborator as (
    select
      pr.id, pr.name,
      (array_agg(pr.raffle_id order by pr.amount desc, pr.raffle_title))[1] as raffle_id,
      (array_agg(pr.raffle_title order by pr.amount desc, pr.raffle_title))[1] as raffle_title,
      (array_agg(pr.total_tickets order by pr.amount desc, pr.raffle_title))[1] as raffle_total,
      sum(pr.reserved)::integer as reserved,
      sum(pr.paid)::integer as paid,
      sum(pr.amount) as amount
    from per_raffle pr
    group by pr.id, pr.name
  ),
  served as (
    select t.collaborator_id, count(distinct t.participant_id)::integer as served
    from public.tickets t
    join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
    where t.owner_id = p_owner and t.deleted_at is null
      and t.collaborator_id is not null and t.participant_id is not null
      and t.status in ('reserved', 'paid', 'winner')
      and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
    group by t.collaborator_id
  )
  select jsonb_build_object(
    'id', pc.id,
    'name', pc.name,
    'raffle_id', pc.raffle_id,
    'raffle_title', pc.raffle_title,
    'total_sales', pc.paid,
    'total_reservations', pc.reserved,
    'participants_served', coalesce(s.served, 0),
    'expected_amount', pc.amount,
    'participation_percent', case when pc.raffle_total > 0 then pc.paid::numeric / pc.raffle_total * 100 else 0 end,
    'rank', row_number() over (order by pc.amount desc, pc.name)
  )
  from per_collaborator pc
  left join served s on s.collaborator_id = pc.id
  order by pc.amount desc, pc.name;
$$;

create or replace function public.analytics_collaborators(
  p_page integer default 1,
  p_page_size integer default 20,
  p_start_date date default null,
  p_end_date date default null,
  p_raffle_id uuid default null,
  p_collaborator_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_size integer := private.clamp_page_size(p_page_size, 20, 10000);
begin
  return (
    select jsonb_build_object(
      'total', count(*),
      'items', coalesce(
        jsonb_agg(x.row_data order by (x.row_data ->> 'rank')::integer)
          filter (where (x.row_data ->> 'rank')::integer > private.page_offset(p_page, v_size)
                    and (x.row_data ->> 'rank')::integer <= private.page_offset(p_page, v_size) + v_size),
        '[]'::jsonb
      )
    )
    from private.collaborator_report_rows(v_uid, p_start_date, p_end_date, p_raffle_id, p_collaborator_id) as x(row_data)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Analytics: participants report (/analytics/participants)
-- ---------------------------------------------------------------------------

create or replace function private.participant_report_rows(
  p_owner uuid, p_start_date date, p_end_date date, p_raffle_id uuid, p_collaborator_id uuid
)
returns table (row_data jsonb, sort_amount numeric, sort_name text)
language sql
stable
set search_path = ''
as $$
  select
    jsonb_build_object(
      'id', p.id,
      'full_name', p.full_name,
      'purchases_count', count(t.id) filter (where t.status = 'paid'),
      'tickets_count', count(t.id),
      'amount_invested', coalesce(sum(r.ticket_price) filter (where t.status = 'paid'), 0),
      'last_purchase_at', max(t.sold_at) filter (where t.status = 'paid'),
      'raffles_count', count(distinct t.raffle_id)
    ),
    coalesce(sum(r.ticket_price) filter (where t.status = 'paid'), 0),
    p.full_name
  from public.participants p
  left join public.tickets t
    on t.participant_id = p.id and t.deleted_at is null
    and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
  left join public.raffles r on r.id = t.raffle_id
  where p.owner_id = p_owner and p.deleted_at is null
    -- Like the old outer-join filter: a participant whose tickets all fall
    -- outside the filters is dropped; one with no tickets at all is kept.
    and (
      t.id is not null
      or not exists (select 1 from public.tickets t2 where t2.participant_id = p.id and t2.deleted_at is null)
    )
  group by p.id, p.full_name;
$$;

create or replace function public.analytics_participants(
  p_page integer default 1,
  p_page_size integer default 20,
  p_start_date date default null,
  p_end_date date default null,
  p_raffle_id uuid default null,
  p_collaborator_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_size integer := private.clamp_page_size(p_page_size, 20, 10000);
begin
  return (
    select jsonb_build_object(
      'total', count(*),
      'items', coalesce(
        jsonb_agg(x.row_data order by x.rn)
          filter (where x.rn > private.page_offset(p_page, v_size)
                    and x.rn <= private.page_offset(p_page, v_size) + v_size),
        '[]'::jsonb
      )
    )
    from (
      select pr.row_data, row_number() over (order by pr.sort_amount desc, pr.sort_name) as rn
      from private.participant_report_rows(v_uid, p_start_date, p_end_date, p_raffle_id, p_collaborator_id) pr
    ) x
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Analytics: global reports (/analytics/sales)
-- ---------------------------------------------------------------------------

create or replace function public.analytics_sales(
  p_start_date date default null,
  p_end_date date default null,
  p_raffle_id uuid default null,
  p_collaborator_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return jsonb_build_object(
    'top_collaborators', private.ranking((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'count', x.cnt, 'value', x.val)
                       order by x.val desc, x.name)
      from (
        select c.id, c.name, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.collaborators c on c.id = t.collaborator_id and c.deleted_at is null
        join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
        where t.owner_id = v_uid and t.deleted_at is null and t.status = 'paid'
          and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
        group by c.id, c.name
        order by val desc, c.name
        limit 10
      ) x
    )),
    'top_raffles', private.ranking((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'count', x.cnt, 'value', x.val)
                       order by x.val desc, x.name)
      from (
        select r.id, r.title as name, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
        where t.owner_id = v_uid and t.deleted_at is null and t.status = 'paid'
          and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
        group by r.id, r.title
        order by val desc, r.title
        limit 10
      ) x
    )),
    'top_participants', private.ranking((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'count', x.cnt, 'value', x.val)
                       order by x.val desc, x.name)
      from (
        select p.id, p.full_name as name, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.participants p on p.id = t.participant_id and p.deleted_at is null
        join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
        where t.owner_id = v_uid and t.deleted_at is null and t.status = 'paid'
          and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
        group by p.id, p.full_name
        order by val desc, p.full_name
        limit 10
      ) x
    )),
    'sales_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', x.day, 'count', x.cnt, 'value', x.val) order by x.day)
      from (
        select (t.sold_at at time zone 'UTC')::date as day, count(*) as cnt, coalesce(sum(r.ticket_price), 0) as val
        from public.tickets t
        join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
        where t.owner_id = v_uid and t.deleted_at is null and t.status = 'paid' and t.sold_at is not null
          and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id, 'sold_at')
        group by 1
      ) x
    ), '[]'::jsonb),
    'reservations_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', x.day, 'count', x.cnt, 'value', 0) order by x.day)
      from (
        select (t.reserved_at at time zone 'UTC')::date as day, count(*) as cnt
        from public.tickets t
        where t.owner_id = v_uid and t.deleted_at is null and t.reserved_at is not null
          and t.status in ('reserved', 'paid', 'winner')
          and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
        group by 1
      ) x
    ), '[]'::jsonb),
    'status_distribution', (
      select jsonb_build_object(
        'available', count(*) filter (where t.status = 'available'),
        'reserved', count(*) filter (where t.status = 'reserved'),
        'paid', count(*) filter (where t.status = 'paid'),
        'cancelled', count(*) filter (where t.status = 'cancelled'),
        'winner', count(*) filter (where t.status = 'winner')
      )
      from public.tickets t
      where t.owner_id = v_uid and t.deleted_at is null
        and private.ticket_matches(t, p_start_date, p_end_date, p_raffle_id, p_collaborator_id)
    )
  );
end;
$$;

grant execute on function
  public.dashboard_overview(),
  public.analytics_dashboard(date, date, uuid, public.ticket_status, uuid),
  public.analytics_raffles(integer, integer, date, date, uuid, uuid, public.raffle_status),
  public.analytics_raffle_detail(uuid),
  public.analytics_collaborators(integer, integer, date, date, uuid, uuid),
  public.analytics_participants(integer, integer, date, date, uuid, uuid),
  public.analytics_sales(date, date, uuid, uuid)
to authenticated;
