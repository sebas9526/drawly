import type { PublicRaffleView } from '@drawly/api-client';
import { formatCurrency } from '@drawly/utils';

const drawDateFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });

export function formatPublicDrawDate(iso: string): string {
  return drawDateFormatter.format(new Date(iso));
}

/** Invitation to a raffle, sent from the public page. `url` keeps the
 * collaborator's ?ref= so the sale is credited to whoever shared it. */
export function buildRaffleShareMessage(raffle: PublicRaffleView, url: string): string {
  const lottery = raffle.lottery_name ? ` con la ${raffle.lottery_name}` : '';
  return [
    `¡Participa en la rifa "${raffle.title}"!`,
    `Premio: ${raffle.prize}`,
    `Boleta: ${formatCurrency(raffle.ticket_price)}`,
    `Sorteo: ${formatPublicDrawDate(raffle.draw_date)}${lottery}`,
    '',
    `Escoge tu número aquí: ${url}`,
  ].join('\n');
}

/** Text that goes with the digital ticket image. */
export function buildTicketShareMessage(input: {
  raffleTitle: string;
  ticketLabel: string;
  participantName: string;
  url: string;
}): string {
  return [
    `Boleta #${input.ticketLabel} de la rifa "${input.raffleTitle}"`,
    `A nombre de: ${input.participantName}`,
    'Estado: reservada, pendiente de pago.',
    '',
    `Ver la rifa: ${input.url}`,
  ].join('\n');
}
