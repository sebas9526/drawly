-- =============================================================================
-- Row Level Security.
--
-- Model:
--   * authenticated organizers may only SELECT their own rows (owner_id = auth.uid()).
--   * No INSERT/UPDATE/DELETE policies exist: every write goes through the
--     SECURITY DEFINER functions in the following migrations, which enforce the
--     business rules (draft-only edits, ticket state machine, row locks, ...).
--   * anon has no table access at all; the public portal uses dedicated
--     functions that expose only the public fields.
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.raffles enable row level security;
alter table public.participants enable row level security;
alter table public.collaborators enable row level security;
alter table public.collaborator_raffles enable row level security;
alter table public.tickets enable row level security;
alter table public.rate_limits enable row level security;

revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from authenticated;
revoke all on public.rate_limits from authenticated;

-- Explicit read grant (newer Supabase projects no longer grant table access to
-- the API roles by default); RLS below narrows it to the caller's own rows.
grant usage on schema public to anon, authenticated;
grant select on
  public.profiles,
  public.raffles,
  public.participants,
  public.collaborators,
  public.collaborator_raffles,
  public.tickets
to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy raffles_select_own on public.raffles
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy participants_select_own on public.participants
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy collaborators_select_own on public.collaborators
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy collaborator_raffles_select_own on public.collaborator_raffles
  for select to authenticated
  using (
    exists (
      select 1 from public.collaborators c
      where c.id = collaborator_id and c.owner_id = (select auth.uid())
    )
  );

create policy tickets_select_own on public.tickets
  for select to authenticated
  using (owner_id = (select auth.uid()));

-- Functions are not executable by anon/authenticated unless granted explicitly
-- (Supabase grants EXECUTE on new public functions by default).
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
