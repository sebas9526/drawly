# Drawly Tasks

## Foundation

- [x] Repository
- [x] Monorepo
- [x] Turborepo
- [x] Documentation

## Infrastructure

- [x] Docker (local Supabase stack)
- [x] Supabase (Postgres, Auth, RLS, pg_cron) — replaced FastAPI/Render/Neon (ADR-005)
- [x] Next.js
- [x] Supabase CLI migrations

## Backend

- [x] Health Check
- [x] Base Configuration
- [ ] Organization Module
- [x] Raffles Module
- [x] Participants Module
- [x] Tickets Module
- [x] Collaborators Module
- [x] Analytics & Reports

## Frontend

- [x] Layout
- [x] Authentication
- [x] Dashboard
- [x] Raffles
- [x] Participants
- [x] Tickets

## Testing

- [x] Backend Tests (pgTAP)
- [x] Frontend Tests (Vitest)
- [ ] Integration Tests
- [ ] E2E Tests

## Deployment

- [x] Docker Compose
- [x] CI/CD (lint/typecheck/test/build + Supabase migrations/pgTAP)
- [ ] Cutover: migrate Neon data, switch Vercel env, retire Render
- [ ] Production