-- Raffles that play with an official lottery (transparency).
--
-- A raffle may declare the lottery whose main prize decides it. The winning
-- ticket is then derived from the published result (its last N digits), never
-- typed by hand. For every result to map to exactly one ticket, such a raffle
-- must number its tickets from 0 and have 10^N tickets (00-99, 000-999, ...).

alter table public.raffles
  add column lottery_name varchar(100)
    check (lottery_name is null or char_length(btrim(lottery_name)) between 1 and 100),
  add column lottery_result varchar(10)
    check (lottery_result is null or lottery_result ~ '^[0-9]{1,10}$'),
  add column lottery_result_url varchar(500)
    check (lottery_result_url is null or lottery_result_url ~* '^https://'),
  add column lottery_result_at timestamptz;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Digits a lottery result contributes (2 for 00-99), or null when the
-- numbering cannot be decided by a lottery.
create or replace function private.lottery_digits(p_total_tickets integer, p_starting_number integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_starting_number = 0
      and p_total_tickets >= 10
      and p_total_tickets::text ~ '^10+$'
    then char_length(p_total_tickets::text) - 1
  end;
$$;

-- Trims the name ('' clears it) and checks the numbering supports a lottery.
create or replace function private.normalize_lottery(
  p_lottery_name text, p_total_tickets integer, p_starting_number integer
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(p_lottery_name, '')), '');
begin
  if v_name is null then
    return null;
  end if;
  if char_length(v_name) > 100 then
    perform private.fail(422, 'Lottery name must be at most 100 characters.');
  end if;
  if private.lottery_digits(p_total_tickets, p_starting_number) is null then
    perform private.fail(
      422,
      'A raffle that plays with a lottery must number tickets from 0 and have 10, 100, 1000, 10000 or 100000 tickets.'
    );
  end if;
  return v_name;
end;
$$;

