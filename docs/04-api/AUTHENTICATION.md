# Authentication

Drawly is a multi-tenant SaaS: every user (organizer) signs in and only ever sees their own raffles, tickets, participants and collaborators. Authentication is provided by **Supabase Auth**.

## Overview

- **Method:** email + password (Supabase Auth). Minimum password length: 8. Passwords are hashed and stored by Supabase in `auth.users`; Drawly never handles a hash.
- **Migrated users** kept their UUID and their argon2id hash from the previous backend; Supabase Auth verifies argon2id, so they sign in with the same password.
- **Profile:** a `public.profiles` row is created by the `on_auth_user_created` trigger on sign-up, with `full_name` from the sign-up metadata.
- **Session:** a Supabase access token (JWT) + refresh token, stored in **cookies** by the `@supabase/ssr` browser client (`apps/web/src/lib/supabase.ts`) and refreshed automatically. Every PostgREST request carries the token, so the database sees the caller as role `authenticated` with `auth.uid()` = user id.
- **Rate limiting:** sign-in and sign-up are rate-limited by Supabase Auth.

## Flow

```
Register / Login ──▶ Supabase Auth ──▶ session stored in cookies (@supabase/ssr)
        │
        ▼
api-client calls get_me() ──▶ AuthUser
        │
        ▼
Every request carries the JWT ──▶ PostgREST runs as `authenticated`
        │                               │
        │                               └─▶ no/expired session ⇒ 401
        ▼
RLS + function ownership checks ⇒ only the caller's data
```

## Client API (`@drawly/api-client` → `auth`)

| Method | Backend | Errors |
| --- | --- | --- |
| `register({ full_name, email, password })` | `auth.signUp` (email lowercased, `full_name` in metadata), then `get_me` | `409` email taken, `422` weak password / invalid data, `429` |
| `login({ email, password })` | `auth.signInWithPassword`, then `get_me` | `401` invalid credentials, `429` |
| `logout()` | `auth.signOut` | — |
| `me()` | `get_me()` RPC | `401` without session |
| `requestPasswordReset(email, redirectTo)` | `auth.resetPasswordForEmail` (same answer whether or not the email exists) | `429` |
| `startPasswordRecovery(params)` | `?code=` → `exchangeCodeForSession` (skipped if the browser client already did it); `#access_token` → `setSession` | `401` link invalid / expired |
| `updatePassword(password)` | `auth.updateUser({ password })`, then `get_me` | `422` weak or same password, `401` session expired |

### Password recovery (web)

1. `/forgot-password` asks for the email and calls `requestPasswordReset` with `redirectTo = <origin>/reset-password`.
2. The email link verifies the token at Supabase Auth and comes back to `/reset-password?code=…` (PKCE).
   Recovery emails sent from the Supabase dashboard use the implicit flow and land on the Site URL as
   `/#access_token=…&type=recovery`; `RecoveryLinkRedirect` (mounted in `providers.tsx`) forwards them to
   `/reset-password` keeping the fragment.
3. `/reset-password` opens the recovery session, strips the tokens from the address bar, and lets the user
   set the new password (min. 8). Used or expired links (`#error=…&error_code=otp_expired`) show "Enlace no válido".

The redirect URL must be allowed in Auth → URL Configuration (`additional_redirect_urls` locally).

`get_me()` returns `{ id, full_name, email, avatar_url, email_verified_at, created_at }`. Supabase Auth error codes are mapped to these statuses in `packages/api-client/src/endpoints/auth.ts`.

`createDrawlyApiClient({ supabase, onUnauthorized? })` calls `onUnauthorized` whenever the backend answers 401.

## Route protection & data isolation

In the web app, `RequireAuth` / `RedirectAuthenticated` (`apps/web/src/features/auth/components`) guard the private and auth pages. That is UX only; the real enforcement is in the database:

- RLS on every table: `authenticated` may only `SELECT` rows where `owner_id = auth.uid()`. There are no write policies.
- Every write is a `SECURITY DEFINER` function that calls `private.require_uid()` (401 without session) and checks ownership. Another organizer's id returns `404` (existence is not leaked).
- `anon` cannot read any table; it may only execute the public portal functions and `health`.
- A participant created through the public portal is filed under the **raffle owner**; generated tickets inherit the raffle's `owner_id`.

## Configuration

| Where | Setting |
| --- | --- |
| `apps/web/.env` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public by design) |
| `supabase/config.toml` (local) / Supabase dashboard (cloud) | sign-up enabled, email confirmations, JWT expiry, password length, auth rate limits |

No auth secret lives in the repository or the web app.

## Not yet included

Password recovery, email verification flow, social login, and roles/permissions (Owner, Administrator, Seller, Viewer). Supabase Auth supports the first three; `collaborators.user_id` is reserved for collaborator logins.
