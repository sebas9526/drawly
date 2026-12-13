import type { PaginatedResult } from '../client/response';
import { compact, type Transport } from '../client/transport';
import type {
  CreateParticipantRequest,
  ListParticipantsQuery,
  ParticipantDto,
  UpdateParticipantRequest,
} from '../dto/participant';
import type { TicketDto } from '../dto/ticket';
import { TICKET_COLUMNS } from './columns';

const DEFAULT_PAGE_SIZE = 20;

/** Participant admin operations (owner-scoped database functions). */
export function createParticipantsEndpoints(transport: Transport) {
  return {
    list: (query?: ListParticipantsQuery): Promise<PaginatedResult<ParticipantDto>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_PAGE_SIZE;
      return transport.rpcPage<ParticipantDto, 'list_participants'>(
        'list_participants',
        page,
        pageSize,
        compact({ p_page: page, p_page_size: pageSize, p_search: query?.search }),
      );
    },

    getById: (id: string): Promise<ParticipantDto> =>
      transport.rpc<ParticipantDto, 'get_participant'>(
        'get_participant',
        compact({
          p_participant_id: id,
        }),
      ),

    create: (payload: CreateParticipantRequest): Promise<ParticipantDto> =>
      transport.rpc<ParticipantDto, 'create_participant'>(
        'create_participant',
        compact({
          p_full_name: payload.full_name,
          p_phone: payload.phone,
          p_email: payload.email,
          p_document: payload.document,
          p_address: payload.address,
          p_city: payload.city,
          p_notes: payload.notes,
        }),
      ),

    update: (id: string, payload: UpdateParticipantRequest): Promise<ParticipantDto> =>
      transport.rpc<ParticipantDto, 'update_participant'>(
        'update_participant',
        compact({
          p_participant_id: id,
          p_full_name: payload.full_name,
          p_phone: payload.phone,
          p_email: payload.email,
          p_document: payload.document,
          p_address: payload.address,
          p_city: payload.city,
          p_notes: payload.notes,
        }),
      ),

    remove: async (id: string): Promise<void> => {
      await transport.rpc<unknown, 'delete_participant'>(
        'delete_participant',
        compact({
          p_participant_id: id,
        }),
      );
    },

    /** All tickets currently assigned to the participant (their history). */
    getTickets: async (id: string): Promise<TicketDto[]> => {
      const { data, error } = await transport.supabase
        .from('tickets')
        .select(TICKET_COLUMNS)
        .eq('participant_id', id)
        .is('deleted_at', null)
        .order('number', { ascending: true });
      if (error) throw transport.fail(error);
      return data ?? [];
    },
  };
}
