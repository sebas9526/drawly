-- =============================================================================
-- Drawly schema (ported from the FastAPI/SQLModel models + Alembic 0001-0013).
--
-- Conventions kept from docs/03-database/DATABASE_DESIGN.md:
--   * UUID primary keys, created_at / updated_at / deleted_at on every table.
--   * Status columns are native enums whose labels are exactly the wire values
--     @drawly/api-client already expects ('draft', 'available', ...); the old
--     VARCHAR(20) values load into them as-is.
--   * owner_id scopes every organizer-owned row; it now references auth.users.
-- =============================================================================

create extension if not exists pg_cron with schema pg_catalog;

create type public.raffle_status as enum ('draft', 'published', 'closed', 'archived');
create type public.ticket_status as enum ('available', 'reserved', 'paid', 'cancelled', 'winner');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: organizer data that used to live on the old `users` table.
-- Credentials (email, password hash) now live in auth.users.
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name varchar(150) not null check (char_length(btrim(full_name)) between 1 and 150),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- A profile is created with every sign-up; full_name comes from the sign-up
-- metadata (supabase.auth.signUp({ options: { data: { full_name } } })).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, created_at, updated_at)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.created_at,
    new.created_at
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- raffles
-- ---------------------------------------------------------------------------

create table public.raffles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  organization_id uuid,
  title varchar(150) not null check (char_length(title) between 1 and 150),
  description text not null default '' check (char_length(description) <= 5000),
  prize text not null default '' check (char_length(prize) <= 2000),
  cover_image text,
  ticket_price numeric(12, 2) not null default 0 check (ticket_price >= 0),
  total_tickets integer not null check (total_tickets between 1 and 100000),
  starting_number integer not null default 1 check (starting_number in (0, 1)),
  draw_date timestamptz not null,
  publish_at timestamptz,
  status public.raffle_status not null default 'draft',
  closed_at timestamptz,
  winner_ticket_id uuid,
  public_slug varchar(120) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index ix_raffles_owner_id on public.raffles (owner_id);
create index ix_raffles_organization_id on public.raffles (organization_id);
create index ix_raffles_status on public.raffles (status);
create index ix_raffles_created_at on public.raffles (created_at);
-- Unique among live raffles only, so a deleted raffle never blocks its slug.
-- (The old app checked this in Python only, which raced on concurrent creates.)
create unique index ux_raffles_public_slug_live on public.raffles (public_slug)
  where deleted_at is null;
create index ix_raffles_publish_at_draft on public.raffles (publish_at)
  where status = 'draft' and publish_at is not null and deleted_at is null;

create trigger raffles_touch_updated_at
  before update on public.raffles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- participants
-- ---------------------------------------------------------------------------

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  full_name varchar(150) not null check (char_length(full_name) between 1 and 150),
  phone varchar(30) not null check (char_length(phone) between 1 and 30),
  email varchar(150),
  document varchar(50),
  address text check (char_length(address) <= 2000),
  city varchar(80),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index ix_participants_owner_id on public.participants (owner_id);
create index ix_participants_email on public.participants (email);
create index ix_participants_document on public.participants (document);
create index ix_participants_created_at on public.participants (created_at);
-- One live participant per phone per organizer (was app-level only).
create unique index ux_participants_owner_phone_live on public.participants (owner_id, phone)
  where deleted_at is null;

create trigger participants_touch_updated_at
  before update on public.participants
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- collaborators + collaborator_raffles (many-to-many)
-- ---------------------------------------------------------------------------

create table public.collaborators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  -- Reserved for the future "collaborator becomes a login user" flow.
  user_id uuid references auth.users (id),
  name varchar(150) not null check (char_length(name) between 1 and 150),
  phone varchar(30),
  email varchar(150),
  color varchar(9) not null default '#4F46E5'
    check (color ~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$'),
  notes text check (char_length(notes) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index ix_collaborators_owner_id on public.collaborators (owner_id);
create index ix_collaborators_user_id on public.collaborators (user_id);
create index ix_collaborators_email on public.collaborators (email);
create index ix_collaborators_is_active on public.collaborators (is_active);

create trigger collaborators_touch_updated_at
  before update on public.collaborators
  for each row execute function public.touch_updated_at();

create table public.collaborator_raffles (
  id uuid primary key default gen_random_uuid(),
  collaborator_id uuid not null references public.collaborators (id),
  raffle_id uuid not null references public.raffles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index ix_collaborator_raffles_collaborator_id on public.collaborator_raffles (collaborator_id);
create index ix_collaborator_raffles_raffle_id on public.collaborator_raffles (raffle_id);
-- One live link per pair (was app-level only, and not de-duplicated).
create unique index ux_collaborator_raffles_pair_live
  on public.collaborator_raffles (collaborator_id, raffle_id)
  where deleted_at is null;

create trigger collaborator_raffles_touch_updated_at
  before update on public.collaborator_raffles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- tickets
-- ---------------------------------------------------------------------------

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id),
  raffle_id uuid not null references public.raffles (id),
  participant_id uuid references public.participants (id),
  collaborator_id uuid references public.collaborators (id),
  number integer not null check (number >= 0),
  status public.ticket_status not null default 'available',
  reserved_at timestamptz,
  expires_at timestamptz,
  sold_at timestamptz,
  winner_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint uq_ticket_raffle_number unique (raffle_id, number)
);

create index ix_tickets_owner_id on public.tickets (owner_id);
create index ix_tickets_participant_id on public.tickets (participant_id);
create index ix_tickets_collaborator_id on public.tickets (collaborator_id);
create index ix_tickets_status on public.tickets (status);
create index ix_tickets_reserved_at on public.tickets (reserved_at);
create index ix_tickets_raffle_status on public.tickets (raffle_id, status);
create index ix_tickets_expiring on public.tickets (expires_at)
  where status = 'reserved' and expires_at is not null and deleted_at is null;

create trigger tickets_touch_updated_at
  before update on public.tickets
  for each row execute function public.touch_updated_at();

alter table public.raffles
  add constraint raffles_winner_ticket_id_fkey
  foreign key (winner_ticket_id) references public.tickets (id);

-- ---------------------------------------------------------------------------
-- rate_limits: fixed-window counters for the anonymous reservation endpoint
-- (replaces the in-memory limiter of the old API).
-- ---------------------------------------------------------------------------

create table public.rate_limits (
  bucket text not null,
  client_key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, client_key, window_start)
);
