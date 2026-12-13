import { formatCurrency } from '@drawly/utils';

export interface PaymentReminderInput {
  participantName: string;
  ticketLabel: string;
  raffleTitle: string;
  ticketPrice: number;
  drawDate: string;
  publicUrl: string;
}

const drawDateFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });

/** WhatsApp reminder for a reserved, unpaid ticket. */
export function buildPaymentReminder(input: PaymentReminderInput): string {
  const firstName = input.participantName.trim().split(/\s+/)[0] ?? '';
  return [
    `Hola ${firstName}, te escribo por la rifa "${input.raffleTitle}".`,
    `Tienes reservada la boleta #${input.ticketLabel} y está pendiente el pago de ${formatCurrency(input.ticketPrice)}.`,
    `Recuerda que solo las boletas pagadas juegan el ${drawDateFormatter.format(new Date(input.drawDate))}.`,
    '',
    `Ver la rifa: ${input.publicUrl}`,
  ].join('\n');
}
