import { afterEach, describe, expect, it, vi } from 'vitest';

import { api } from './api';

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('wires the shared client with all endpoint groups', () => {
    expect(api.auth).toBeDefined();
    expect(api.health).toBeDefined();
    expect(api.raffles).toBeDefined();
    expect(api.participants).toBeDefined();
    expect(api.tickets).toBeDefined();
    expect(api.collaborators).toBeDefined();
    expect(api.dashboard).toBeDefined();
    expect(api.analytics).toBeDefined();
    expect(api.public).toBeDefined();
  });

  it('resolves health.check() through the configured Supabase project', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.health.check()).resolves.toEqual({ status: 'ok' });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('http://127.0.0.1:54321/rest/v1/rpc/health');
  });
});
