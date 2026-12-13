'use client';

import { Button } from '@drawly/ui/Button';
import { formatCurrency, formatTicketNumber } from '@drawly/utils';
import { X } from 'lucide-react';

interface SelectionBarProps {
  ticketNumber: number;
  maxNumber: number;
  price: number;
  onReserve: () => void;
  onClear: () => void;
}

/** Bar pinned to the bottom of the screen while a number is picked, so on a
 * phone the next step is always one thumb away from the grid. */
export function SelectionBar({
  ticketNumber,
  maxNumber,
  price,
  onReserve,
  onClear,
}: SelectionBarProps): React.JSX.Element {
  return (
    <div
      role="region"
      aria-label="Boleta seleccionada"
      className="border-border bg-surface/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur"
    >
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-6 py-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-text-primary font-mono text-lg font-semibold">
            Boleta #{formatTicketNumber(ticketNumber, maxNumber)}
          </span>
          <span className="text-text-secondary text-sm">{formatCurrency(price)}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear} aria-label="Quitar selección">
          <X size={16} aria-hidden="true" />
        </Button>
        <Button onClick={onReserve}>Reservar</Button>
      </div>
    </div>
  );
}
