import { describe, expect, it } from 'vitest';

import { ticketRowActions } from './ticket-row-actions';

describe('ticketRowActions', () => {
  it('offers reserving an available ticket', () => {
    expect(ticketRowActions('available', true, false)).toEqual({
      primary: 'reserve',
      primaryDisabled: false,
      menu: [],
    });
  });

  it('offers paying a reserved ticket, with reminder and cancel in the menu', () => {
    expect(ticketRowActions('reserved', true, true)).toEqual({
      primary: 'pay',
      primaryDisabled: false,
      menu: ['remind', 'cancel'],
    });
  });

  it('only offers the reminder when the buyer has a phone', () => {
    expect(ticketRowActions('reserved', true, false).menu).toEqual(['cancel']);
  });

  it('disables the main action while the raffle is not published, but keeps cancel', () => {
    const actions = ticketRowActions('reserved', false, true);
    expect(actions.primaryDisabled).toBe(true);
    expect(actions.menu).toContain('cancel');
  });

  it('offers nothing for paid, winner or cancelled tickets', () => {
    for (const status of ['paid', 'winner', 'cancelled'] as const) {
      expect(ticketRowActions(status, true, true).primary).toBeNull();
      expect(ticketRowActions(status, true, true).menu).toEqual([]);
    }
  });
});
