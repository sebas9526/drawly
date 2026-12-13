# API Response Format

There is no response envelope on the wire. Database functions return their DTO as `jsonb`, and `@drawly/api-client` returns it typed (DTOs in `packages/api-client/src/dto`).

Success (e.g. `create_raffle`)

```json
{ "id": "…", "title": "…", "status": "draft", "public_slug": "…" }
```

Deletes return `{ "deleted": true }`; the client resolves `void`.

Pagination

Paginated functions return

```json
{ "items": [], "total": 320 }
```

and the client returns `PaginatedResult<T>`:

```json
{
  "data": [],
  "pagination": { "page": 1, "page_size": 20, "total": 320, "total_pages": 16 }
}
```

Table reads (`raffles`, `tickets`) produce the same `PaginatedResult` from PostgREST's exact count.

Error

The client throws `ApiError(message, status)`; see `ERROR_HANDLING.md`.
