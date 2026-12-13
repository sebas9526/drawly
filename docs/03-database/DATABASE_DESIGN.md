# Database Design

# Drawly Database Design

Version: 2.0 (Supabase)

---

# Database Engine

PostgreSQL 17 on Supabase.

# Schema Management

Plain SQL migrations in `supabase/migrations/` (Supabase CLI). No ORM: the database is accessed through PostgREST, and the TypeScript types are generated from the schema (`pnpm --filter @drawly/api-client gen:types`).

---

# Naming Convention

- Tables and columns: `snake_case` (`raffles`, `created_at`, `ticket_price`).
- Foreign keys: `<entity>_id` (`raffle_id`, `participant_id`).
- Indexes: `ix_<table>_<column>`; partial unique indexes: `ux_<table>_<what>_live`.
- Function arguments: `p_<name>`.

---

# Primary Keys

Every table uses `uuid` (`gen_random_uuid()`), except `rate_limits` (composite key) and `profiles` (its id **is** the `auth.users` id).

# Audit Fields

Every domain table has `created_at`, `updated_at` (kept current by a `touch_updated_at` trigger) and nullable `deleted_at` (soft delete). All timestamps are `timestamptz`.

# Enums

- `raffle_status`: `draft`, `published`, `closed`, `archived`
- `ticket_status`: `available`, `reserved`, `paid`, `cancelled`, `winner`

---

# Ownership (multi-tenancy)

`raffles`, `participants`, `collaborators` and `tickets` carry `owner_id → auth.users(id)`. It is denormalized onto `tickets` and `collaborators` so owner-scoped reads need no join. RLS policies read `owner_id = auth.uid()`; every write function checks it too. Fetching another organizer's row returns `404` (existence is not leaked).

---

# Tables

## profiles

Organizer data. Credentials (email, password hash) live in `auth.users`, managed by Supabase Auth.

| Column | Type |
|---|---|
| id | uuid PK, FK `auth.users.id` (on delete cascade) |
| full_name | varchar(150) NOT NULL |
| avatar_url | text NULL |
| created_at / updated_at / deleted_at | timestamptz |

