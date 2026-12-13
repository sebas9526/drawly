# Deployment Architecture

| Component | Where | Notes |
| --- | --- | --- |
| Web app (`apps/web`) | Vercel | Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (both public) |
| Database, API, Auth, cron | Supabase project `drawly` (us-east-1) | Schema applied from `supabase/migrations` |

There is no application server to deploy. The browser talks to Supabase directly; security is enforced in the database (RLS + function grants).

## Environments

| Environment | Backend | Web |
| --- | --- | --- |
| Local | `supabase start` (Docker) at `http://127.0.0.1:54321` | `pnpm dev` (or `docker compose up web`) |
| Production | Supabase Cloud project `drawly` | Vercel |

## Release flow

1. Database changes: new migration in `supabase/migrations`, verified locally with `supabase db reset` + `supabase test db`, then applied to the cloud project (`supabase db push`).
2. Regenerate client types when function signatures change: `pnpm --filter @drawly/api-client gen:types`.
3. Web: Vercel builds and deploys `apps/web`.

Migrations ship before the web build that depends on them; RPC signatures are never changed in place (see `docs/04-api/VERSIONING.md`), so an older web build keeps working.

## Operational notes

- The Supabase Free plan pauses a project after ~7 days of inactivity; the Pro plan avoids it.
- Scheduled jobs run in pg_cron inside the database, so nothing depends on a server staying awake.
