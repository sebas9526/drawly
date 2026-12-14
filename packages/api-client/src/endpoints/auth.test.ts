import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { Transport } from '../client/transport';
import type { Database } from '../types/database';
import { createAuthEndpoints } from './auth';

function authWith(fetchImpl: typeof fetch): ReturnType<typeof createAuthEndpoints> {
  const supabase = createClient<Database>('http://localhost:54321', 'anon-key', {
    global: { fetch: fetchImpl },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return createAuthEndpoints(new Transport({ supabase }));
}

/** Answers sign-up with an existing-email response, so register stops right
 * after the request we want to inspect. */
function existingEmailResponse(): Response {
  return new Response(
    JSON.stringify({
      id: 'u1',
      aud: 'authenticated',
      role: '',
      email: 'ana@example.com',
      identities: [],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function signUpMetadata(fetchMock: ReturnType<typeof vi.fn>): Record<string, unknown> {
  const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
  const body = JSON.parse(String(init?.body)) as { data: Record<string, unknown> };
  return body.data;
}

describe('auth endpoints — register', () => {
  it('records the accepted terms version and time with the account', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(existingEmailResponse()));
    const auth = authWith(fetchMock);

    await expect(
      auth.register({
        full_name: ' Ana ',
        email: 'Ana@Example.com',
        password: '12345678',
        terms_version: '2026-12-13',
      }),
    ).rejects.toMatchObject({ status: 409 });

    const metadata = signUpMetadata(fetchMock);
    expect(metadata).toMatchObject({ full_name: 'Ana', terms_version: '2026-12-13' });
    expect(Number.isNaN(Date.parse(String(metadata.terms_accepted_at)))).toBe(false);
  });

  it('sends only the name when no terms version is given', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(existingEmailResponse()));
    const auth = authWith(fetchMock);

    await expect(
      auth.register({ full_name: 'Ana', email: 'ana@example.com', password: '12345678' }),
    ).rejects.toMatchObject({ status: 409 });

    expect(signUpMetadata(fetchMock)).toEqual({ full_name: 'Ana' });
  });
});