-- Shared winner rule (manual number and lottery result): a paid ticket wins
-- and closes the raffle; any other existing number only records the attempt.
-- Expects the raffle row already locked by the caller.
create or replace function private.apply_winner(p_raffle public.raffles, p_ticket_number integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_ticket public.tickets;
begin
  select * into v_ticket from public.tickets t
  where t.raffle_id = p_raffle.id and t.number = p_ticket_number and t.deleted_at is null
  for update;
  if v_ticket.id is null then
    perform private.fail(404, 'No ticket with that number exists in this raffle.');
  end if;

  if v_ticket.status = 'paid' then
    update public.tickets t set status = 'winner', winner_at = now()
    where t.id = v_ticket.id
    returning * into v_ticket;
    update public.raffles r set status = 'closed', closed_at = now(), winner_ticket_id = v_ticket.id
    where r.id = p_raffle.id;
    return jsonb_build_object(
      'valid', true,
      'ticket_number', v_ticket.number,
      'participant_id', v_ticket.participant_id,
      'winner_at', v_ticket.winner_at
    );
  end if;

  update public.raffles r set winner_ticket_id = v_ticket.id where r.id = p_raffle.id;
  return jsonb_build_object(
    'valid', false,
    'ticket_number', v_ticket.number,
    'participant_id', v_ticket.participant_id,
    'winner_at', null
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Raffle create / update: new optional p_lottery_name (contract preserved).
-- ---------------------------------------------------------------------------

drop function public.create_raffle(text, integer, timestamptz, text, text, numeric, integer, timestamptz);
create function public.create_raffle(
  p_title text,
  p_total_tickets integer,
  p_draw_date timestamptz,
  p_description text default '',
  p_prize text default '',
  p_ticket_price numeric default 0,
  p_starting_number integer default 1,
  p_publish_at timestamptz default null,
  p_lottery_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_starting integer := coalesce(p_starting_number, 1);
  v_raffle public.raffles;
begin
  insert into public.raffles (
    owner_id, title, description, prize, ticket_price, total_tickets,
    starting_number, draw_date, publish_at, status, public_slug, lottery_name
  ) values (
    v_uid, p_title, coalesce(p_description, ''), coalesce(p_prize, ''),
    coalesce(p_ticket_price, 0), p_total_tickets, v_starting,
    p_draw_date, p_publish_at, 'draft', private.unique_raffle_slug(p_title),
    private.normalize_lottery(p_lottery_name, p_total_tickets, v_starting)
  )
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

-- p_lottery_name: null keeps the current value, '' removes the lottery.
drop function public.update_raffle(uuid, text, text, text, numeric, integer, timestamptz, timestamptz);
create function public.update_raffle(
  p_raffle_id uuid,
  p_title text default null,
  p_description text default null,
  p_prize text default null,
  p_ticket_price numeric default null,
  p_total_tickets integer default null,
  p_draw_date timestamptz default null,
  p_publish_at timestamptz default null,
  p_lottery_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
  v_total integer;
  v_lottery text;
begin
  if v_raffle.status <> 'draft' then
    perform private.fail(409, 'Raffle can only be modified while in draft.');
  end if;
  v_total := coalesce(p_total_tickets, v_raffle.total_tickets);
  v_lottery := private.normalize_lottery(
    coalesce(p_lottery_name, v_raffle.lottery_name), v_total, v_raffle.starting_number
  );
  update public.raffles r set
    title = coalesce(p_title, r.title),
    description = coalesce(p_description, r.description),
    prize = coalesce(p_prize, r.prize),
    ticket_price = coalesce(p_ticket_price, r.ticket_price),
    total_tickets = v_total,
    draw_date = coalesce(p_draw_date, r.draw_date),
    publish_at = coalesce(p_publish_at, r.publish_at),
    lottery_name = v_lottery
  where r.id = v_raffle.id
  returning * into v_raffle;
  return private.raffle_json(v_raffle);
end;
$$;

-- ---------------------------------------------------------------------------
-- Winner registration
-- ---------------------------------------------------------------------------

-- Same contract and behavior as before; now shares private.apply_winner.
create or replace function public.register_winner(p_raffle_id uuid, p_ticket_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
begin
  if v_raffle.status <> 'published' then
    perform private.fail(409, 'Raffle must be published to register a winner.');
  end if;
  if p_ticket_number is null or p_ticket_number < 0 then
    perform private.fail(422, 'ticket_number must be a non-negative integer.');
  end if;
  return private.apply_winner(v_raffle, p_ticket_number);
end;
$$;

-- Records the official lottery result and derives the winning ticket from its
-- last N digits. An unpaid number keeps the raffle open (same rule as the
-- manual entry); the latest result is kept so it can be corrected.
create function public.register_lottery_result(
  p_raffle_id uuid,
  p_result text,
  p_source_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.get_owned_raffle(p_raffle_id, private.require_uid(), true);
  v_result text := btrim(coalesce(p_result, ''));
  v_url text := nullif(btrim(coalesce(p_source_url, '')), '');
  v_digits integer;
  v_outcome jsonb;
begin
  if v_raffle.status <> 'published' then
    perform private.fail(409, 'Raffle must be published to register a winner.');
  end if;
  if v_raffle.lottery_name is null then
    perform private.fail(409, 'This raffle does not play with a lottery.');
  end if;
  v_digits := private.lottery_digits(v_raffle.total_tickets, v_raffle.starting_number);
  if v_result !~ '^[0-9]+$' or char_length(v_result) > 10 then
    perform private.fail(422, 'The lottery result must contain only digits.');
  end if;
  if char_length(v_result) < v_digits then
    perform private.fail(422, format('The lottery result must have at least %s digits.', v_digits));
  end if;
  if v_url is not null and (v_url !~* '^https://' or char_length(v_url) > 500) then
    perform private.fail(422, 'The result link must be an https:// address.');
  end if;

  update public.raffles r set
    lottery_result = v_result,
    lottery_result_url = v_url,
    lottery_result_at = now()
  where r.id = v_raffle.id
  returning * into v_raffle;

  v_outcome := private.apply_winner(v_raffle, right(v_result, v_digits)::integer);
  return v_outcome || jsonb_build_object('lottery_result', v_result);
end;
$$;

-- ---------------------------------------------------------------------------
-- Public portal: the lottery rule always, the result once the raffle closes.
-- ---------------------------------------------------------------------------

create or replace function public.get_public_raffle(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raffle public.raffles := private.public_raffle_by_slug(p_slug);
  v_counts record;
  v_winner_number integer;
  v_winner_name text;
  v_closed boolean;
begin
  select
    count(*) filter (where t.status = 'available')::integer as available_count,
    count(*) filter (where t.status = 'reserved')::integer as reserved_count,
    -- The winning ticket was paid too: it keeps counting as sold.
    count(*) filter (where t.status in ('paid', 'winner'))::integer as paid_count
  into v_counts
  from public.tickets t
  where t.raffle_id = v_raffle.id and t.deleted_at is null;

  v_closed := v_raffle.status = 'closed' and v_raffle.winner_ticket_id is not null;
  if v_closed then
    select t.number, p.full_name into v_winner_number, v_winner_name
    from public.tickets t
    left join public.participants p on p.id = t.participant_id
    where t.id = v_raffle.winner_ticket_id and t.status = 'winner';
  end if;

  return jsonb_build_object(
    'public_slug', v_raffle.public_slug,
    'title', v_raffle.title,
    'description', v_raffle.description,
    'prize', v_raffle.prize,
    'cover_image', v_raffle.cover_image,
    'ticket_price', v_raffle.ticket_price,
    'draw_date', v_raffle.draw_date,
    'total_tickets', v_raffle.total_tickets,
    'starting_number', v_raffle.starting_number,
    'available_count', v_counts.available_count,
    'reserved_count', v_counts.reserved_count,
    'paid_count', v_counts.paid_count,
    'winner_ticket_number', v_winner_number,
    'winner_participant_name', v_winner_name,
    'lottery_name', v_raffle.lottery_name,
    'lottery_digits', case when v_raffle.lottery_name is not null
      then private.lottery_digits(v_raffle.total_tickets, v_raffle.starting_number) end,
    'lottery_result', case when v_closed then v_raffle.lottery_result end,
    'lottery_result_url', case when v_closed then v_raffle.lottery_result_url end,
    'closed_at', case when v_closed then v_raffle.closed_at end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: new and recreated functions are for signed-in organizers only.
-- ---------------------------------------------------------------------------

revoke all on function private.lottery_digits(integer, integer) from public;
revoke all on function private.normalize_lottery(text, integer, integer) from public;
revoke all on function private.apply_winner(public.raffles, integer) from public;

revoke all on function
  public.create_raffle(text, integer, timestamptz, text, text, numeric, integer, timestamptz, text),
  public.update_raffle(uuid, text, text, text, numeric, integer, timestamptz, timestamptz, text),
  public.register_lottery_result(uuid, text, text)
from public, anon;
grant execute on function
  public.create_raffle(text, integer, timestamptz, text, text, numeric, integer, timestamptz, text),
  public.update_raffle(uuid, text, text, text, numeric, integer, timestamptz, timestamptz, text),
  public.register_lottery_result(uuid, text, text)
to authenticated;
