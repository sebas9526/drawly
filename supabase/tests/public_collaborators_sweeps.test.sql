-- Participants, collaborators, the public portal, rate limiting, the pg_cron
-- sweeps and the analytics read models.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role)
values ('11111111-1111-1111-1111-111111111111', 'ana@example.com', '{"full_name":"Ana"}', now(), 'authenticated', 'authenticated');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon(p_ip text) returns void language sql as $$
  select set_config('role', 'anon', true),
         set_config('request.jwt.claims', '{"role":"anon"}', true),
         set_config('request.headers', json_build_object('x-forwarded-for', p_ip)::text, true);
$$;

reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');

-- Setup: published raffle with 5 tickets (1..5) and one active seller.
select public.create_raffle('Gran Rifa', 5, now() + interval '30 days', p_ticket_price => 10000) ->> 'id' as raffle_id \gset
select public.generate_tickets(:'raffle_id');
select public.publish_raffle(:'raffle_id');
select public.create_collaborator(array[:'raffle_id']::uuid[], 'Carlos', p_color => '#059669') ->> 'id' as seller_id \gset
select public.create_collaborator(array[:'raffle_id']::uuid[], 'Inactiva', p_is_active => false) ->> 'id' as inactive_id \gset

-- Participants
select is((public.create_participant('  Ana Gómez ', ' 3001112233 ', p_email => '') ->> 'full_name'), 'Ana Gómez', 'participant name is trimmed');
select throws_ok(
  $$select public.create_participant('Otra', '3001112233')$$,
  'PT409', 'A participant with this phone already exists.', 'duplicate phone per organizer is rejected');
select is((public.list_participants(p_search => 'gómez') -> 'items' -> 0 ->> 'phone'), '3001112233', 'search is case-insensitive');
select is((public.list_participants(p_search => '%') ->> 'total')::int, 0, 'LIKE wildcards in search are escaped');
select throws_ok(
  $$select public.create_participant('X', '3009998877', p_email => 'nope')$$,
  'PT422', 'Invalid email address.', 'invalid email is rejected');

-- Collaborators
select is((public.get_collaborator(:'seller_id') -> 'raffle_ids' ->> 0), :'raffle_id', 'collaborator carries its raffle ids');
select throws_ok(
  format('select public.create_collaborator(array[]::uuid[], %L)', 'Sin rifas'),
  'PT422', 'At least one raffle is required.', 'collaborator needs a raffle');
select is((public.list_collaborators(p_sort => 'name', p_order => 'asc') -> 'items' -> 0 ->> 'name'), 'Carlos', 'collaborators sort by name');
select is((public.list_collaborators(p_is_active => false) ->> 'total')::int, 1, 'collaborators filter by is_active');
select is(jsonb_array_length(public.set_raffle_collaborators(:'raffle_id', array[:'seller_id', :'seller_id']::uuid[])), 1,
  'setting raffle collaborators de-duplicates and replaces the set');
select is((select count(*)::int from public.collaborator_raffles where raffle_id = :'raffle_id' and deleted_at is null), 1,
  'the unlinked collaborator link is soft-deleted');
select public.set_raffle_collaborators(:'raffle_id', array[:'seller_id', :'inactive_id']::uuid[]);

-- Public portal (anon)
reset role;
select pg_temp.as_anon('203.0.113.7');
select throws_ok($$select public.get_public_raffle('no-existe')$$, 'PT404', 'Raffle not found.', 'unknown slug is a 404');
select is((public.get_public_raffle('gran-rifa') ->> 'available_count')::int, 5, 'public view has status counts');
select ok(not (public.get_public_raffle('gran-rifa') ? 'id'), 'public view exposes no internal id');
select is((public.list_public_tickets('gran-rifa', 1, 2) -> 'items')::text, '[{"number": 1, "status": "available"}, {"number": 2, "status": "available"}]',
  'public tickets are paginated and expose only number + status');
select is(jsonb_array_length(public.list_public_collaborators('gran-rifa')), 1, 'only active collaborators are listed publicly');
select throws_ok(
  format('select public.public_reserve(%L, 1, %L, %L, %L)', 'gran-rifa', 'Luis', '3005556677', :'inactive_id'),
  'PT404', 'Collaborator not found for this raffle.', 'an inactive collaborator cannot take public reservations');
reset role;
select is((select count(*)::int from public.participants where phone = '3005556677'), 0,
  'a failed public reservation leaves no participant behind (atomic)');
select pg_temp.as_anon('203.0.113.7');
select is((public.public_reserve('gran-rifa', 1, 'Luis', '3005556677', :'seller_id') ->> 'status'), 'reserved', 'public reservation works');
select throws_ok(
  format('select public.public_reserve(%L, 1, %L, %L, %L)', 'gran-rifa', 'Eva', '3007778899', :'seller_id'),
  'PT409', 'Ticket is not available for reservation.', 'a taken number cannot be reserved publicly');
select is((public.public_reserve('gran-rifa', 2, 'Otro nombre', '3005556677', :'seller_id') ->> 'status'), 'reserved',
  'same phone reuses the existing participant');
reset role;
select is((select count(*)::int from public.participants where phone = '3005556677'), 1, 'participant is found by phone, not duplicated');
select pg_temp.as_anon('203.0.113.7');
select is(jsonb_array_length(public.get_referral_raffles(:'seller_id')), 1, 'referral link lists the seller''s published raffles');
select throws_ok(format('select public.get_referral_raffles(%L)', :'inactive_id'),
  'PT404', 'This referral link is not valid.', 'inactive referral link is a 404');

-- Rate limit: 10 reservation attempts per minute per IP (2 already used).
reset role;
select pg_temp.as_anon('198.51.100.9');
select lives_ok(
  format($f$select public.public_reserve('gran-rifa', 3, 'R', '3000000001', %L)$f$, :'seller_id'),
  'first reservation from a new IP is allowed');
reset role;
update public.rate_limits set hits = 10 where client_key = '198.51.100.9';
reset role;
select pg_temp.as_anon('198.51.100.9');
select throws_ok(
  format($f$select public.public_reserve('gran-rifa', 4, 'R', '3000000002', %L)$f$, :'seller_id'),
  'PT429', 'Too many requests. Please try again later.', 'the 11th attempt in a window is rejected');

-- Sweeps (run as the cron job's owner)
reset role;
update public.tickets set expires_at = now() - interval '1 minute'
where raffle_id = :'raffle_id' and number = 1;
select is(private.expire_reservations(), 1, 'expired reservation is released');
select is((select status::text from public.tickets where raffle_id = :'raffle_id' and number = 1), 'available',
  'released ticket is available again');

reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');
select public.create_raffle('Programada', 1, now() + interval '30 days', p_publish_at => now() + interval '1 hour') ->> 'id' as sched_id \gset
select public.generate_tickets(:'sched_id');
reset role;
update public.raffles set publish_at = now() - interval '1 minute' where id = :'sched_id';
select is(private.publish_scheduled_raffles(), 1, 'scheduled raffle is published once publish_at passes');

-- Analytics smoke (owner-scoped read models return the DTO shapes)
reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');
select is((public.analytics_dashboard() ->> 'raffles_total')::int, 2, 'executive dashboard counts raffles');
select is((public.dashboard_overview() -> 'tickets' ->> 'reserved')::int, 2, 'overview counts reserved tickets');

select * from finish();
rollback;
