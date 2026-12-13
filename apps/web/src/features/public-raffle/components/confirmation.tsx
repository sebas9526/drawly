'use client';

import type { PublicRaffleView, PublicReserveResult } from '@drawly/api-client';
import { Button } from '@drawly/ui/Button';
import { Card } from '@drawly/ui/Card';
import { formatTicketNumber } from '@drawly/utils';
import { CheckCircle2 } from 'lucide-react';
import { useMemo } from 'react';

import { ROUTES } from '@drawly/constants';

import { formatPublicDrawDate } from '../services/share-messages';
import type { DigitalTicketData } from '../services/ticket-image';
import { DigitalTicket } from './digital-ticket';

interface ConfirmationProps {
  result: PublicReserveResult;
  raffle: PublicRaffleView;
  participantName: string;
  maxNumber: number;
  onReserveAnother: () => void;
}

export function Confirmation({
  result,
  raffle,
  participantName,
  maxNumber,
  onReserveAnother,
}: ConfirmationProps): React.JSX.Element {
  const ticketLabel = formatTicketNumber(result.ticket_number, maxNumber);
  // Stable identity: the image is drawn once per reservation.
  const ticket = useMemo<DigitalTicketData>(
    () => ({
      ticketLabel,
      raffleTitle: result.raffle_title,
      prize: raffle.prize,
      participantName,
      drawDate: formatPublicDrawDate(raffle.draw_date),
      lotteryName: raffle.lottery_name,
      code: raffle.public_slug,
    }),
    [ticketLabel, result.raffle_title, raffle, participantName],
  );
  const raffleUrl =
    typeof window === 'undefined'
      ? ROUTES.PUBLIC_RAFFLE(raffle.public_slug)
      : `${window.location.origin}${ROUTES.PUBLIC_RAFFLE(raffle.public_slug)}`;

  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      <div className="bg-success/10 text-success flex h-14 w-14 items-center justify-center rounded-full">
        <CheckCircle2 size={30} />
      </div>
      <h2 className="text-text-primary text-xl font-semibold">¡Reserva confirmada!</h2>
      <p className="text-text-secondary text-sm">
        Reservaste la boleta <span className="text-text-primary font-semibold">#{ticketLabel}</span>{' '}
        de la rifa <span className="text-text-primary font-semibold">{result.raffle_title}</span>.
      </p>
      <p className="text-text-secondary text-sm">
        El organizador se pondrá en contacto contigo para completar el pago. Guarda tu boleta
        digital o compártela por WhatsApp.
      </p>
      <DigitalTicket ticket={ticket} raffleUrl={raffleUrl} />
      <Button variant="ghost" onClick={onReserveAnother}>
        Reservar otra boleta
      </Button>
    </Card>
  );
}
