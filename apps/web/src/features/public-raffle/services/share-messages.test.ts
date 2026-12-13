import type { PublicRaffleView } from '@drawly/api-client';
import { describe, expect, it } from 'vitest';

import { buildRaffleShareMessage, buildTicketShareMessage } from './share-messages';

const RAFFLE: PublicRaffleView = {
  public_slug: 'rifa-moto',
  title: 'Rifa Moto',
  description: '',
  prize: 'Moto 0 km',
  cover_image: null,
  ticket_price: 20000,
  draw_date: '2027-01-15T22:00:00Z',
  total_tickets: 100,
  starting_number: 0,
  available_count: 100,
  reserved_count: 0,
  paid_count: 0,
  winner_ticket_number: null,
  winner_participant_name: null,
  lottery_name: null,
  lottery_digits: null,
  lottery_result: null,
  lottery_result_url: null,
  closed_at: null,
};

describe('buildRaffleShareMessage', () => {
  it('includes the prize, price and the link with the referral', () => {
    const message = buildRaffleShareMessage(RAFFLE, 'https://drawly.app/r/rifa-moto?ref=abc');
    expect(message).toContain('"Rifa Moto"');
    expect(message).toContain('Premio: Moto 0 km');
    expect(message).toMatch(/Boleta: \$\s?20\.000/);
    expect(message).toContain('https://drawly.app/r/rifa-moto?ref=abc');
    expect(message).not.toContain('Lotería');
  });

  it('names the lottery when the raffle plays with one', () => {
    const message = buildRaffleShareMessage(
      { ...RAFFLE, lottery_name: 'Lotería de Medellín', lottery_digits: 2 },
      'https://drawly.app/r/rifa-moto',
    );
    expect(message).toContain('con la Lotería de Medellín');
  });
});

describe('buildTicketShareMessage', () => {
  it('describes the reserved ticket', () => {
    const message = buildTicketShareMessage({
      raffleTitle: 'Rifa Moto',
      ticketLabel: '07',
      participantName: 'Ana Pérez',
      url: 'https://drawly.app/r/rifa-moto',
    });
    expect(message).toContain('Boleta #07 de la rifa "Rifa Moto"');
    expect(message).toContain('A nombre de: Ana Pérez');
    expect(message).toContain('pendiente de pago');
  });
});
