import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { Transport } from '../client/transport';
import type { Database } from '../types/database';
import { createRafflesEndpoints } from './raffles';

function rafflesWith(fetchImpl: typeof fetch): ReturnType<typeof createRafflesEndpoints> {
  const supabase = createClient<Database>('http://localhost:54321', 'anon-key', {
    global: { fetch: fetchImpl },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return createRafflesEndpoints(new Transport({ supabase }));
}

function okResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Body the client sent to the database function on the n-th call. */
function sentBody(fetchMock: ReturnType<typeof vi.fn>, call = 0): unknown {
  const init = fetchMock.mock.calls[call]?.[1] as RequestInit | undefined;
  return JSON.parse(String(init?.body));
}

describe('raffles endpoints — lottery', () => {
  it('sends the lottery result and its link to register_lottery_result', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(okResponse({ valid: true, ticket_number: 83, lottery_result: '4583' }));
    const raffles = rafflesWith(fetchMock);

    const result = await raffles.registerLotteryResult('raffle-1', {
      result: '4583',
      source_url: 'https://loteria.example/resultados',
    });

    expect(result.ticket_number).toBe(83);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/rest/v1/rpc/register_lottery_result');
    expect(sentBody(fetchMock)).toEqual({
      p_raffle_id: 'raffle-1',
      p_result: '4583',
      p_source_url: 'https://loteria.example/resultados',
    });
  });

  it('omits the link when none is given', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse({ valid: false, ticket_number: 12 }));
    await rafflesWith(fetchMock).registerLotteryResult('raffle-1', { result: '0712' });
    expect(sentBody(fetchMock)).toEqual({ p_raffle_id: 'raffle-1', p_result: '0712' });
  });

  it('passes the lottery name on create and an empty string to remove it on update', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(okResponse({ id: 'raffle-1' })));
    const raffles = rafflesWith(fetchMock);

    await raffles.create({
      title: 'Rifa',
      description: '',
      prize: 'Moto',
      ticket_price: 20000,
      total_tickets: 100,
      starting_number: 0,
      draw_date: '2027-01-15T22:00:00Z',
      lottery_name: 'Lotería de Medellín',
    });
    await raffles.update('raffle-1', { lottery_name: '' });

    expect(sentBody(fetchMock, 0)).toMatchObject({ p_lottery_name: 'Lotería de Medellín' });
    expect(sentBody(fetchMock, 1)).toEqual({ p_raffle_id: 'raffle-1', p_lottery_name: '' });
  });
});

describe('raffles endpoints — prize photo', () => {
  it('rejects files that are not JPG, PNG or WebP before uploading', async () => {
    const fetchMock = vi.fn();
    const upload = rafflesWith(fetchMock).uploadCover(
      'raffle-1',
      new Blob(['x'], { type: 'image/gif' }),
    );
    await expect(upload).rejects.toMatchObject({ status: 422 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a signed-in organizer', async () => {
    const fetchMock = vi.fn();
    const upload = rafflesWith(fetchMock).uploadCover(
      'raffle-1',
      new Blob(['x'], { type: 'image/webp' }),
    );
    await expect(upload).rejects.toMatchObject({ status: 401 });
  });
});
