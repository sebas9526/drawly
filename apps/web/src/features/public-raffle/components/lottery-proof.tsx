import type { PublicRaffleView } from '@drawly/api-client';
import { formatTicketNumber } from '@drawly/utils';
import { ExternalLink, Landmark } from 'lucide-react';

interface LotteryProofProps {
  raffle: PublicRaffleView;
  maxNumber: number;
}

/** Public proof of a lottery draw: the official result and how it maps to
 * the winning ticket. Renders nothing for manual draws. */
export function LotteryProof({ raffle, maxNumber }: LotteryProofProps): React.JSX.Element | null {
  if (!raffle.lottery_name || !raffle.lottery_result || raffle.lottery_digits === null) {
    return null;
  }
  const head = raffle.lottery_result.slice(0, -raffle.lottery_digits);
  const tail = raffle.lottery_result.slice(-raffle.lottery_digits);

  return (
    <div className="border-border bg-muted/40 flex w-full max-w-sm flex-col gap-2 rounded-lg border p-4 text-sm">
      <p className="text-text-secondary flex items-center justify-center gap-1.5">
        <Landmark size={14} aria-hidden="true" /> Premio mayor de la {raffle.lottery_name}
      </p>
      <p
        className="font-mono text-2xl tracking-widest"
        aria-label={`Resultado ${raffle.lottery_result}`}
      >
        <span className="text-text-muted">{head}</span>
        <span className="text-primary font-semibold">{tail}</span>
      </p>
      <p className="text-text-secondary">
        Últimas {raffle.lottery_digits} cifras → boleta{' '}
        <span className="text-text-primary font-mono font-medium">
          #{formatTicketNumber(Number(tail), maxNumber)}
        </span>
      </p>
      {raffle.lottery_result_url && (
        <a
          href={raffle.lottery_result_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary focus-visible:ring-primary inline-flex items-center justify-center gap-1 rounded font-medium hover:underline focus-visible:outline-none focus-visible:ring-2"
        >
          Ver resultado oficial <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
