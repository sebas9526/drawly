# Database Migrations

Migration tool

Supabase CLI. Migrations are plain SQL files in `supabase/migrations/`, named `<timestamp>_<description>.sql` and applied in order.

---

Rules

Never modify a migration that has been applied to the cloud project.

Always create a new migration.

Never change an existing RPC's signature in place: add a new function or a new optional (defaulted) parameter (see `docs/04-api/VERSIONING.md`).

Every new function: `set search_path = ''`, explicit `grant execute` (functions are not executable by `anon`/`authenticated` by default), helpers in schema `private`.

Every new table: RLS enabled and its policies in the same migration.

Every migration must be covered by pgTAP tests (`supabase/tests`) and reviewed before production.

---

Current migrations

| File | Contents |
| --- | --- |
| `20261213000001_schema.sql` | tables, enums, indexes, triggers |
| `20261213000002_rls.sql` | RLS policies and grants |
| `20261213000003_helpers.sql` | `private` helpers |
| `20261213000004_raffles_tickets.sql` | raffle and ticket RPCs |
| `20261213000005_participants_collaborators.sql` | participant and collaborator RPCs |
| `20261213000006_public.sql` | public portal RPCs |
| `20261213000007_dashboard_analytics.sql` | dashboard and analytics RPCs |
| `20261213000008_sweeps.sql` | pg_cron jobs |
| `20261213000009_auth_health.sql` | `get_me`, `health` |
| `20261213000010_function_privileges.sql` | final `EXECUTE` grants |
| `20261213000011_winner_ticket_index.sql` | partial index covering the `raffles.winner_ticket_id` FK |
| `20261213000012_participant_phone_lock.sql` | phone uniqueness via transaction lock (keeps imported duplicates) |
| `20261213000013_raffle_lottery.sql` | lottery-decided raffles: `lottery_*` columns, `register_lottery_result`, lottery fields in `get_public_raffle` (paid count includes the winner) |
| `20261213000014_raffle_cover.sql` | prize photo: `raffle-covers` Storage bucket and policies, `set_raffle_cover` |
| `20261213000015_winner_counts_as_paid.sql` | dashboard and analytics count the winning ticket as paid (`private.counts_as_paid`); same signatures and JSON |

---

Commands

Create

supabase migration new add_raffle_cover

Apply locally (recreates the local database and runs every migration)

supabase db reset

Test

supabase test db

Regenerate client types

pnpm --filter @drawly/api-client gen:types

Apply to the cloud project

supabase db push

Rollback

There are no down migrations: fix forward with a new migration.
