import type { PaginatedResult } from '../client/response';
import { compact, type Transport } from '../client/transport';
import type {
  ListPublicTicketsQuery,
  PublicCollaboratorView,
  PublicRaffleView,
  PublicReferralRaffleView,
  PublicReserveRequest,
  PublicReserveResult,
  PublicTicketView,
} from '../dto/public';

const DEFAULT_TICKETS_PAGE_SIZE = 1000;

/**
 * Anonymous reservation portal. Separate surface from the admin endpoints:
 * only `anon`-callable database functions that never expose internal ids or
 * participant data.
 */
export function createPublicEndpoints(transport: Transport) {
  return {
    getRaffle: (slug: string): Promise<PublicRaffleView> =>
      transport.rpc<PublicRaffleView, 'get_public_raffle'>(
        'get_public_raffle',
        compact({ p_slug: slug }),
      ),

    /** Paginated (bounded per request even for a 100,000-ticket raffle);
     * see `fetchAllPages` for callers that still want the complete list. */
    listTickets: (
      slug: string,
      query?: ListPublicTicketsQuery,
    ): Promise<PaginatedResult<PublicTicketView>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_TICKETS_PAGE_SIZE;
      return transport.rpcPage<PublicTicketView, 'list_public_tickets'>(
        'list_public_tickets',
        page,
        pageSize,
        compact({ p_slug: slug, p_page: page, p_page_size: pageSize }),
      );
    },

    listCollaborators: (slug: string): Promise<PublicCollaboratorView[]> =>
      transport.rpc<PublicCollaboratorView[], 'list_public_collaborators'>(
        'list_public_collaborators',
        compact({ p_slug: slug }),
      ),

    /** A collaborator's currently-published raffles — resolves their
     * personal referral link (/ref/{collaboratorId}). */
    getReferralRaffles: (collaboratorId: string): Promise<PublicReferralRaffleView[]> =>
      transport.rpc<PublicReferralRaffleView[], 'get_referral_raffles'>(
        'get_referral_raffles',
        compact({
          p_collaborator_id: collaboratorId,
        }),
      ),

    reserveTicket: (slug: string, payload: PublicReserveRequest): Promise<PublicReserveResult> =>
      transport.rpc<PublicReserveResult, 'public_reserve'>(
        'public_reserve',
        compact({
          p_slug: slug,
          p_ticket_number: payload.ticket_number,
          p_full_name: payload.participant.full_name,
          p_phone: payload.participant.phone,
          p_email: payload.participant.email,
          p_document: payload.participant.document,
          p_collaborator_id: payload.collaborator_id,
        }),
      ),
  };
}
