'use client';

import { isApiError, type PublicReserveResult } from '@drawly/api-client';
import { Alert } from '@drawly/ui/Alert';
import { Card } from '@drawly/ui/Card';
import { EmptyState } from '@drawly/ui/EmptyState';
import { Skeleton } from '@drawly/ui/Skeleton';
import { cn, formatTicketNumber } from '@drawly/utils';
import { PartyPopper, Ticket } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';

import {
  usePublicCollaborators,
  usePublicRaffle,
  usePublicReserve,
  usePublicTickets,
} from '../hooks/use-public-raffle';
import type { PublicTicketFilter } from '../services/ticket-status';
import { reserveFormSchema, type ReserveFormValues } from '../validators/reserve-form';
import { Confirmation } from './confirmation';
import { PublicShell as Shell } from './public-shell';
import { LotteryProof } from './lottery-proof';
import { RaffleHeader } from './raffle-header';
import { ReserveForm } from './reserve-form';
import { SelectionBar } from './selection-bar';
import { TicketGrid } from './ticket-grid';

export function PublicRafflePage({ slug }: { slug: string }): React.JSX.Element {
  const raffleQuery = usePublicRaffle(slug);
  const ticketsQuery = usePublicTickets(slug);
  const collaboratorsQuery = usePublicCollaborators(slug);
  const reserve = usePublicReserve(slug);
  const refParam = useSearchParams().get('ref');

  const lockedCollaborator = useMemo(
    () => collaboratorsQuery.data?.find((collaborator) => collaborator.id === refParam) ?? null,
    [collaboratorsQuery.data, refParam],
  );

  const [filter, setFilter] = useState<PublicTicketFilter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  /** Number highlighted in the grid, waiting for "Reservar" in the selection bar. */
  const [picked, setPicked] = useState<number | null>(null);
  const formCardRef = useRef<HTMLDivElement>(null);
  const [confirmation, setConfirmation] = useState<{
    result: PublicReserveResult;
    participantName: string;
  } | null>(null);

  if (raffleQuery.isLoading) {
    return (
      <Shell>
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </Shell>
    );
  }

  if (raffleQuery.isError || !raffleQuery.data) {
    return (
      <Shell>
        <EmptyState
          icon={<Ticket size={28} />}
          title="Rifa no disponible"
          description={
            isApiError(raffleQuery.error)
              ? 'Esta rifa no existe o aún no está publicada.'
              : 'No pudimos cargar la rifa. Intenta de nuevo más tarde.'
          }
        />
      </Shell>
    );
  }

  const raffle = raffleQuery.data;
  const maxNumber = raffle.starting_number + raffle.total_tickets - 1;

  if (confirmation) {
    return (
      <Shell>
        <Confirmation
          result={confirmation.result}
          raffle={raffle}
          participantName={confirmation.participantName}
          maxNumber={maxNumber}
          onReserveAnother={() => {
            setConfirmation(null);
            setSelected(null);
          }}
        />
      </Shell>
    );
  }

  const handleSubmit = (values: ReserveFormValues): void => {
    if (selected === null || !reserveFormSchema.safeParse(values).success) return;
    reserve.mutate(
      {
        ticket_number: selected,
        participant: {
          full_name: values.full_name.trim(),
          phone: values.phone.trim(),
          email: values.email.trim() || undefined,
          document: values.document.trim() || undefined,
        },
        collaborator_id: values.collaborator_id,
      },
      {
        onSuccess: (result) =>
          setConfirmation({ result, participantName: values.full_name.trim() }),
      },
    );
  };

  const reserveErrorMessage = reserve.isError
    ? isApiError(reserve.error)
      ? reserve.error.message
      : 'No se pudo reservar. Intenta con otra boleta.'
    : null;

  if (raffle.winner_ticket_number !== null) {
    return (
      <Shell>
        <RaffleHeader raffle={raffle} />
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <span className="bg-success/10 text-success flex h-14 w-14 items-center justify-center rounded-full">
            <PartyPopper size={28} />
          </span>
          <p className="text-text-primary text-lg font-semibold">¡Esta rifa ya tiene ganador!</p>
          <p className="text-text-secondary text-sm">
            Boleta ganadora{' '}
            <span className="text-primary font-mono font-semibold">
              #{formatTicketNumber(raffle.winner_ticket_number, maxNumber)}
            </span>
            {raffle.winner_participant_name && (
              <>
                {' '}
                —{' '}
                <span className="text-text-primary font-medium">
                  {raffle.winner_participant_name}
                </span>
              </>
            )}
          </p>
          <LotteryProof raffle={raffle} maxNumber={maxNumber} />
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <RaffleHeader raffle={raffle} />
      <Alert tone="info">
        Solo las boletas <strong>pagadas</strong> participan en el sorteo. Si reservas y no
        completas el pago a tiempo, la boleta se libera automáticamente y no jugará.
      </Alert>
      {/* pb-24 keeps the last row of numbers clear of the pinned selection bar. */}
      <div ref={formCardRef} className={cn('scroll-mt-20', picked !== null && 'pb-24')}>
        <Card className="p-5">
          {selected === null ? (
            <TicketGrid
              tickets={ticketsQuery.data ?? []}
              maxNumber={maxNumber}
              loading={ticketsQuery.isLoading}
              filter={filter}
              search={search}
              onFilter={setFilter}
              onSearch={setSearch}
              selectedNumber={picked}
              onSelect={(ticketNumber) => {
                reserve.reset();
                setPicked((current) => (current === ticketNumber ? null : ticketNumber));
              }}
            />
          ) : (
            <ReserveForm
              ticketNumber={selected}
              maxNumber={maxNumber}
              pending={reserve.isPending}
              errorMessage={reserveErrorMessage}
              collaborators={collaboratorsQuery.data ?? []}
              lockedCollaborator={lockedCollaborator}
              onSubmit={handleSubmit}
              onCancel={() => {
                reserve.reset();
                setSelected(null);
              }}
            />
          )}
        </Card>
      </div>
      {picked !== null && selected === null && (
        <SelectionBar
          ticketNumber={picked}
          maxNumber={maxNumber}
          price={raffle.ticket_price}
          onClear={() => setPicked(null)}
          onReserve={() => {
            setSelected(picked);
            setPicked(null);
            formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      )}
    </Shell>
  );
}
