-- =============================================================================
-- Periodic sweeps (replace the in-process asyncio scheduler of the old API).
-- They run inside Postgres via pg_cron, so nothing depends on a server staying
-- awake.
-- =============================================================================

-- Releases reservations whose expires_at (the raffle draw date) has passed.
create or replace function private.expire_reservations(p_limit integer default 500)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    select t.id from public.tickets t
    where t.status = 'reserved' and t.expires_at is not null
      and t.expires_at <= now() and t.deleted_at is null
    order by t.expires_at
    limit p_limit
    for update skip locked
  )
  update public.tickets t set
    status = 'available',
    participant_id = null,
    collaborator_id = null,
    reserved_at = null,
    expires_at = null
  from due
  where t.id = due.id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Publishes drafts whose publish_at has passed (raffles without tickets are
-- skipped and retried on the next run, like the old sweep).
create or replace function private.publish_scheduled_raffles(p_limit integer default 500)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    select r.id from public.raffles r
    where r.status = 'draft' and r.publish_at is not null
      and r.publish_at <= now() and r.deleted_at is null
      and exists (select 1 from public.tickets t where t.raffle_id = r.id and t.deleted_at is null)
    order by r.publish_at
    limit p_limit
    for update skip locked
  )
  update public.raffles r set status = 'published'
  from due
  where r.id = due.id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Hard-deletes raffles closed more than p_grace ago. Defined but NOT
-- scheduled: the old RAFFLE_CLEANUP_SWEEP_ENABLED defaulted to false.
-- Enable with:
--   select cron.schedule('drawly-cleanup-closed-raffles', '0 */12 * * *',
--     $$select private.cleanup_closed_raffles()$$);
create or replace function private.cleanup_closed_raffles(
  p_grace interval default interval '24 hours', p_limit integer default 500
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in
    select r.id from public.raffles r
    where r.status = 'closed' and r.closed_at is not null
      and r.closed_at <= now() - p_grace and r.deleted_at is null
    order by r.closed_at
    limit p_limit
    for update skip locked
  loop
    perform private.hard_delete_raffle(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Old rate-limit windows are useless after a minute; keep the table small.
create or replace function private.purge_rate_limits()
returns void
language sql
set search_path = ''
as $$
  delete from public.rate_limits where window_start < now() - interval '1 hour';
$$;

select cron.schedule('drawly-expire-reservations', '* * * * *', $$select private.expire_reservations()$$);
select cron.schedule('drawly-publish-scheduled-raffles', '* * * * *', $$select private.publish_scheduled_raffles()$$);
select cron.schedule('drawly-purge-rate-limits', '17 * * * *', $$select private.purge_rate_limits()$$);
