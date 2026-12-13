# API Versioning

The former `/api/v1/` REST routes no longer exist. The API contract is

- the **RPC function signatures** in `supabase/migrations/*.sql`, and
- the **`@drawly/api-client`** endpoint signatures and DTOs used by the apps.

Rules

Never change an existing RPC's signature or return shape in place.

Add a new function, or a new optional parameter with a default, instead. Retire the old one only once no deployed client calls it.

Keep `@drawly/api-client` method signatures backwards compatible; regenerate `src/types/database.ts` (`pnpm --filter @drawly/api-client gen:types`) after every signature change.

Apply database migrations before deploying the web build that depends on them.
