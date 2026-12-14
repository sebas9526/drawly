# Deployment — Vercel + Supabase

Drawly deploys as two pieces (see ADR-005):

| Piece | Platform | Source |
|---|---|---|
| Frontend (`@drawly/web`) | [Vercel](https://vercel.com) | `apps/web` |
| Backend (database, auth, business rules, cron) | [Supabase](https://supabase.com), project `drawly` (us-east-1) | `supabase/` |

There is no application server.

---

## 1. Supabase project

### Schema

Migrations live in `supabase/migrations` and are applied in filename order.
With the CLI linked to the project:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

Never edit an applied migration; add a new one. After every schema change run
the security and performance advisors (dashboard → Advisors) and regenerate
the client types:

```bash
pnpm --filter @drawly/api-client gen:types
```

### Auth settings (dashboard → Authentication)

| Setting | Value | Why |
|---|---|---|
| Sign In / Providers → Email | enabled | email + password, as before |
| Confirm email | **off** | the app never required email confirmation; with it on, new organizers cannot log in until they click a link |
| Minimum password length | 8 | same rule as the register form |
| URL Configuration → Site URL | `https://<your-app>.vercel.app` | links in auth emails (password reset) |
| URL Configuration → Redirect URLs | `https://<your-app>.vercel.app/**` (plus preview URLs if used) | recovery link returns to `/reset-password` |
| Emails → Templates → Reset password | subject `Restablece tu contraseña de Drawly`, body = `supabase/templates/recovery.html` | branded Spanish email; the logo loads from `{{ .SiteURL }}/email/logo.png`, so set the Site URL first |
| Emails → SMTP Settings (recommended) | a custom SMTP provider | the built-in mailer sends at most 2 emails per hour per project |

### Plan

Free projects pause after about 7 days without requests; a paused project
returns errors until someone restores it from the dashboard. For a live raffle
business use the **Pro** plan (organization billing), which never pauses.

---

## 2. Vercel (web)

Project settings → Environment Variables (Production and Preview):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the project's publishable (anon) key |
| `NEXT_PUBLIC_CONTACT_EMAIL` | optional: overrides the contact email shown in `/terminos` and `/privacidad` (default in `legal-info.ts`) |

Both are public by design; RLS and the function grants decide what they can do.
They are inlined at build time, so **redeploy after changing them**. Remove the
old `NEXT_PUBLIC_API_URL`.

---

## 3. One-time cutover from the old stack (Render + Neon)

Data is copied by `scripts/migrate-neon-to-supabase.sh`. It only reads Neon,
writes Supabase in one transaction, keeps every id, and imports users with
their argon2id hash (they keep their passwords).

1. Copy `.env.migration.example` to `.env.migration` (gitignored) and fill in
   `NEON_DATABASE_URL` (Neon dashboard → Connect; it is also Render's
   `DATABASE_URL` written as `postgresql://…?sslmode=require`). The Supabase
   side uses the project the repo is linked to (`supabase login` +
   `supabase link`), so no Supabase password is needed.
2. Rehearse: `scripts/migrate-neon-to-supabase.sh check` must print
   `Preflight OK`. It reports rows without owner, duplicate slugs or seller links and
   status values the new schema would reject.
3. **Freeze writes:** suspend the Render service (dashboard → Settings → Suspend).
4. `scripts/migrate-neon-to-supabase.sh run`. It ends with
   `Counts match. Migration complete.` or aborts with nothing written.
5. Set the two Vercel variables (section 2) and redeploy.
6. Smoke test: log in with an existing account, open a raffle's tickets,
   open a public raffle page `/r/<slug>`, export a report.
7. Keep Neon untouched as the backup until you decide to delete it. Delete
   the Render service once you are confident.

The migration needs an empty target: run it before anyone uses the new
project. To repeat a rehearsal, reset the remote database first
(`supabase db reset --linked`, destructive).

---

## Pre-flight checklist

- [ ] All migrations applied (`supabase migration list --linked`).
- [ ] Advisors show no RLS / security errors.
- [ ] Auth: email confirmations off, min length 8, Site URL set.
- [ ] Vercel: both `NEXT_PUBLIC_SUPABASE_*` set, `NEXT_PUBLIC_API_URL` removed, redeployed.
- [ ] Plan decided (Free pauses after ~7 days idle; Pro does not).
