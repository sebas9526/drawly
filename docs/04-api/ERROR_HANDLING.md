# Error Handling

## Contract

Business errors are raised inside database functions with `private.fail(status, message)`, i.e. SQLSTATE `PT<http status>` and an English user-facing message. PostgREST answers with that HTTP status, and `@drawly/api-client` converts it to:

```ts
new ApiError(message, status)
```

| Status | Meaning | Example |
| --- | --- | --- |
| 400 | Bad request | `Ticket quantity must be between 1 and 100000.` |
| 401 | No or expired session | `Authentication required.` |
| 403 | Missing privilege (RLS / grant) | generic |
| 404 | Not found or not owned | `Raffle not found.` |
| 409 | Business rule conflict | `Raffle can only be modified while in draft.` |
| 422 | Invalid input | `Invalid email address.` |
| 429 | Rate limited | `Too many requests. Please try again later.` |
| 500 | Anything unexpected | `Unexpected server error.` |

## Other database errors

Errors not raised by Drawly's functions (constraint violations, malformed UUIDs, PostgREST errors) are mapped by code in `packages/api-client/src/client/errors.ts` to a status with a **generic** message (e.g. `23505` → 409 `The request conflicts with the current state.`). Internal details (constraint names, SQL) never reach the UI.

## Network errors

A request that never reaches Supabase throws `ApiNetworkError` instead of `ApiError`.

## Usage in the UI

Use `isApiError(error)` / `getApiErrorMessage(error, fallback)` and branch on `error.status`. A 401 also triggers the client's `onUnauthorized` callback.
