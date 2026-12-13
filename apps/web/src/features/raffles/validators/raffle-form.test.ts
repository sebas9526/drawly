import { describe, expect, it } from 'vitest';

import { createRaffleFormSchema, type CreateRaffleFormValues } from './raffle-form';

const VALID: CreateRaffleFormValues = {
  title: 'Rifa de diciembre',
  prize: 'Moto 0 km',
  description: '',
  ticket_price: '10000',
  total_tickets: '100',
  starting_number: '0',
  draw_date: '2026-12-31T20:00',
  publish_at: '',
  collaborator_ids: [],
};

function errorPaths(values: CreateRaffleFormValues): string[] {
  const result = createRaffleFormSchema.safeParse(values);
  if (result.success) return [];
  return [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
}

describe('createRaffleFormSchema', () => {
  it('coerces the numeric string inputs into the API payload shape', () => {
    const result = createRaffleFormSchema.parse(VALID);

    expect(result.ticket_price).toBe(10000);
    expect(result.total_tickets).toBe(100);
    expect(result.starting_number).toBe(0);
  });

  it('omits publish_at when left blank or whitespace', () => {
    expect(createRaffleFormSchema.parse(VALID).publish_at).toBeUndefined();
    expect(
      createRaffleFormSchema.parse({ ...VALID, publish_at: '   ' }).publish_at,
    ).toBeUndefined();
  });

  it('keeps publish_at when provided', () => {
    const result = createRaffleFormSchema.parse({ ...VALID, publish_at: '2026-12-20T08:00' });

    expect(result.publish_at).toBe('2026-12-20T08:00');
  });

  it('allows a free raffle', () => {
    expect(errorPaths({ ...VALID, ticket_price: '0' })).toEqual([]);
  });

  it('rejects a negative price', () => {
    expect(errorPaths({ ...VALID, ticket_price: '-1' })).toEqual(['ticket_price']);
  });

  it.each(['0', '100001', '10.5'])('rejects %s as the ticket count', (total) => {
    expect(errorPaths({ ...VALID, total_tickets: total })).toEqual(['total_tickets']);
  });

  it('accepts the 1 to 100000 ticket range bounds', () => {
    expect(errorPaths({ ...VALID, total_tickets: '1' })).toEqual([]);
    expect(errorPaths({ ...VALID, total_tickets: '100000' })).toEqual([]);
  });

  it.each(['0', '1'])('accepts %s as the starting number', (start) => {
    expect(errorPaths({ ...VALID, starting_number: start })).toEqual([]);
  });

  it('rejects any other starting number', () => {
    expect(errorPaths({ ...VALID, starting_number: '2' })).toEqual(['starting_number']);
  });

  it('requires title, prize and draw date', () => {
    expect(errorPaths({ ...VALID, title: '', prize: '', draw_date: '' }).sort()).toEqual([
      'draw_date',
      'prize',
      'title',
    ]);
  });
});
