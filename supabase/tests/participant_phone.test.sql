-- Legacy duplicate phones (imported data) coexist; new writes still enforce
-- one live participant per phone and organizer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values ('22222222-2222-2222-2222-222222222222', 'eva@example.com', '{"full_name":"Eva"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon(p_ip text) returns void language sql as $$
  select set_config('role', 'anon', true),
         set_config('request.jwt.claims', '{"role":"anon"}', true),
         set_config('request.headers', json_build_object('x-forwarded-for', p_ip)::text, true);
$$;

-- Two imported people sharing one phone (inserted as the migration does).
insert into public.participants (id, owner_id, full_name, phone, created_at, updated_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '22222222-2222-2222-2222-222222222222', 'Primera', '3190000000', now() - interval '2 days', now()),
  ('aaaaaaaa-0000-4000-8000-000000000002', '22222222-2222-2222-2222-222222222222', 'Segunda', '3190000000', now() - interval '1 day', now());
select is((select count(*)::int from public.participants where phone = '3190000000'), 2,
  'legacy participants that share a phone are both kept');

reset role;
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$select public.create_participant('Tercera', '3190000000')$$,
  'PT409', 'A participant with this phone already exists.', 'a new participant cannot reuse the phone');
select public.create_participant('Otra', '3199999999') ->> 'id' as other_id \gset
select throws_ok(
  format('select public.update_participant(%L, p_phone => %L)', :'other_id', '3190000000'),
  'PT409', 'A participant with this phone already exists.', 'updating to a phone held by another participant is rejected');

select public.create_raffle('Rifa Eva', 3, now() + interval '30 days') ->> 'id' as raffle_id \gset
select public.generate_tickets(:'raffle_id');
select public.publish_raffle(:'raffle_id') ->> 'public_slug' as slug \gset
select public.create_collaborator(array[:'raffle_id']::uuid[], 'Vende') ->> 'id' as seller_id \gset

reset role;
select pg_temp.as_anon('10.9.9.9');
select public.public_reserve(:'slug', 1, 'Alguien', '3190000000', :'seller_id');
select public.public_reserve(:'slug', 2, 'Nueva', '3201112233', :'seller_id');

reset role;
select is((select participant_id::text from public.tickets where raffle_id = :'raffle_id' and number = 1),
  'aaaaaaaa-0000-4000-8000-000000000001', 'public reservation reuses the oldest participant with that phone');
select is((select count(*)::int from public.participants where phone = '3201112233'), 1,
  'a new phone creates exactly one participant');

select * from finish();
rollback;
