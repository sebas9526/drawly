-- Raffle + ticket business rules (ported from apps/api/tests/modules/raffles
-- and apps/api/tests/modules/tickets).
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- Two organizers.
insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.com', '{"full_name":"Ana"}', now(), 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.com', '{"full_name":"Beto"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

select is((select full_name::text from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Ana', 'profile is created on sign-up from the metadata');

select pg_temp.login('11111111-1111-1111-1111-111111111111');

-- create_raffle: slug + draft
create temp table r1 as select public.create_raffle('Rifa Navideña ¡2026!', 3, now() + interval '10 days', '', 'Moto', 5000, 0) as j;
select is((select j ->> 'public_slug' from r1), 'rifa-navidena-2026', 'slug follows the old slugify rule');
select is((select j ->> 'status' from r1), 'draft', 'new raffle starts as draft');
select ok(not ((select j from r1) ? 'owner_id'), 'owner_id is never returned');

create temp table r2 as select public.create_raffle('Rifa Navideña ¡2026!', 2, now() + interval '10 days') as j;
select is((select j ->> 'public_slug' from r2), 'rifa-navidena-2026-2', 'duplicate slug gets -2 suffix');

-- publish without tickets
select throws_ok(
  format('select public.publish_raffle(%L)', (select j ->> 'id' from r1)),
  'PT409', 'Raffle cannot be published in its current state.', 'cannot publish before generating tickets');

-- generate tickets (starting at 0)
select is((public.generate_tickets((select (j ->> 'id')::uuid from r1)) ->> 'generated')::int, 3, 'generates total_tickets');
select results_eq(
  format('select number from public.tickets where raffle_id = %L order by number', (select j ->> 'id' from r1)),
  array[0, 1, 2], 'numbers start at starting_number');
select throws_ok(
  format('select public.generate_tickets(%L)', (select j ->> 'id' from r1)),
  'PT409', 'Tickets have already been generated for this raffle.', 'tickets are generated only once');

-- reserve before publish
create temp table t0 as select id from public.tickets where raffle_id = (select (j ->> 'id')::uuid from r1) and number = 0;
select throws_ok(
  format('select public.reserve_ticket(%L)', (select id from t0)),
  'PT409', 'This raffle is not published yet; tickets cannot be reserved.', 'cannot reserve in a draft raffle');

-- update only in draft, then publish
select is((public.update_raffle((select (j ->> 'id')::uuid from r1), p_prize => 'Carro') ->> 'prize'), 'Carro', 'draft raffle is editable');
select is((public.publish_raffle((select (j ->> 'id')::uuid from r1)) ->> 'status'), 'published', 'publishes once tickets exist');
select throws_ok(
  format('select public.update_raffle(%L, p_title => %L)', (select j ->> 'id' from r1), 'x'),
  'PT409', 'Raffle can only be modified while in draft.', 'published raffle is not editable');

-- reserve: expires at draw date; second reservation fails
create temp table res as select public.reserve_ticket((select id from t0)) as j;
select is((select j ->> 'status' from res), 'reserved', 'ticket becomes reserved');
select is((select (j ->> 'expires_at')::timestamptz from res),
  (select (j ->> 'draw_date')::timestamptz from r1), 'reservation expires at the raffle draw date');
select throws_ok(
  format('select public.reserve_ticket(%L)', (select id from t0)),
  'PT409', 'Ticket is not available for reservation.', 'a reserved ticket cannot be reserved again');

-- pay, then immutable
select is((public.mark_ticket_paid((select id from t0)) ->> 'status'), 'paid', 'reserved ticket can be paid');
select ok((select expires_at is null from public.tickets where id = (select id from t0)), 'paid ticket no longer expires');
select throws_ok(
  format('select public.cancel_ticket_reservation(%L)', (select id from t0)),
  'PT409', 'A paid or winning ticket cannot be modified.', 'paid ticket is immutable');

-- winner: unpaid number only records the attempt
select is((public.register_winner((select (j ->> 'id')::uuid from r1), 1) ->> 'valid')::boolean, false, 'unpaid number is not a valid winner');
select is((select status::text from public.raffles where id = (select (j ->> 'id')::uuid from r1)), 'published', 'raffle stays published after an invalid attempt');
select throws_ok(
  format('select public.register_winner(%L, 99)', (select j ->> 'id' from r1)),
  'PT404', 'No ticket with that number exists in this raffle.', 'unknown number is a 404');

-- winner: paid number closes the raffle in one transaction
select is((public.register_winner((select (j ->> 'id')::uuid from r1), 0) ->> 'valid')::boolean, true, 'paid number is a valid winner');
select is((select status::text from public.raffles where id = (select (j ->> 'id')::uuid from r1)), 'closed', 'raffle closes with a valid winner');
select is((select status::text from public.tickets where id = (select id from t0)), 'winner', 'ticket becomes winner');

-- delete blocked with participants
select public.create_participant('Pepe', '3001234567') as p \gset
select public.generate_tickets((select (j ->> 'id')::uuid from r2));
select public.publish_raffle((select (j ->> 'id')::uuid from r2));
select id as r2_ticket from public.tickets where raffle_id = (select (j ->> 'id')::uuid from r2) and number = 1 \gset
select public.assign_ticket_participant(:'r2_ticket', ((:'p')::jsonb ->> 'id')::uuid);
select throws_ok(
  format('select public.delete_raffle(%L)', (select j ->> 'id' from r2)),
  'PT409', 'Raffle has tickets with participants and cannot be deleted.', 'delete blocked when tickets have participants');

-- isolation between organizers
reset role;
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.raffles), 0, 'RLS: another organizer sees no raffles');
select is((select count(*)::int from public.tickets), 0, 'RLS: another organizer sees no tickets');
select throws_ok(
  format('select public.publish_raffle(%L)', (select j ->> 'id' from r2)),
  'PT404', 'Raffle not found.', 'cannot act on another organizer''s raffle');
select throws_ok(
  format('select public.assign_ticket_participant(%L, %L)',
    :'r2_ticket', ((:'p')::jsonb ->> 'id')),
  'PT404', 'Ticket not found.', 'cannot assign on another organizer''s ticket');

-- no direct writes
select throws_ok(
  $$insert into public.raffles (title, total_tickets, draw_date, public_slug) values ('x', 1, now(), 'x')$$,
  '42501', null, 'authenticated cannot insert into tables directly');

-- anonymous
select set_config('role', 'anon', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select count(*) from public.raffles', '42501', null, 'anon cannot read tables');

select * from finish();
rollback;
