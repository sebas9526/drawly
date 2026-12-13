# Tech Stack

## Frontend (`apps/web`)

| Concern | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19 |
| Language | TypeScript (strict) |
| Styling | TailwindCSS + `@drawly/ui` design system |
| Server state | TanStack Query |
| Client state | Zustand |
| Forms / validation | React Hook Form + Zod |
| Backend access | `@drawly/api-client` (wraps `@supabase/supabase-js`); session via `@supabase/ssr` |
| Report exports | `exceljs`, `jspdf` + `jspdf-autotable` (browser-side, loaded on demand) |

## Backend (Supabase)

| Concern | Technology |
| --- | --- |
| Database | PostgreSQL 17 (Supabase) |
| Business logic | plpgsql `SECURITY DEFINER` functions exposed as RPCs |
| Data access control | Row Level Security + function `EXECUTE` grants |
| HTTP API | PostgREST (Supabase Data API) |
| Authentication | Supabase Auth (email + password) |
| Scheduled jobs | pg_cron |
| Migrations | Supabase CLI (`supabase/migrations/*.sql`) |

There is no custom application server.

## Testing

| Layer | Tool |
| --- | --- |
| Database (functions, RLS, grants) | pgTAP (`supabase/tests`, `supabase test db`) |
| Packages and web | Vitest |

## Tooling & infrastructure

| Concern | Technology |
| --- | --- |
| Monorepo | Turborepo + pnpm workspaces |
| Local backend | Supabase CLI (`supabase start`, Docker) |
| Web hosting | Vercel |
| Backend hosting | Supabase Cloud (project `drawly`, us-east-1) |
| Commits | Conventional Commits (commitlint) |
