-- Prize photo: only images uploaded to the owner's Storage folder.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values
  ('44444444-4444-4444-4444-444444444444', 'eva@example.com', '{"full_name":"Eva"}', now(), 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'leo@example.com', '{"full_name":"Leo"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

select ok(exists (select 1 from storage.buckets where id = 'raffle-covers' and public),
  'public raffle-covers bucket exists');

select pg_temp.login('44444444-4444-4444-4444-444444444444');
select public.create_raffle('Rifa foto', 10, now() + interval '5 days') ->> 'id' as raffle_id \gset

\set own_url 'https://abc.supabase.co/storage/v1/object/public/raffle-covers/44444444-4444-4444-4444-444444444444/x/1.webp'

select is(public.set_raffle_cover(:'raffle_id', :'own_url') ->> 'cover_image', :'own_url',
  'an image in the owner''s folder is accepted');
select throws_ok(
  format('select public.set_raffle_cover(%L, %L)', :'raffle_id', 'https://evil.example/pixel.png'),
  'PT422', 'The prize photo must be uploaded to Drawly.', 'arbitrary URLs are rejected');
select throws_ok(
  format('select public.set_raffle_cover(%L, %L)', :'raffle_id',
    'https://abc.supabase.co/storage/v1/object/public/raffle-covers/55555555-5555-5555-5555-555555555555/x/1.webp'),
  'PT422', null, 'another organizer''s folder is rejected');
select throws_ok(
  format('select public.set_raffle_cover(%L, %L)', :'raffle_id', :'own_url' || ''')'),
  'PT422', null, 'characters that could break out of a CSS url() are rejected');
select is(public.set_raffle_cover(:'raffle_id', '') ->> 'cover_image', null, 'empty string removes the photo');

reset role;
select pg_temp.login('55555555-5555-5555-5555-555555555555');
select throws_ok(
  format('select public.set_raffle_cover(%L, null)', :'raffle_id'),
  'PT404', null, 'only the owner can change the photo');

select * from finish();
rollback;
