'use client';

import type { ParticipantDto, TicketDto } from '@drawly/api-client';
import { ActionMenu } from '@drawly/ui/ActionMenu';
import { Button } from '@drawly/ui/Button';
import { DataTable, type Column, type DataTableSelection } from '@drawly/ui/DataTable';
import type { DropdownItem } from '@drawly/ui/Dropdown';
import { EmptyState } from '@drawly/ui/EmptyState';
import { Select } from '@drawly/ui/Select';
import { StatusBadge } from '@drawly/ui/StatusBadge';
import { formatTicketNumber } from '@drawly/utils';
import { MessageCircle, Ticket, XCircle } from 'lucide-react';

import { ticketRowActions } from '../services/ticket-row-actions';
import { TICKET_STATUS_PRESENTATION } from '../services/ticket-status';

interface TicketTableProps {
  tickets: TicketDto[];
  /** Largest generated ticket number (starting_number + total_tickets - 1) —
   * drives zero-padding width. */
  maxNumber: number;
  participants: ParticipantDto[];
  pendingTicketId: string | null;
  selection: DataTableSelection;
  emptyDescription?: string | undefined;
  emptyAction?: React.ReactNode;
  /** False while the raffle isn't published yet (still draft, including one
   * waiting on a scheduled publish_at) — the backend rejects reserve/pay/
   * assign-participant in that state, so those actions are disabled here
   * instead of inviting a click that only comes back as an error. Cancelling
   * a reservation / removing a participant stays allowed either way. */
  raffleIsOpen: boolean;
  onReserve: (ticketId: string) => void;
  onCancel: (ticketId: string) => void;
  onPay: (ticketId: string) => void;
  onAssignParticipant: (ticketId: string, participantId: string) => void;
  onRemoveParticipant: (ticketId: string) => void;
  /** WhatsApp payment reminder; offered for reserved tickets whose buyer has a phone. */
  onRemind: (ticket: TicketDto, participant: ParticipantDto) => void;
}

export function TicketTable({
  tickets,
  maxNumber,
  participants,
  pendingTicketId,
  selection,
  emptyDescription,
  emptyAction,
  raffleIsOpen,
  onReserve,
  onCancel,
  onPay,
  onAssignParticipant,
  onRemoveParticipant,
  onRemind,
}: TicketTableProps): React.JSX.Element {
  const participantById = new Map(participants.map((participant) => [participant.id, participant]));

  if (tickets.length === 0) {
    return (
      <EmptyState
        icon={<Ticket size={26} />}
        title="Sin boletas"
        description={
          emptyDescription ?? 'No hay boletas para este filtro. Genera boletas desde la rifa.'
        }
        action={emptyAction}
      />
    );
  }

  const columns: Column<TicketDto>[] = [
    {
      key: 'number',
      header: 'Número',
      render: (ticket) => (
        <span className="text-text-primary font-mono">
          {formatTicketNumber(ticket.number, maxNumber)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (ticket) => {
        const presentation = TICKET_STATUS_PRESENTATION[ticket.status];
        return <StatusBadge label={presentation.label} tone={presentation.tone} />;
      },
    },
    {
      key: 'participant',
      header: 'Participante',
      render: (ticket) => {
        const isPending = pendingTicketId === ticket.id;
        const isLocked = ticket.status === 'paid' || ticket.status === 'winner';
        // Assigning a *new* participant needs the raffle open; removing one
        // stays allowed regardless (mirrors the backend: only the forward
        // action is gated).
        const blockedByRaffle = !raffleIsOpen && !ticket.participant_id;
        return (
          <Select
            className="max-w-[12rem]"
            value={ticket.participant_id ?? ''}
            disabled={isLocked || isPending || blockedByRaffle}
            aria-label="Asignar participante"
            onChange={(event) => {
              const value = event.target.value;
              if (value === '') {
                if (ticket.participant_id) onRemoveParticipant(ticket.id);
              } else {
                onAssignParticipant(ticket.id, value);
              }
            }}
          >
            <option value="">— sin participante —</option>
            {participants.map((participant) => (
              <option key={participant.id} value={participant.id}>
                {participant.full_name}
              </option>
            ))}
          </Select>
        );
      },
    },
    {
      key: 'actions',
      header: 'Acciones',
      render: (ticket) => {
        const isPending = pendingTicketId === ticket.id;
        const buyer =
          ticket.status === 'reserved' && ticket.participant_id
            ? participantById.get(ticket.participant_id)
            : undefined;
        const label = formatTicketNumber(ticket.number, maxNumber);
        const actions = ticketRowActions(ticket.status, raffleIsOpen, Boolean(buyer?.phone));
        const menu: DropdownItem[] = actions.menu.map((action) =>
          action === 'remind' && buyer
            ? {
                label: 'Recordar pago por WhatsApp',
                icon: <MessageCircle size={14} />,
                onSelect: () => onRemind(ticket, buyer),
              }
            : {
                label: 'Cancelar reserva',
                icon: <XCircle size={14} />,
                tone: 'danger',
                disabled: isPending,
                onSelect: () => onCancel(ticket.id),
              },
        );
        return (
          <div className="flex items-center justify-end gap-1">
            {actions.primary === 'reserve' && (
              <Button
                size="sm"
                variant="outline"
                disabled={isPending || actions.primaryDisabled}
                onClick={() => onReserve(ticket.id)}
              >
                Reservar
              </Button>
            )}
            {actions.primary === 'pay' && (
              <Button
                size="sm"
                disabled={isPending || actions.primaryDisabled}
                onClick={() => onPay(ticket.id)}
              >
                Marcar pagada
              </Button>
            )}
            {menu.length > 0 && (
              <ActionMenu ariaLabel={`Más acciones para la boleta ${label}`} items={menu} />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={tickets}
      getRowKey={(ticket) => ticket.id}
      selection={selection}
      pageSize={20}
    />
  );
}
