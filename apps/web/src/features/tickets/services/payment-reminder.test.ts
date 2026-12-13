import { describe, expect, it } from 'vitest';

import { buildPaymentReminder } from './payment-reminder';

describe('buildPaymentReminder', () => {
  const message = buildPaymentReminder({
    participantName: '  Ana María Pérez ',
    ticketLabel: '07',
    raffleTitle: 'Rifa Moto',
    ticketPrice: 20000,
    drawDate: '2027-01-15T22:00:00Z',
    publicUrl: 'https://drawly.app/r/rifa-moto',
  });

  it('greets the buyer by first name', () => {
    expect(message.startsWith('Hola Ana, ')).toBe(true);
  });

  it('names the ticket, the amount due and the raffle link', () => {
    expect(message).toContain('boleta #07');
    expect(message).toMatch(/pago de \$\s?20\.000/);
    expect(message).toContain('https://drawly.app/r/rifa-moto');
  });
});
