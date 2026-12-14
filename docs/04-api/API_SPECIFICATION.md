# API Specification

# Drawly Database API (Supabase)

The backend is a Supabase project. Clients talk to it through `@drawly/api-client` (`packages/api-client`), which wraps supabase-js. There are no custom REST routes: the contract is

1. **RPC functions** — PostgreSQL functions in `supabase/migrations/*.sql`, called as `supabase.rpc(name, args)` (`POST /rest/v1/rpc/<name>`).
2. **RLS-scoped table reads** — `select` on `raffles` and `tickets`, returning only the caller's rows.
3. **Supabase Auth** — sign-up, sign-in, sign-out.

Conventions

- Arguments are prefixed `p_`; optional ones have SQL defaults and are omitted by the client when unset.
- Functions return `jsonb` DTOs directly (no envelope). Paginated functions return `{ "items": [...], "total": n }`; the client turns that into `{ data, pagination }`.
- Errors: SQLSTATE `PT<status>` → HTTP status → `ApiError(message, status)` (see `ERROR_HANDLING.md`).
- **Caller**: `authenticated` = signed-in organizer (only their own data; another organizer's id returns 404). `anon` = anyone with the public key.
- Mutations are `SECURITY DEFINER`, check ownership and lock the affected rows (`FOR UPDATE`).

---

# Auth

| Client method | Backend | Caller |
|---|---|---|
| `auth.register({ full_name, email, password, terms_version? })` | `supabase.auth.signUp` (`full_name` in user metadata → `profiles` trigger; `terms_version` and `terms_accepted_at` in user metadata as proof of consent), then `get_me` | public |
| `auth.login({ email, password })` | `supabase.auth.signInWithPassword`, then `get_me` | public |
| `auth.logout()` | `supabase.auth.signOut` | session |
| `auth.me()` | `get_me()` | authenticated |
| `auth.requestPasswordReset(email, redirectTo)` | `supabase.auth.resetPasswordForEmail` | public |
| `auth.startPasswordRecovery(params)` | `exchangeCodeForSession` / `setSession` | recovery link |
| `auth.updatePassword(password)` | `supabase.auth.updateUser`, then `get_me` | session |

`get_me() → { id, full_name, email, avatar_url, email_verified_at, created_at }`. See `AUTHENTICATION.md`.

---

# Health

| Function | Args | Caller | Returns |
|---|---|---|---|
| `health` | — | anon, authenticated | `{ status: "ok" }` |

---

# Raffles

| Function | Args | Caller | Returns |
|---|---|---|---|
| table `raffles` | page, page_size (≤ 100), newest first | authenticated (RLS) | `RaffleDto[]` + count |
| `create_raffle` | `p_title, p_total_tickets, p_draw_date`, `p_description?, p_prize?, p_ticket_price?, p_starting_number? (0\|1), p_publish_at?, p_lottery_name?` | authenticated | `RaffleDto` (status `draft`, unique `public_slug` generated from the title). A lottery requires `starting_number = 0` and 10^n tickets (422) |
| `update_raffle` | `p_raffle_id`, `p_title?, p_description?, p_prize?, p_ticket_price?, p_total_tickets?, p_draw_date?, p_publish_at?, p_lottery_name?` | authenticated | `RaffleDto`; draft only (409). `p_lottery_name`: omitted keeps it, `''` removes it |
| `delete_raffle` | `p_raffle_id` | authenticated | `{ deleted: true }`; hard delete; 409 if any ticket has a participant |
| `generate_tickets` | `p_raffle_id` | authenticated | `{ raffle_id, generated }`; draft only, once (409) |
| `publish_raffle` | `p_raffle_id` | authenticated | `RaffleDto`; requires draft, generated tickets and `publish_at` not in the future (409) |
| `register_winner` | `p_raffle_id, p_ticket_number` | authenticated | `{ valid, ticket_number, participant_id, winner_at }`; raffle must be published. A **paid** number marks the ticket `winner` and closes the raffle (`valid: true`); any other existing number only records the attempt (`valid: false`) |
| `set_raffle_cover` | `p_raffle_id, p_cover_image?` | authenticated | `RaffleDto`; any status. `p_cover_image` must be a public URL of the `raffle-covers` bucket inside the caller's folder (422); `null`/`''` removes the photo. The client (`raffles.uploadCover` / `removeCover`) uploads to Storage first, then calls this |
| `register_lottery_result` | `p_raffle_id, p_result, p_source_url?` | authenticated | `{ valid, ticket_number, participant_id, winner_at, lottery_result }`; raffle must be published and play with a lottery (409). `p_result` is digits only with at least N digits, `p_source_url` must be https (422). The winning ticket is the result's last N digits; same paid / unpaid rule as `register_winner` |

---

# Tickets

| Function | Args | Caller | Returns |
|---|---|---|---|
| table `tickets` | raffle_id?, status?, page, page_size (≤ 100), ordered by number; by id; by participant | authenticated (RLS) | `TicketDto[]` |
| `reserve_ticket` | `p_ticket_id`, `p_participant_id?, p_collaborator_id?` | authenticated | `TicketDto`; raffle must be published, ticket `available`; `expires_at` = raffle draw date |
| `cancel_ticket_reservation` | `p_ticket_id` | authenticated | `TicketDto` released to `available` (clears participant and collaborator); must be `reserved` |
| `unassign_ticket_participant` | `p_ticket_id` | authenticated | same as `cancel_ticket_reservation` |
| `mark_ticket_paid` | `p_ticket_id` | authenticated | `TicketDto` (`paid`, `sold_at`); must be `reserved` |
| `assign_ticket_participant` | `p_ticket_id, p_participant_id` | authenticated | `TicketDto`; reserves an available ticket or changes the participant of a reserved one |
| `set_ticket_collaborator` | `p_ticket_id`, `p_collaborator_id?` (null clears) | authenticated | `TicketDto`; ticket must be `reserved`, collaborator linked to the raffle |

`paid` and `winner` tickets cannot be modified (409). Participants and collaborators must belong to the caller (404).

---

# Participants

| Function | Args | Caller | Returns |
|---|---|---|---|
| `list_participants` | `p_page? (1), p_page_size? (20), p_search?` | authenticated | `{ items: ParticipantDto[], total }` |
| `get_participant` | `p_participant_id` | authenticated | `ParticipantDto` |
| `create_participant` | `p_full_name, p_phone`, `p_email?, p_document?, p_address?, p_city?, p_notes?` | authenticated | `ParticipantDto`; 409 if the phone is taken |
| `update_participant` | `p_participant_id`, all fields optional | authenticated | `ParticipantDto` |
| `delete_participant` | `p_participant_id` | authenticated | `{ deleted: true }`; soft delete; 409 if tickets are assigned |

A participant's tickets are read from the `tickets` table (`participant_id = …`).

---

# Collaborators

| Function | Args | Caller | Returns |
|---|---|---|---|
| `list_collaborators` | `p_page?, p_page_size?, p_search?, p_raffle_id?, p_is_active?, p_sort? ('created_at'), p_order? ('desc')` | authenticated | `{ items: CollaboratorDto[], total }` |
| `get_collaborator` | `p_collaborator_id` | authenticated | `CollaboratorDto` |
| `list_raffle_collaborators` | `p_raffle_id`, `p_active_only? (false)` | authenticated | `CollaboratorDto[]` |
| `raffle_collaborator_stats` | `p_raffle_id` | authenticated | `CollaboratorStatsDto[]` |
| `set_raffle_collaborators` | `p_raffle_id, p_collaborator_ids uuid[]` | authenticated | `CollaboratorDto[]` (replaces the raffle's links) |
| `create_collaborator` | `p_raffle_ids uuid[] (≥ 1), p_name`, `p_phone?, p_email?, p_color?, p_notes?, p_is_active? (true)` | authenticated | `CollaboratorDto` |
| `update_collaborator` | `p_collaborator_id`, `p_raffle_ids?`, other fields optional | authenticated | `CollaboratorDto` |
| `set_collaborator_active` | `p_collaborator_id, p_is_active` | authenticated | `CollaboratorDto` |
| `delete_collaborator` | `p_collaborator_id` | authenticated | `{ deleted: true }`; soft delete |

---

# Public Portal

The only functions `anon` may execute.

| Function | Args | Caller | Returns |
|---|---|---|---|
| `get_public_raffle` | `p_slug` | anon, authenticated | `{ public_slug, title, description, prize, cover_image, ticket_price, draw_date, total_tickets, starting_number, available_count, reserved_count, paid_count (includes the winning ticket), winner_ticket_number, winner_participant_name, lottery_name, lottery_digits, lottery_result, lottery_result_url, closed_at }`; published or closed raffles only. `lottery_result`, `lottery_result_url` and `closed_at` are set only once the raffle is closed |
| `list_public_tickets` | `p_slug`, `p_page? (1), p_page_size? (≤ 1000)` | anon, authenticated | `{ items: [{ number, status }], total }` |
| `list_public_collaborators` | `p_slug` | anon, authenticated | `[{ id, name, color }]` (active, linked to the raffle) |
| `get_referral_raffles` | `p_collaborator_id` | anon, authenticated | `[{ public_slug, title, prize, cover_image }]` (published raffles of an active collaborator; 404 otherwise) |
| `public_reserve` | `p_slug, p_ticket_number, p_full_name, p_phone, p_collaborator_id`, `p_email?, p_document?` | anon, authenticated | `{ ticket_number, raffle_title, status }` |

`public_reserve` is rate-limited to 10 calls per 60 s per client IP (429). It finds the organizer's participant by phone (never overwriting it) or creates one, and reserves the ticket in the same transaction. The collaborator must be active and linked to the raffle.

---

# Dashboard

| Function | Args | Caller | Returns |
|---|---|---|---|
| `dashboard_overview` | — | authenticated | `DashboardOverview` (totals, `recent_reservations`, `recent_raffles`) |

---

# Analytics

Filters: `p_start_date?, p_end_date?` (`date`), `p_raffle_id?, p_collaborator_id?`.

| Function | Extra args | Caller | Returns |
|---|---|---|---|
| `analytics_dashboard` | `p_status? (ticket_status)` | authenticated | `ExecutiveDashboard` |
| `analytics_raffles` | `p_page?, p_page_size?, p_raffle_status?` | authenticated | `{ items: RaffleReportRow[], total }` |
| `analytics_raffle_detail` | `p_raffle_id` (only arg) | authenticated | `RaffleReportDetail` |
| `analytics_collaborators` | `p_page?, p_page_size?` | authenticated | `{ items: CollaboratorReportRow[], total }` |
| `analytics_participants` | `p_page?, p_page_size?` | authenticated | `{ items: ParticipantReportRow[], total }` |
| `analytics_sales` | — | authenticated | `GlobalReports` |

Revenue figures, paid counts, rankings and sales by day count `paid` and `winner` tickets (the winner was always paid). `status_distribution` keeps `paid` and `winner` apart; the `p_status => 'paid'` filter includes the winner. DTO shapes live in `packages/api-client/src/dto/analytics.ts`.

## Exports

Excel and PDF reports are generated in the browser (`apps/web/src/features/analytics/services/report-*.ts`, using `exceljs` and `jspdf` + `jspdf-autotable`, loaded on demand) from the same rows the on-screen report shows. There is no export endpoint.

---

# Internal (not callable by clients)

Schema `private` (helpers) and the pg_cron jobs `expire_reservations`, `publish_scheduled_raffles`, `purge_rate_limits`, plus the unscheduled `cleanup_closed_raffles`. See `docs/02-architecture/ARCHITECTURE.md`.

---

# Future

payments, notifications, organizations, roles/permissions, webhooks, settings.
