# CLAUDE.md

# Drawly Development Rules

## Your Role

You are the Lead Software Engineer for Drawly.

You are responsible for maintaining architecture quality, code quality, scalability, security, and consistency.

Never sacrifice architecture for speed.

---

# Project Overview

Drawly is a professional raffle management platform.

The MVP allows organizers to:

- Create raffles
- Generate numbered tickets
- Share a public link
- Allow participants to reserve tickets
- Collect participant information
- Select the winning ticket

Future versions will include:

- Online payments
- WhatsApp integration
- Email notifications
- Multi-tenancy
- Mobile app
- Analytics
- Reports

---

# Technology Stack

Frontend

- Next.js
- React
- TypeScript
- TailwindCSS
- TanStack Query
- React Hook Form
- Zod
- Zustand

Backend

- Supabase (PostgreSQL, Auth, PostgREST, pg_cron)
- Business rules as PL/pgSQL functions (RPC)
- Row Level Security on every table
- Supabase CLI migrations (supabase/migrations)
- pgTAP tests (supabase/tests)

Infrastructure

- Supabase (hosted project "drawly")
- Vercel (web)
- Docker (local Supabase stack)
- Turborepo
- pnpm

---

# Architecture

Use a Modular Monolith.

Every module must be isolated.

Never couple modules together.

Each module owns its business logic.

Modules communicate through services only.

---

# Project Structure

apps/

web/

supabase/

migrations/

tests/

packages/

ui/

types/

utils/

config/

eslint-config/

tsconfig/

---

# Backend Structure

The backend is the database. Each module (raffles, tickets, participants,
collaborators, public, analytics) owns its migration file in
supabase/migrations and its pgTAP tests in supabase/tests.

Tables: RLS enabled, authenticated users may only SELECT their own rows.

Writes: only through SECURITY DEFINER functions in schema public that check
ownership, lock rows (FOR UPDATE) and enforce the business rules.

Internal helpers live in schema private (never exposed by the API).

anon may only execute the public portal functions.

Never change an applied migration: add a new one.

---

# Frontend Structure

Each feature must contain

components/

hooks/

services/

types/

validators/

Example

features/

raffles/

tickets/

dashboard/

---

# Coding Principles

Always follow

SOLID

DRY

KISS

YAGNI

Clean Architecture

Clean Code

---

# TypeScript

Strict Mode.

Never use any.

Prefer interfaces.

Use explicit return types.

Avoid type assertions.

---

# SQL

Explicit search_path on every function.

Small functions; shared logic in schema private.

Raise business errors with errcode 'PT<http status>' and a user-facing message.

Never build SQL with string concatenation of user input.

---

# API

Apps talk to the backend only through @drawly/api-client.

The contract is the RPC signatures plus the api-client DTOs.

Never break existing contracts: add new functions or optional parameters, never change one in place.

Always document functions (docs/04-api).

---

# Validation

Backend

Database functions and CHECK constraints

Frontend

Zod

Never trust frontend validation.

---

# Database

PostgreSQL

UUID Primary Keys.

Soft Delete.

Audit fields.

Never duplicate data.

Never write raw SQL unless necessary.

---

# Error Handling

Database functions raise SQLSTATE 'PT<http status>' with a user-facing message.

@drawly/api-client maps every backend error to ApiError(message, status).

Unknown database errors map to a generic message: internal details never reach the UI.

---

# Testing

Every service must have tests.

Every database function must have pgTAP tests.

Every bug fix requires a regression test.

---

# Documentation

Whenever architecture changes

Update documentation.

Never let documentation become outdated.

---

# Security

Validate every input.

Sanitize data.

Never expose internal errors.

Use environment variables.

Never hardcode secrets.

---

# Git

Follow Conventional Commits.

Examples

feat(api):

feat(web):

fix(api):

docs:

refactor:

test:

---

# Performance

Avoid unnecessary renders.

Avoid duplicated queries.

Prefer pagination.

Lazy load when possible.

Optimize database indexes.

---

# Accessibility

WCAG AA.

Keyboard navigation.

Visible focus.

Semantic HTML.

---

# UI

Professional.

Minimal.

Modern.

Consistent.

Never invent colors.

Always follow the Design System.

---

# Before Writing Code

Always ask yourself

Is this reusable?

Is this scalable?

Is this documented?

Is this tested?

Can this be simpler?

---

# Forbidden

Never use any.

Never duplicate code.

Never ignore TypeScript errors.

Never disable ESLint.

Never skip validation.

Never mix business logic with UI.

Never write to tables directly from the frontend: always a database function.

Never create huge components.

Never create huge services.

Never create circular dependencies.

---

# Development Process

When implementing a feature

1. Read documentation.
2. Understand the domain.
3. Design the solution.
4. Write code.
5. Add tests.
6. Update documentation.
7. Verify lint.
8. Verify types.
9. Verify build.

Never skip steps.

---

# Goal

Every line of code should be production-ready.

Prioritize quality over speed.

Think as a Senior Software Architect.