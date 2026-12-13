-- Raffles decided by an official lottery result (transparency).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values ('33333333-3333-3333-3333-333333333333', 'lia@example.com', '{"full_name":"Lia"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', true),
         set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;

select pg_temp.login('33333333-3333-3333-3333-333333333333');

-- Numbering rule
select throws_ok(
  $$select public.create_raffle('Mala', 100, now() + interval '9 days', p_starting_number => 1, p_lottery_name => 'Lotería de Medellín')$$,
  'PT422',
  'A raffle that plays with a lottery must number tickets from 0 and have 10, 100, 1000, 10000 or 100000 tickets.',
  'lottery needs numbering from 0');
select throws_ok(
  $$select public.create_raffle('Mala', 50, now() + interval '9 days', p_starting_number => 0, p_lottery_name => 'Lotería de Medellín')$$,
  'PT422', null, 'lottery needs a power-of-ten total');
select is(
  public.create_raffle('Sin lotería', 100, now() + interval '9 days', p_starting_number => 1, p_lottery_name => '  ') ->> 'lottery_name',
  null, 'blank lottery name means no lottery');

select public.create_raffle('Rifa Medellín', 100, now() + interval '9 days',
  p_ticket_price => 20000, p_starting_number => 0, p_lottery_name => '  Lotería de Medellín ') ->> 'id' as raffle_id \gset
select is((select lottery_name::text from public.raffles where id = :'raffle_id'), 'Lotería de Medellín',
  'lottery name is trimmed');

-- update_raffle: null keeps, '' clears, incompatible total is rejected
select is(public.update_raffle(:'raffle_id', p_title => 'Rifa Medellín 2026') ->> 'lottery_name',
  'Lotería de Medellín', 'omitting the lottery keeps it');
select throws_ok(
  format('select public.update_raffle(%L, p_total_tickets => 99)', :'raffle_id'),
  'PT422', null, 'a total that breaks the lottery rule is rejected');
select is(public.update_raffle(:'raffle_id', p_lottery_name => '') ->> 'lottery_name', null,
  'empty string removes the lottery');
select is(public.update_raffle(:'raffle_id', p_lottery_name => 'Lotería de Boyacá') ->> 'lottery_name',
  'Lotería de Boyacá', 'lottery can be set again while in draft');

-- Publish with one paid ticket (83) and one reserved ticket (12).
select public.generate_tickets(:'raffle_id');
select public.publish_raffle(:'raffle_id') ->> 'public_slug' as slug \gset
select public.mark_ticket_paid((public.reserve_ticket(
  (select id from public.tickets where raffle_id = :'raffle_id' and number = 83)) ->> 'id')::uuid);
select public.reserve_ticket((select id from public.tickets where raffle_id = :'raffle_id' and number = 12));

-- Public view before the draw: the rule is public, the result is not.
reset role;
select pg_temp.as_anon();
select is((public.get_public_raffle(:'slug') ->> 'lottery_digits')::int, 2, 'public view exposes the digits that play');
select is(public.get_public_raffle(:'slug') ->> 'lottery_result', null, 'no result before the draw');
select throws_ok(
  format('select public.register_lottery_result(%L, %L)', :'raffle_id', '4583'),
  '42501', null, 'anon cannot register a lottery result');

reset role;
select pg_temp.login('33333333-3333-3333-3333-333333333333');

-- Input validation
select throws_ok(
  format('select public.register_lottery_result(%L, %L)', :'raffle_id', '45a3'),
  'PT422', 'The lottery result must contain only digits.', 'result must be digits');
select throws_ok(
  format('select public.register_lottery_result(%L, %L)', :'raffle_id', '7'),
  'PT422', 'The lottery result must have at least 2 digits.', 'result needs enough digits');
select throws_ok(
  format('select public.register_lottery_result(%L, %L, %L)', :'raffle_id', '4583', 'http://loteria.com'),
  'PT422', 'The result link must be an https:// address.', 'result link must be https');

-- An unpaid number does not close the raffle; the attempt is recorded.
select is((public.register_lottery_result(:'raffle_id', '0712') ->> 'valid')::boolean, false,
  'unpaid lottery number is not a winner');
select is((select status::text from public.raffles where id = :'raffle_id'), 'published',
  'raffle stays open after an unpaid number');

-- A paid number wins and closes the raffle.
select is(
  public.register_lottery_result(:'raffle_id', '4583', 'https://www.loteriademedellin.com.co/resultados')
    - 'participant_id' - 'winner_at',
  '{"valid": true, "ticket_number": 83, "lottery_result": "4583"}'::jsonb,
  'winning ticket is the last two digits of the result');
select is((select status::text from public.raffles where id = :'raffle_id'), 'closed', 'raffle is closed');

-- Public view after the draw shows the proof.
reset role;
select pg_temp.as_anon();
select is(
  public.get_public_raffle(:'slug') - array['public_slug','title','description','prize','cover_image','ticket_price',
    'draw_date','total_tickets','starting_number','available_count','reserved_count','paid_count',
    'winner_participant_name','closed_at','lottery_digits'],
  '{"winner_ticket_number": 83, "lottery_name": "Lotería de Boyacá", "lottery_result": "4583",
    "lottery_result_url": "https://www.loteriademedellin.com.co/resultados"}'::jsonb,
  'public view shows the lottery, result, link and winner');
-- Regression: the winning ticket used to drop out of the paid count.
select is((public.get_public_raffle(:'slug') ->> 'paid_count')::int, 1,
  'the winning ticket still counts as paid');

reset role;
select pg_temp.login('33333333-3333-3333-3333-333333333333');
select throws_ok(
  format('select public.register_lottery_result(%L, %L)', :'raffle_id', '1234'),
  'PT409', 'Raffle must be published to register a winner.', 'a closed raffle cannot be redrawn');

select * from finish();
rollback;