Created by the `on_auth_user_created` trigger on sign-up; `full_name` comes from the sign-up metadata (falls back to the email's local part).

## raffles

| Column | Type |
|---|---|
| id | uuid PK |
| owner_id | uuid FK `auth.users` |
| organization_id | uuid NULL (reserved, no FK yet) |
| title | varchar(150), 1–150 chars |
| description | text, ≤ 5000 |
| prize | text, ≤ 2000 |
| cover_image | text NULL |
| ticket_price | numeric(12,2) ≥ 0 |
| total_tickets | integer 1–100000 |
| starting_number | integer, `0` or `1` (default 1, set once at creation) |
| draw_date | timestamptz NOT NULL |
| publish_at | timestamptz NULL (scheduled publication) |
| status | raffle_status (default `draft`) |
| closed_at | timestamptz NULL |
| winner_ticket_id | uuid NULL FK `tickets.id` |
| public_slug | varchar(120) NOT NULL |
| lottery_name | varchar(100) NULL — official lottery that decides the raffle |
| lottery_result | varchar(10) NULL — digits of the latest result registered |
| lottery_result_url | varchar(500) NULL — https link to the official result |
| lottery_result_at | timestamptz NULL |
| audit fields | |

- Ticket generation produces `starting_number .. starting_number + total_tickets - 1` (e.g. `0..99`).
- `cover_image` is the prize photo: a public URL of the Storage bucket `raffle-covers` (`<owner_id>/<raffle_id>/<file>`, jpeg/png/webp up to 2 MB, owners write only their folder), set through `set_raffle_cover`.
- A lottery raffle numbers from 0 and has 10^N tickets; its winner is the last N digits of `lottery_result` (see ADR-006).
- `delete_raffle` **hard-deletes** the raffle and its tickets/links, and is refused while any ticket has a participant.

## participants

| Column | Type |
|---|---|
| id | uuid PK |
| owner_id | uuid FK `auth.users` |
| full_name | varchar(150) NOT NULL |
| phone | varchar(30) NOT NULL |
| email | varchar(150) NULL (normalized to lowercase) |
| document | varchar(50) NULL |
| address | text NULL, ≤ 2000 |
| city | varchar(80) NULL |
| notes | text NULL, ≤ 2000 |
| audit fields | |

Phone is unique per organizer among live rows. Deletion is soft and refused while the participant has tickets.

## collaborators

A sales collaborator (seller) that can be linked to many raffles.

| Column | Type |
|---|---|
| id | uuid PK |
| owner_id | uuid FK `auth.users` |
| user_id | uuid NULL FK `auth.users` (reserved: future collaborator login) |
| name | varchar(150) NOT NULL |
| phone | varchar(30) NULL |
| email | varchar(150) NULL |
| color | varchar(9), hex color (default `#4F46E5`) |
| notes | text NULL, ≤ 2000 |
| is_active | boolean (default true) |
| audit fields | |

## collaborator_raffles

Many-to-many link between collaborators and raffles.

| Column | Type |
|---|---|
| id | uuid PK |
| collaborator_id | uuid FK `collaborators.id` |
| raffle_id | uuid FK `raffles.id` (on delete cascade) |
| audit fields | |

## tickets

| Column | Type |
|---|---|
| id | uuid PK |
| owner_id | uuid FK `auth.users` |
| raffle_id | uuid FK `raffles.id` |
| participant_id | uuid NULL FK `participants.id` |
| collaborator_id | uuid NULL FK `collaborators.id` (seller credit) |
| number | integer ≥ 0 |
| status | ticket_status (default `available`) |
| reserved_at / expires_at / sold_at / winner_at | timestamptz NULL |
| audit fields | |

- `expires_at` is set to the raffle's `draw_date` on reservation; the `drawly-expire-reservations` cron job releases reserved tickets once it passes.
- A `paid` or `winner` ticket cannot be modified.
- `collaborator_id` must be linked to the ticket's raffle; it is cleared when the reservation is released.

## rate_limits

Fixed-window counters for the anonymous `public_reserve` function.

| Column | Type |
|---|---|
| bucket | text |
| client_key | text (client IP) |
| window_start | timestamptz |
| hits | integer |

PK `(bucket, client_key, window_start)`. Not readable by `anon` or `authenticated`; purged hourly.

---

# Relationships

```
auth.users 1 ── 1 profiles
auth.users 1 ── * raffles, participants, collaborators, tickets (owner_id)
raffles    1 ── * tickets
participants 1 ── * tickets
collaborators 1 ── * tickets (seller)
collaborators * ── * raffles (collaborator_raffles)
raffles    0..1 ── 1 tickets (winner_ticket_id)
```

---

# Constraints

- `UNIQUE (raffle_id, number)` on tickets.
- `public_slug` unique among live raffles (partial unique index).
- `(owner_id, phone)` unique among live participants.
- `(collaborator_id, raffle_id)` unique among live links.
- `CHECK` constraints for lengths, ranges, `starting_number`, `ticket_price`, collaborator color.

---

# Access Model

- RLS is enabled on every table. `authenticated` has `SELECT` only, narrowed to its own rows; there are no INSERT/UPDATE/DELETE policies.
- Every write goes through a `SECURITY DEFINER` function that checks ownership and locks rows with `FOR UPDATE`.
- `anon` has no table access.

See `docs/04-api/API_SPECIFICATION.md` for the functions.

---

# Soft Delete

Participants, collaborators and collaborator links are soft-deleted (`deleted_at`). Raffles are hard-deleted by `delete_raffle` (only when no ticket has a participant). All reads filter `deleted_at is null`.

---

# Read Models

Dashboard and analytics add no tables: they are functions that aggregate `raffles`, `tickets`, `participants` and `collaborators`. "Received revenue" is derived from `tickets.status = 'paid'`, not from real transactions.

---

# Future Tables

payments, payment_transactions, notifications, audit_logs, roles, permissions, organizations, organization_members, webhooks, settings, activity_logs.

---

# Database Principles

- Business integrity enforced by database constraints and functions.
- No duplicated business data (except the documented `owner_id` denormalization).
- Every foreign key indexed.
- UUID everywhere.
- Audit fields in every table.
- No raw SQL from clients: only RLS-scoped selects and RPCs.
