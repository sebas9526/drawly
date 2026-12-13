# Auth & Multi-tenancy — Setup

Authentication is Supabase Auth (email + password); per-user data isolation is
Row Level Security. See ADR-005.

## Local

```bash
supabase start          # Postgres + Auth + PostgREST in Docker
pnpm dev                # apps/web on http://localhost:3000
```

`apps/web/.env.local` (gitignored):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | "Publishable key" from `supabase status` |

Local auth settings live in `supabase/config.toml` (email confirmations off,
minimum password length 8). Emails sent locally (password reset) can be read
in the Mailpit/Inbucket UI that `supabase status` lists.

## How it works

- Register / login / logout go through `api.auth.*` (`@drawly/api-client`),
  which calls `supabase.auth.signUp / signInWithPassword / signOut`. The web
  keeps the session in cookies through `@supabase/ssr`
  (`apps/web/src/lib/supabase.ts`).
- On sign-up a trigger creates the user's `profiles` row (full name).
- `api.auth.me()` returns the signed-in user (`get_me` function) or a 401.
- Every owned table has `owner_id = auth.uid()` RLS read policies; all writes
  go through database functions that check ownership. Anonymous visitors can
  only call the public portal functions.

## Production

Auth settings for the hosted project are listed in
`docs/deployment/DEPLOYMENT.md` (section 1). Users migrated from the old
backend kept their id and password (argon2id hashes are verified by Supabase
Auth).

Password recovery needs, in Authentication → URL Configuration:

- **Site URL**: the production web origin (e.g. `https://<app>.vercel.app`).
- **Redirect URLs**: `https://<app>.vercel.app/**` and `http://localhost:3000/**`.

Locally the recovery email lands in Mailpit (`http://127.0.0.1:54324`).
