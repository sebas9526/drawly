# System Architecture

# Drawly

> Modern Raffle Management Platform

---

# Purpose

This document defines the architectural principles, system organization, module boundaries, and design decisions that guide the development of Drawly.

The architecture is designed to support long-term scalability while keeping the MVP simple and cheap to operate.

Drawly is a **Modular Monolith** whose backend is **Supabase**: PostgreSQL holds the data *and* the business rules (as database functions), Supabase Auth handles identity, and a Next.js web app talks to it through a typed client package. There is no custom application server.

---

# Architectural Principles

Every component of Drawly must follow these principles.

## Scalability

The architecture should support future growth without requiring major refactoring.

## Modularity

Business domains remain isolated. Each module owns its own tables, functions and client endpoints.

## Low Coupling

Modules know as little as possible about each other and communicate through clearly defined interfaces (database functions and the `@drawly/api-client` endpoints).

## High Cohesion

Functions, services and modules have one clear responsibility.

## Separation of Concerns

Business logic never lives inside UI components. Business rules live in the database functions; the UI only calls them.

## Clean Code

Readable code is more valuable than clever code.

## SOLID

All modules respect SOLID principles whenever applicable.

## Domain-Oriented Design

The architecture is organized around business domains rather than technical layers.

---

# Architectural Style

```
                    Drawly

          ┌──────────────────────┐
          │  Next.js web (Vercel) │
          │  features/* + hooks   │
          └──────────┬───────────┘
                     │  @drawly/api-client (supabase-js)
                     │  PostgREST /rest/v1  ·  Auth /auth/v1
          ┌──────────▼───────────┐
          │       Supabase        │
          │  Auth · PostgREST     │
          └──────────┬───────────┘
                     │
          ┌──────────▼───────────┐
          │      PostgreSQL       │
          │  RLS (read own rows)  │
          │  RPC functions (write)│
          │  private helpers      │
          │  pg_cron sweeps       │
          └──────────────────────┘
```

---

# Why Modular Monolith on Supabase?

Advantages

- No server to deploy, scale or keep awake
- Lower infrastructure cost
- Business rules run next to the data, inside one transaction, with row locks
- Security enforced by the database (RLS + function grants), not by app code
- Auth, connection pooling and the HTTP API are managed

At the current stage, microservices (or even a dedicated API server) would introduce unnecessary complexity.

---

# System Layers

```
Presentation      apps/web (React components, pages)
      ↓
Application       feature hooks (TanStack Query) + @drawly/api-client
      ↓
API               PostgREST (RPC + RLS-scoped table reads), Supabase Auth
      ↓
Domain            plpgsql SECURITY DEFINER functions (public schema)
      ↓
Infrastructure    private helpers, triggers, pg_cron, rate limits
      ↓
Database          PostgreSQL tables, constraints, indexes
```

## Presentation Layer

Pages and components. Contains no business logic.

## Application Layer

Feature hooks orchestrate use cases and cache server state. `@drawly/api-client` is the only code that talks to Supabase; it maps database errors to `ApiError(message, status)` and returns DTOs.

## Domain Layer

Every write is a database function (RPC) that checks ownership, locks the rows it changes (`FOR UPDATE`) and enforces the business rules. Examples

- A ticket cannot be assigned twice.
- Only published raffles accept reservations.
- A paid or winning ticket cannot be modified.
- A paid ticket number closes the raffle as the winner.

## Infrastructure Layer

Schema `private` (not exposed by the API): error helper, ownership checks, slug generation, JSON serializers, rate limiter, scheduled sweeps.

---

# Module Organization

Each business capability is a module, consistently named across the stack.

| Module | Migration | api-client endpoint | Web feature |
| --- | --- | --- | --- |
| Auth | `*_auth_health.sql`, `profiles` trigger | `auth` | `features/auth` |
| Raffles | `*_raffles_tickets.sql` | `raffles` | `features/raffles` |
| Tickets | `*_raffles_tickets.sql` | `tickets` | `features/tickets` |
| Participants | `*_participants_collaborators.sql` | `participants` | `features/participants` |
| Collaborators | `*_participants_collaborators.sql` | `collaborators` | `features/collaborators` |
| Public portal | `*_public.sql` | `public` | `features/public-raffle` |
| Dashboard & analytics | `*_dashboard_analytics.sql` | `dashboard`, `analytics` | `features/dashboard`, `features/analytics` |

