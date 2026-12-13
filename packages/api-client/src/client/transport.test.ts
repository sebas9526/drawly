import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import type { Database } from '../types/database';
import { ApiError, ApiNetworkError } from './errors';
import { buildPaginationMeta, compact, Transport } from './transport';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function transportWith(fetchImpl: typeof fetch, onUnauthorized?: () => void): Transport {
  const supabase = createClient<Database>('http://localhost:54321', 'anon-key', {
    global: { fetch: fetchImpl },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return new Transport(onUnauthorized ? { supabase, onUnauthorized } : { supabase });
}

describe('compact', () => {
  it('drops undefined values and keeps null, false and 0', () => {
    expect(compact({ a: 1, b: undefined, c: null, d: false, e: 0 })).toEqual({
      a: 1,
      c: null,
      d: false,
      e: 0,
    });
  });
});

describe('buildPaginationMeta', () => {
  it('computes total_pages like the old API (0 when empty)', () => {
    expect(buildPaginationMeta(2, 20, 41)).toEqual({
      page: 2,
      page_size: 20,
      total: 41,
      total_pages: 3,
    });
    expect(buildPaginationMeta(1, 20, 0).total_pages).toBe(0);
  });
});

describe('Transport', () => {
  it('calls the RPC with the given arguments and returns its data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { status: 'ok' }));
    const transport = transportWith(fetchMock);

    await expect(transport.rpc('health')).resolves.toEqual({ status: 'ok' });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/rest/v1/rpc/health');
  });

  it('turns a {items,total} envelope into a PaginatedResult', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { items: [{ number: 1 }], total: 25 }));
    const transport = transportWith(fetchMock);

    const result = await transport.rpcPage('list_public_tickets', 1, 10, { p_slug: 'x' });

    expect(result.data).toEqual([{ number: 1 }]);
    expect(result.pagination).toEqual({ page: 1, page_size: 10, total: 25, total_pages: 3 });
  });

  it('raises an ApiError with the business status and message', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(409, {
        code: 'PT409',
        message: 'Raffle can only be modified while in draft.',
      }),
    );
    const transport = transportWith(fetchMock);

    const error: unknown = await transport
      .rpc('publish_raffle', { p_raffle_id: 'id' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      message: 'Raffle can only be modified while in draft.',
    });
  });

  it('notifies the app on 401', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(401, { code: 'PT401', message: 'Authentication required.' }));
    const transport = transportWith(fetchMock, onUnauthorized);

    await expect(transport.rpc('dashboard_overview')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('reports an unreachable backend as ApiNetworkError', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const transport = transportWith(fetchMock);

    await expect(transport.rpc('health')).rejects.toBeInstanceOf(ApiNetworkError);
  });
});
