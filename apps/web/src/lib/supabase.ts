import type { Database, DrawlySupabaseClient } from '@drawly/api-client';
import { createBrowserClient } from '@supabase/ssr';

/**
 * Supabase project the web app talks to. Both values are public by design:
 * the anon (publishable) key only grants what RLS and the function grants
 * allow. Next.js inlines them into the client bundle at build time, so they
 * must be read with literal `process.env.NEXT_PUBLIC_*` expressions.
 */
function requireEnv(name: string, value: string | undefined): string {
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set. See apps/web/.env.example.`);
  }
  return value;
}

/** Browser Supabase client; the session lives in cookies managed by @supabase/ssr. */
export const supabase: DrawlySupabaseClient = createBrowserClient<Database>(
  requireEnv('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL),
  requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
);
