import { describe, expect, it } from 'vitest';

import { PUBLIC_TICKET_STATUS } from './ticket-status';

describe('PUBLIC_TICKET_STATUS', () => {
  it('lets the public select only available tickets', () => {
    const selectable = Object.entries(PUBLIC_TICKET_STATUS)
      .filter(([, style]) => style.selectable)
      .map(([status]) => status);

    expect(selectable).toEqual(['available']);
  });

  it('shows cancelled tickets as plainly unavailable', () => {
    expect(PUBLIC_TICKET_STATUS.cancelled.label).toBe('No disponible');
  });
});