Shared building blocks live in `supabase/migrations/*_helpers.sql` (database) and `packages/*` (frontend).

---

# Dependency Rules

- UI depends on feature hooks; hooks depend on `@drawly/api-client`; the client depends on the generated database types.
- Public RPCs may call `private` helpers; they do not call another module's public RPCs (one documented exception: `unassign_ticket_participant` delegates to `cancel_ticket_reservation` in the same module).
- Nothing in `apps/web` calls `supabase.from(...)` / `supabase.rpc(...)` directly; it goes through the api-client.

---

# Frontend Architecture

Feature-based organization (see `PROJECT_STRUCTURE.md`).

```
apps/web/src/
  app/          Next.js routes
  features/     <feature>/components, hooks, services, types, validators
  components/   shared app components
  lib/          supabase.ts (browser client), api.ts (api-client instance)
```

# State Management

| Concern | Tool |
| --- | --- |
| Server state | TanStack Query |
| Client state | Zustand |
| Form state | React Hook Form |
| Validation | Zod |

---

# Data Flow

```
Browser → React → TanStack Query → @drawly/api-client → supabase-js
        → PostgREST → RPC function (checks owner, locks rows) → PostgreSQL
```

Reads of a single module's own rows (raffles list, tickets list) are plain table queries filtered by RLS; aggregated or cross-table reads (analytics, dashboard, public portal) are RPCs.

---

# Error Handling

Functions raise SQLSTATE `PT<http status>` with a user-facing message; PostgREST returns that HTTP status and the client throws `ApiError(message, status)`. Any other database error becomes a generic message, so internal details never reach the UI. See `docs/04-api/ERROR_HANDLING.md`.

---

# Validation Strategy

```
Frontend   Zod (UX only, never trusted)
   ↓
Database functions   explicit checks → PT422 / PT409
   ↓
Database   CHECK, NOT NULL, FK and unique constraints
```

Validation exists at every layer.

---

# Security

- Supabase Auth (email + password), session in cookies via `@supabase/ssr`.
- RLS on every table: `authenticated` reads only its own rows; no write policies exist.
- `anon` reads no table and may execute only the six public portal functions.
- All functions use `set search_path = ''`; helpers live in the non-exposed `private` schema.
- Rate limiting on public reservations (10 per minute per IP); Supabase Auth rate-limits sign-in/sign-up.
- No secrets in the web app: the URL and anon key are public by design.

See `docs/04-api/AUTHENTICATION.md`.

---

# Background Jobs

Run inside Postgres with **pg_cron** (`*_sweeps.sql`):

| Job | Schedule | Purpose |
| --- | --- | --- |
| `drawly-expire-reservations` | every minute | Releases reservations whose `expires_at` passed |
| `drawly-publish-scheduled-raffles` | every minute | Publishes drafts whose `publish_at` passed |
| `drawly-purge-rate-limits` | hourly | Deletes old rate-limit windows |

`private.cleanup_closed_raffles` exists but is not scheduled (disabled).

---

# Reports & File Storage

Excel and PDF exports are generated in the browser (`exceljs`, `jspdf` + `jspdf-autotable`, loaded on demand) from the same data the on-screen reports show.

File storage is not used yet; Supabase Storage is the natural next step.

---

# Scalability Strategy

Current: one Supabase project (managed Postgres + PostgREST + Auth) and a static/serverless web app.

Future: larger compute tier, read replicas, Edge Functions or workers for integrations (payments, notifications), and extraction of a module into its own service only if a real need appears. The RPC contract keeps the client independent of where the logic runs.

---

# Design Philosophy

Drawly prioritizes maintainability over premature optimization. Simple solutions are preferred until complexity becomes necessary.

---

# Architecture Goals

The architecture should allow future implementation of multi-tenancy (organizations), payment gateways, mobile applications (the api-client is framework-agnostic), notifications, analytics, public APIs and team collaboration without a complete redesign.

---

# Guiding Principle

> Will this decision still make sense when Drawly has thousands of organizations and millions of tickets?

If the answer is yes, the decision is likely correct.
