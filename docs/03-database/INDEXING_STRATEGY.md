# Indexing Strategy

Goals

Fast owner-scoped reads (RLS filters every query by `owner_id`), fast filtering, joins and ordering, and cheap cron sweeps.

---

Indexes (see `supabase/migrations/20261213000001_schema.sql`)

raffles

- `owner_id`, `organization_id`, `status`, `created_at`
- `ux_raffles_public_slug_live` — UNIQUE `public_slug` WHERE `deleted_at IS NULL`
- `ix_raffles_publish_at_draft` — `publish_at` WHERE draft, scheduled and live (scheduled-publish sweep)

participants

- `owner_id`, `email`, `document`, `created_at`
- `ux_participants_owner_phone_live` — UNIQUE `(owner_id, phone)` WHERE `deleted_at IS NULL`

collaborators

- `owner_id`, `user_id`, `email`, `is_active`

collaborator_raffles

- `collaborator_id`, `raffle_id`
- `ux_collaborator_raffles_pair_live` — UNIQUE `(collaborator_id, raffle_id)` WHERE `deleted_at IS NULL`

tickets

- `uq_ticket_raffle_number` — UNIQUE `(raffle_id, number)`
- `(raffle_id, status)` — per-raffle counts and availability
- `owner_id`, `participant_id`, `collaborator_id`, `status`, `reserved_at`
- `ix_tickets_expiring` — `expires_at` WHERE reserved and live (reservation-expiry sweep)

rate_limits

- PK `(bucket, client_key, window_start)`

---

Rules

- Every foreign key is indexed.
- Uniqueness that must ignore soft-deleted rows uses a partial unique index on `deleted_at IS NULL`.
- Sweeps get a partial index matching their `WHERE` clause.

---

Future

GIN / full text search, materialized views for analytics, partitioning of `tickets`, read replicas.
