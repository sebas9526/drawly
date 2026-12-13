# ADR-005: Replace the FastAPI backend with Supabase

- **Status:** Accepted (2026-12-12)
- **Supersedes:** the backend parts of ADR-002 (FastAPI, SQLModel, Alembic) and the hosting in ADR-004 (Neon).

## Context

The FastAPI API ran on Render. The service went to sleep when idle and the app
was left without a backend while organizers were using it. Keeping an always-on
server plus a separate database was cost and operations the product does not
need at its current size.

## Decision

Move the whole backend to a Supabase project (`drawly`):

- **Data:** Supabase Postgres, schema as SQL migrations in `supabase/migrations`.
- **Business rules:** PL/pgSQL `SECURITY DEFINER` functions called over PostgREST
  (RPC). They check ownership, lock rows (`FOR UPDATE`) and keep the same rules
  and error statuses the API had (409 for state conflicts, 404, 422, 401, 429).
- **Security:** RLS on every table; authenticated users can only read their own
  rows and never write tables directly; `anon` can only execute the public portal
  functions.
- **Auth:** Supabase Auth (email + password). Existing users were imported with
  the same UUID and their argon2id hash, so nobody had to reset a password.
- **Background jobs:** `pg_cron` (reservation expiry, scheduled publishing).
- **Client:** `@drawly/api-client` keeps its endpoint signatures and DTOs and now
  wraps supabase-js, so the web app's hooks did not change.
- **Exports:** Excel/PDF are generated in the browser.

## Alternatives

- **Render paid instance (~7 USD/month):** fixes the sleeping, keeps the code,
  but keeps two platforms to operate. Rejected by the product owner.
- **Supabase as database only, FastAPI elsewhere:** still needs an always-on server.

## Consequences

- No own server: nothing to sleep, scale or patch. Web on Vercel, data on Supabase.
- Business logic is SQL: tested with pgTAP (`supabase test db`) in CI.
- Free plan projects pause after ~7 days without traffic; the Pro plan
  (25 USD/month) removes that. A product decision, see DEPLOYMENT.md.
- The REST `/api/v1` contract is gone; the contract is the RPC signatures plus
  the api-client DTOs. They change only by adding, never in place.
- Single-region (us-east-1) like before.
