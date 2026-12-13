-- =============================================================================
-- Private helpers shared by the RPC functions. The `private` schema is not
-- exposed through the Data API, so none of this is callable from the browser.
--
-- Error contract: business errors are raised with SQLSTATE 'PT<http status>'.
-- PostgREST turns that into the matching HTTP status, and @drawly/api-client
-- maps it back to the same ApiError(message, status) the FastAPI app produced,
-- so the web UI's status-based handling keeps working unchanged.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.fail(p_status integer, p_message text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  raise exception using errcode = 'PT' || p_status::text, message = p_message;
end;
$$;

-- The signed-in organizer, or 401.
create or replace function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform private.fail(401, 'Authentication required.');
  end if;
  return v_uid;
end;
$$;

-- Same rule as the old validators/slug.py: NFKD, drop non-ASCII, lowercase,
-- collapse every run of non [a-z0-9] into '-', trim dashes.
create or replace function private.slugify(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      btrim(
        regexp_replace(
          lower(btrim(regexp_replace(normalize(coalesce(p_value, ''), NFKD), '[^\x01-\x7F]', '', 'g'))),
          '[^a-z0-9]+', '-', 'g'
        ),
        '-'
      ),
      ''
    ),
    'raffle'
  );
$$;

-- base, base-2, base-3, ... until no live raffle uses it.
create or replace function private.unique_raffle_slug(p_title text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_base text := left(private.slugify(p_title), 110);
  v_candidate text := v_base;
  v_suffix integer := 2;
begin
  while exists (
    select 1 from public.raffles r
    where r.public_slug = v_candidate and r.deleted_at is null
  ) loop
    v_candidate := v_base || '-' || v_suffix;
    v_suffix := v_suffix + 1;
  end loop;
  return v_candidate;
end;
$$;

-- Page size clamped like the old Query(ge=1, le=...) validators.
create or replace function private.page_offset(p_page integer, p_page_size integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (greatest(coalesce(p_page, 1), 1) - 1) * p_page_size;
$$;

create or replace function private.clamp_page_size(p_page_size integer, p_default integer, p_max integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select least(greatest(coalesce(p_page_size, p_default), 1), p_max);
$$;

-- Escapes LIKE wildcards in user search input.
create or replace function private.like_pattern(p_search text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

-- Wire shapes (match packages/api-client/src/dto/*). Internal columns
-- (owner_id, deleted_at) are never returned.
create or replace function private.raffle_json(p_raffle public.raffles)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p_raffle) - 'owner_id' - 'deleted_at';
$$;

create or replace function private.ticket_json(p_ticket public.tickets)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p_ticket) - 'owner_id' - 'deleted_at';
$$;

-- Client IP for rate limiting: first X-Forwarded-For hop (same as the old API).
create or replace function private.client_ip()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_headers jsonb;
begin
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_headers := null;
  end;
  return coalesce(
    nullif(btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''),
    nullif(v_headers ->> 'x-real-ip', ''),
    'unknown'
  );
end;
$$;

-- Fixed-window limiter; raises 429 once p_max hits happen inside the window.
create or replace function private.enforce_rate_limit(p_bucket text, p_max integer, p_window_seconds integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  v_hits integer;
begin
  insert into public.rate_limits as rl (bucket, client_key, window_start, hits)
  values (p_bucket, private.client_ip(), v_window, 1)
  on conflict (bucket, client_key, window_start)
  do update set hits = rl.hits + 1
  returning hits into v_hits;

  if v_hits > p_max then
    perform private.fail(429, 'Too many requests. Please try again later.');
  end if;
end;
$$;
