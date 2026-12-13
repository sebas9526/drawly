# Project Structure

```
drawly/
├── apps/
│   └── web/                     Next.js app (organizer panel + public portal)
│       └── src/
│           ├── app/             routes
│           ├── features/        analytics, auth, collaborators, dashboard,
│           │                    participants, public-raffle, raffles, tickets
│           ├── components/      shared app components
│           └── lib/             supabase.ts (browser client), api.ts (api-client instance)
├── packages/
│   ├── api-client/              typed client over supabase-js (endpoints, DTOs, errors)
│   │   └── src/types/database.ts   generated: pnpm --filter @drawly/api-client gen:types
│   ├── ui/                      design-system components
│   ├── types/                   shared TypeScript types
│   ├── constants/               routes, query keys, roles
│   ├── hooks/                   generic React hooks
│   ├── utils/                   formatting helpers
│   ├── validators/              shared Zod schemas
│   ├── config/                  Tailwind preset, shared config
│   ├── eslint-config/
│   └── tsconfig/
├── supabase/
│   ├── config.toml              local stack configuration
│   ├── migrations/              schema, RLS, functions, cron jobs (Supabase CLI)
│   └── tests/                   pgTAP tests
├── docs/
└── scripts/                     one-off operational scripts
```

## Backend module layout

The backend is the database. Each module is a migration file that owns its functions:

| File | Contents |
| --- | --- |
| `*_schema.sql` | tables, enums, indexes, triggers, `profiles` sign-up trigger |
| `*_rls.sql` | RLS policies and table grants |
| `*_helpers.sql` | schema `private`: errors, auth, slugs, pagination, JSON, rate limiting |
| `*_raffles_tickets.sql` | raffle lifecycle and ticket state machine |
| `*_participants_collaborators.sql` | participants and collaborators CRUD |
| `*_public.sql` | anonymous public portal |
| `*_dashboard_analytics.sql` | dashboard and analytics read models |
| `*_sweeps.sql` | pg_cron jobs |
| `*_auth_health.sql` | `get_me`, `health` |
| `*_function_privileges.sql` | final `EXECUTE` grants |

## Frontend feature layout

Each feature under `apps/web/src/features/<feature>/` contains `components/`, `hooks/`, `services/`, `types/` and `validators/` as needed.
