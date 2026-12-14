-- Regression: the winning ticket keeps counting as paid in every report.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values ('44444444-4444-4444-4444-444444444444', 'eva@example.com', '{"full_name":"Eva"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
select pg_temp.login('44444444-4444-4444-4444-444444444444');

-- 10 tickets at 5000: two paid (3 and 7, both sold by Sara to Ana), one reserved.
select public.create_raffle('Rifa reportes', 10, now() + interval '9 days',
  p_ticket_price => 5000, p_starting_number => 0) ->> 'id' as raffle_id \gset
select public.generate_tickets(:'raffle_id');
select public.publish_raffle(:'raffle_id');
select public.create_collaborator(array[:'raffle_id']::uuid[], 'Sara') ->> 'id' as seller_id \gset
select public.create_participant('Ana', '3009998877') ->> 'id' as buyer_id \gset
select public.mark_ticket_paid((public.reserve_ticket(
  (select id from public.tickets where raffle_id = :'raffle_id' and number = n), :'buyer_id', :'seller_id') ->> 'id')::uuid)
from (values (3), (7)) v(n);
select public.reserve_ticket((select id from public.tickets where raffle_id = :'raffle_id' and number = 5));

-- Ticket 7 wins: the raffle closes and 7 moves to 'winner'.
select is((public.register_winner(:'raffle_id', 7) ->> 'valid')::boolean, true, 'ticket 7 wins');

select is((public.dashboard_overview() #>> '{tickets,paid}')::int, 2, 'overview: winner counts as paid');
select is((public.dashboard_overview() #>> '{sales,paid_value}')::numeric, 10000::numeric, 'overview: winner counts as received');

select is((public.analytics_dashboard() ->> 'tickets_paid')::int, 2, 'executive: paid includes the winner');
select is((public.analytics_dashboard() ->> 'received_revenue')::numeric, 10000::numeric, 'executive: revenue includes the winner');
select is((public.analytics_dashboard(p_status => 'paid') ->> 'tickets_paid')::int, 2, 'executive: paid filter includes the winner');

select is((public.analytics_raffle_detail(:'raffle_id') ->> 'paid')::int, 2, 'raffle report: paid includes the winner');
select is((public.analytics_raffle_detail(:'raffle_id') ->> 'available')::int, 7, 'raffle report: the winner is not available');
select is((public.analytics_raffle_detail(:'raffle_id') #>> '{top_participants,0,count}')::int, 2, 'raffle report: buyer ranking includes the winner');

select is((public.analytics_collaborators() #>> '{items,0,total_sales}')::int, 2, 'collaborators: sales include the winner');
select is((public.analytics_collaborators() #>> '{items,0,expected_amount}')::numeric, 10000::numeric, 'collaborators: amount includes the winner');

select is((public.analytics_participants() #>> '{items,0,amount_invested}')::numeric, 10000::numeric, 'participants: invested includes the winner');

select is((public.analytics_sales() #>> '{sales_by_day,0,count}')::int, 2, 'sales by day include the winner');
select is(public.analytics_sales() -> 'status_distribution' ->> 'winner', '1', 'status distribution keeps the winner apart');

select * from finish();
rollback;
