import type { PaginatedResult } from '../client/response';
import { compact, type Transport } from '../client/transport';
import type {
  CollaboratorDto,
  CollaboratorStatsDto,
  CreateCollaboratorRequest,
  ListCollaboratorsQuery,
  SetRaffleCollaboratorsRequest,
  UpdateCollaboratorRequest,
} from '../dto/collaborator';

const DEFAULT_PAGE_SIZE = 20;

/** Collaborator (seller) admin operations (owner-scoped database functions). */
export function createCollaboratorsEndpoints(transport: Transport) {
  return {
    getAll: (query?: ListCollaboratorsQuery): Promise<PaginatedResult<CollaboratorDto>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_PAGE_SIZE;
      return transport.rpcPage<CollaboratorDto, 'list_collaborators'>(
        'list_collaborators',
        page,
        pageSize,
        compact({
          p_page: page,
          p_page_size: pageSize,
          p_search: query?.search,
          p_raffle_id: query?.raffle_id,
          p_is_active: query?.is_active,
          p_sort: query?.sort,
          p_order: query?.order,
        }),
      );
    },

    getById: (id: string): Promise<CollaboratorDto> =>
      transport.rpc<CollaboratorDto, 'get_collaborator'>(
        'get_collaborator',
        compact({
          p_collaborator_id: id,
        }),
      ),

    getByRaffle: (raffleId: string, activeOnly = false): Promise<CollaboratorDto[]> =>
      transport.rpc<CollaboratorDto[], 'list_raffle_collaborators'>(
        'list_raffle_collaborators',
        compact({
          p_raffle_id: raffleId,
          p_active_only: activeOnly,
        }),
      ),

    statsByRaffle: (raffleId: string): Promise<CollaboratorStatsDto[]> =>
      transport.rpc<CollaboratorStatsDto[], 'raffle_collaborator_stats'>(
        'raffle_collaborator_stats',
        compact({ p_raffle_id: raffleId }),
      ),

    setForRaffle: (
      raffleId: string,
      payload: SetRaffleCollaboratorsRequest,
    ): Promise<CollaboratorDto[]> =>
      transport.rpc<CollaboratorDto[], 'set_raffle_collaborators'>(
        'set_raffle_collaborators',
        compact({
          p_raffle_id: raffleId,
          p_collaborator_ids: payload.collaborator_ids,
        }),
      ),

    create: (payload: CreateCollaboratorRequest): Promise<CollaboratorDto> =>
      transport.rpc<CollaboratorDto, 'create_collaborator'>(
        'create_collaborator',
        compact({
          p_raffle_ids: payload.raffle_ids,
          p_name: payload.name,
          p_phone: payload.phone,
          p_email: payload.email,
          p_color: payload.color,
          p_notes: payload.notes,
          p_is_active: payload.is_active,
        }),
      ),

    update: (id: string, payload: UpdateCollaboratorRequest): Promise<CollaboratorDto> =>
      transport.rpc<CollaboratorDto, 'update_collaborator'>(
        'update_collaborator',
        compact({
          p_collaborator_id: id,
          p_raffle_ids: payload.raffle_ids,
          p_name: payload.name,
          p_phone: payload.phone,
          p_email: payload.email,
          p_color: payload.color,
          p_notes: payload.notes,
          p_is_active: payload.is_active,
        }),
      ),

    activate: (id: string): Promise<CollaboratorDto> =>
      transport.rpc<CollaboratorDto, 'set_collaborator_active'>(
        'set_collaborator_active',
        compact({
          p_collaborator_id: id,
          p_is_active: true,
        }),
      ),

    deactivate: (id: string): Promise<CollaboratorDto> =>
      transport.rpc<CollaboratorDto, 'set_collaborator_active'>(
        'set_collaborator_active',
        compact({
          p_collaborator_id: id,
          p_is_active: false,
        }),
      ),

    delete: async (id: string): Promise<void> => {
      await transport.rpc<unknown, 'delete_collaborator'>(
        'delete_collaborator',
        compact({
          p_collaborator_id: id,
        }),
      );
    },
  };
}
