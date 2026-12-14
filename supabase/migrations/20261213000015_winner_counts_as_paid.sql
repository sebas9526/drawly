-- The winning ticket counts as paid in every report.
--
-- A raffle's winner is always a ticket that was paid (private.apply_winner
-- only promotes paid tickets), but its status moves to 'winner'. The dashboard
-- and analytics read models counted only status = 'paid', so closing a raffle
-- dropped one sale from paid counts, received revenue, rankings and sales by
-- day. Same signatures, same JSON: only what counts as sold changes.
--
-- The status distribution keeps 'paid' and 'winner' apart on purpose: it
-- describes ticket states, not money received.

create function private.counts_as_paid(p_status public.ticket_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('paid', 'winner');
$$;

revoke all on function private.counts_as_paid(public.ticket_status) from public, anon, authenticated;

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
    'paid', count(*) filter (where private.counts_as_paid(t.status))
  ),
  v_sales || jsonb_build_object(
    'reserved_value', coalesce(sum(r.ticket_price) filter (where t.status = 'reserved'), 0),
    'paid_value', coalesce(sum(r.ticket_price) filter (where private.counts_as_paid(t.status)), 0)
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
    count(*) filter (where private.counts_as_paid(t.status))::integer as paid,
    coalesce(sum(r.ticket_price) filter (where private.counts_as_paid(t.status)), 0) as received
  into v_t
  from public.tickets t
  join public.raffles r on r.id = t.raffle_id and r.deleted_at is null
  where t.owner_id = v_uid and t.deleted_at is null
    and (p_status is null or t.status = p_status
         or (p_status = 'paid' and t.status = 'winner'))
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
      count(*) filter (where private.counts_as_paid(t.status))::integer as paid
    from public.tickets t
    where t.raffle_id = r.id and t.deleted_at is null
      and private.ticket_matches(t, p_start_date, p_end_date, null, p_collaborator_id)
  ) c
  where r.owner_id = p_owner and r.deleted_at is null
    and (p_raffle_id is null or r.id = p_raffle_id)
    and (p_raffle_status is null or r.status = p_raffle_status);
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
        where t.raffle_id = p_raffle_id and t.owner_id = v_uid and private.counts_as_paid(t.status) and t.deleted_at is null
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
        where t.raffle_id = p_raffle_id and t.owner_id = v_uid and private.counts_as_paid(t.status) and t.deleted_at is null
        group by p.id, p.full_name
        order by count(*) desc, p.full_name
        limit 5
      ) x
    ))
  );
end;
$$;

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
      count(t.id) filter (where private.counts_as_paid(t.status)) as paid,
      coalesce(sum(r.ticket_price) filter (where t.status in ('reserved', 'paid', 'winner')), 0) as amount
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
      'purchases_count', count(t.id) filter (where private.counts_as_paid(t.status)),
      'tickets_count', count(t.id),
      'amount_invested', coalesce(sum(r.ticket_price) filter (where private.counts_as_paid(t.status)), 0),
      'last_purchase_at', max(t.sold_at) filter (where private.counts_as_paid(t.status)),
      'raffles_count', count(distinct t.raffle_id)
    ),
    coalesce(sum(r.ticket_price) filter (where private.counts_as_paid(t.status)), 0),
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
        where t.owner_id = v_uid and t.deleted_at is null and private.counts_as_paid(t.status)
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
        where t.owner_id = v_uid and t.deleted_at is null and private.counts_as_paid(t.status)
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
        where t.owner_id = v_uid and t.deleted_at is null and private.counts_as_paid(t.status)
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
        where t.owner_id = v_uid and t.deleted_at is null and private.counts_as_paid(t.status) and t.sold_at is not null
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
