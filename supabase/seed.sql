-- Local development data (loaded by `supabase db reset`, never in production).
--
-- Organizer: demo@drawly.test / drawly-demo-2026 (local test credentials only)
-- Raffle /r/rifa-demo-loteria: 100 tickets (00-99) played with the Lotería de
-- Medellín, sold by one collaborator. Ticket 83 is paid, ticket 07 is reserved
-- by a buyer with a phone.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0d0d0d0-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'demo@drawly.test',
  extensions.crypt('drawly-demo-2026', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Organizador Demo"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(),
  'd0d0d0d0-0000-4000-8000-000000000001',
  'd0d0d0d0-0000-4000-8000-000000000001',
  'email',
  '{"sub":"d0d0d0d0-0000-4000-8000-000000000001","email":"demo@drawly.test","email_verified":true}',
  now(), now(), now()
);

-- Act as the organizer so the business functions run their normal checks.
select set_config('request.jwt.claim.sub', 'd0d0d0d0-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"d0d0d0d0-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

do $$
declare
  v_raffle uuid;
  v_buyer uuid;
  v_winner uuid;
begin
  v_raffle := (public.create_raffle(
    p_title => 'Rifa demo lotería',
    p_total_tickets => 100,
    p_draw_date => now() + interval '20 days',
    p_description => 'Rifa de ejemplo para desarrollo local.',
    p_prize => 'Moto 0 km',
    p_ticket_price => 20000,
    p_starting_number => 0,
    p_lottery_name => 'Lotería de Medellín'
  ) ->> 'id')::uuid;
  perform public.generate_tickets(v_raffle);
  perform public.publish_raffle(v_raffle);
  perform public.create_collaborator(array[v_raffle], 'Sofía Vendedora', '3205551234');

  v_buyer := (public.create_participant('Ana María Pérez', '3001234567') ->> 'id')::uuid;
  v_winner := (public.create_participant('Carlos Gómez', '3109876543') ->> 'id')::uuid;

  perform public.reserve_ticket(
    (select t.id from public.tickets t where t.raffle_id = v_raffle and t.number = 7), v_buyer);
  perform public.mark_ticket_paid((public.reserve_ticket(
    (select t.id from public.tickets t where t.raffle_id = v_raffle and t.number = 83), v_winner
  ) ->> 'id')::uuid);

end;
$$;
