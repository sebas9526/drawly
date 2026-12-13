import type { PaginatedResult } from '../client/response';
import { buildPaginationMeta, compact, type Transport } from '../client/transport';
import type { ListTicketsQuery, ReserveTicketRequest, TicketDto } from '../dto/ticket';
import { TICKET_COLUMNS } from './columns';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
// PostgREST's max_rows; a raffle can have up to 100,000 tickets.
const AVAILABLE_BATCH = 1000;

/** Ticket admin operations. Every state change is a database function that
 * locks the ticket row and enforces the ticket state machine. */
export function createTicketsEndpoints(transport: Transport) {
  return {
    /** Paginated tickets, filterable by raffle and status, ordered by number. */
    list: async (query?: ListTicketsQuery): Promise<PaginatedResult<TicketDto>> => {
      const page = Math.max(query?.page ?? 1, 1);
      const pageSize = Math.min(Math.max(query?.page_size ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
      const from = (page - 1) * pageSize;
      let request = transport.supabase
        .from('tickets')
        .select(TICKET_COLUMNS, { count: 'exact' })
        .is('deleted_at', null);
      if (query?.raffle_id) request = request.eq('raffle_id', query.raffle_id);
      if (query?.status) request = request.eq('status', query.status);
      const { data, error, count } = await request
        .order('number', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) throw transport.fail(error);
      return { data: data ?? [], pagination: buildPaginationMeta(page, pageSize, count ?? 0) };
    },

    /** Every AVAILABLE ticket of a raffle (fetched in batches past max_rows). */
    listAvailable: async (raffleId: string): Promise<TicketDto[]> => {
      const tickets: TicketDto[] = [];
      for (let from = 0; ; from += AVAILABLE_BATCH) {
        const { data, error } = await transport.supabase
          .from('tickets')
          .select(TICKET_COLUMNS)
          .eq('raffle_id', raffleId)
          .eq('status', 'available')
          .is('deleted_at', null)
          .order('number', { ascending: true })
          .range(from, from + AVAILABLE_BATCH - 1);
        if (error) throw transport.fail(error);
        tickets.push(...(data ?? []));
        if ((data ?? []).length < AVAILABLE_BATCH) return tickets;
      }
    },

    getById: async (id: string): Promise<TicketDto> => {
      const { data, error } = await transport.supabase
        .from('tickets')
        .select(TICKET_COLUMNS)
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle();
      if (error) throw transport.fail(error);
      if (data === null) throw transport.fail({ code: 'PT404', message: 'Ticket not found.' });
      return data;
    },

    reserve: (id: string, payload: ReserveTicketRequest = {}): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'reserve_ticket'>(
        'reserve_ticket',
        compact({
          p_ticket_id: id,
          p_participant_id: payload.participant_id,
          p_collaborator_id: payload.collaborator_id,
        }),
      ),

    cancelReservation: (id: string): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'cancel_ticket_reservation'>(
        'cancel_ticket_reservation',
        compact({
          p_ticket_id: id,
        }),
      ),

    markAsPaid: (id: string): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'mark_ticket_paid'>(
        'mark_ticket_paid',
        compact({ p_ticket_id: id }),
      ),

    /** Assign or change the participant on a ticket (reserves it if available). */
    assignParticipant: (id: string, participantId: string): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'assign_ticket_participant'>(
        'assign_ticket_participant',
        compact({
          p_ticket_id: id,
          p_participant_id: participantId,
        }),
      ),

    /** Remove the participant, releasing the reserved ticket back to available. */
    unassignParticipant: (id: string): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'unassign_ticket_participant'>(
        'unassign_ticket_participant',
        compact({
          p_ticket_id: id,
        }),
      ),

    /** Credit or clear the collaborator (seller) on a reserved ticket. */
    setCollaborator: (id: string, collaboratorId: string | null): Promise<TicketDto> =>
      transport.rpc<TicketDto, 'set_ticket_collaborator'>(
        'set_ticket_collaborator',
        compact({
          p_ticket_id: id,
          p_collaborator_id: collaboratorId ?? undefined,
        }),
      ),
  };
}
