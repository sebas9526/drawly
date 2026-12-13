import type { TicketStatus } from '@drawly/api-client';

export type TicketPrimaryAction = 'reserve' | 'pay';
export type TicketMenuAction = 'remind' | 'cancel';

export interface TicketRowActions {
  /** The one button shown in the row, or null when nothing applies. */
  primary: TicketPrimaryAction | null;
  /** Disabled while the raffle is not published (backend would reject it). */
  primaryDisabled: boolean;
  /** Secondary actions, shown in the row's "⋯" menu. */
  menu: TicketMenuAction[];
}

/** Which actions a ticket row offers: only the next step is a visible button. */
export function ticketRowActions(
  status: TicketStatus,
  raffleIsOpen: boolean,
  buyerHasPhone: boolean,
): TicketRowActions {
  switch (status) {
    case 'available':
      return { primary: 'reserve', primaryDisabled: !raffleIsOpen, menu: [] };
    case 'reserved':
      return {
        primary: 'pay',
        primaryDisabled: !raffleIsOpen,
        // Cancelling stays possible even while the raffle is not published.
        menu: buyerHasPhone ? ['remind', 'cancel'] : ['cancel'],
      };
    default:
      return { primary: null, primaryDisabled: true, menu: [] };
  }
}
