# @drawly/api-client

Framework-agnostic, fully typed client for the Drawly backend (Supabase). It
has no React/Next.js dependency and is safe to reuse from a future React Native
app: each app injects its own Supabase client.

## Usage

```ts
import { createDrawlyApiClient } from '@drawly/api-client';
import { createBrowserClient } from '@supabase/ssr';

const supabase = createBrowserClient(url, anonKey);
const api = createDrawlyApiClient({
  supabase,
  onUnauthorized: () => {
    /* optional: e.g. redirect to login on 401 */
  },
});

const { status } = await api.health.check();
const { data: raffles, pagination } = await api.raffles.list({ page: 1 });
```

Apps must go through this package, never call Supabase directly: it is the one
place that knows table/function names and turns backend errors into
`ApiError(message, status)` / `ApiNetworkError`.

## Layout

- `client/` — the transport (`Transport`: `rpc`, `rpcPage`, error mapping,
  pagination meta), error types and `fetchAllPages`.
- `endpoints/` — one factory per domain (`createRafflesEndpoints`, …). Reads
  are RLS-scoped table queries; every write calls a database function (RPC)
  from `supabase/migrations`. No business rules live here.
- `dto/` — wire-format types (`snake_case`, as the database returns them).
- `types/database.ts` — generated from the local database; regenerate after
  any migration change:

  ```bash
  pnpm --filter @drawly/api-client gen:types
  ```

## Errors

Database functions raise SQLSTATE `PT<status>` (e.g. `PT409`) with a
user-facing message; the client maps it to `ApiError(message, status)`. Other
Postgres/PostgREST codes map to a status with a generic message, so internal
details never reach the UI. A 401 also calls `onUnauthorized`.
