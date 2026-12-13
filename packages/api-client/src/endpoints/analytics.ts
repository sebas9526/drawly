import type { PaginatedResult } from '../client/response';
import { compact, type Transport } from '../client/transport';
import type {
  AnalyticsCollaboratorsQuery,
  AnalyticsFiltersQuery,
  AnalyticsParticipantsQuery,
  AnalyticsRafflesQuery,
  CollaboratorReportRow,
  ExecutiveDashboard,
  GlobalReports,
  ParticipantReportRow,
  RaffleReportDetail,
  RaffleReportRow,
} from '../dto/analytics';

const DEFAULT_PAGE_SIZE = 20;

/** Shared filter args (owner-scoped analytics database functions). */
function filterArgs(query?: AnalyticsFiltersQuery) {
  return {
    p_start_date: query?.start_date,
    p_end_date: query?.end_date,
    p_raffle_id: query?.raffle_id,
    p_collaborator_id: query?.collaborator_id,
  };
}

/**
 * Analytics & reports. Every figure is aggregated in the database — the
 * frontend never recomputes stats. File exports are built in the web app
 * from these same rows (see apps/web/src/features/analytics/services).
 */
export function createAnalyticsEndpoints(transport: Transport) {
  return {
    getDashboard: (query?: AnalyticsFiltersQuery): Promise<ExecutiveDashboard> =>
      transport.rpc<ExecutiveDashboard, 'analytics_dashboard'>(
        'analytics_dashboard',
        compact({
          ...filterArgs(query),
          p_status: query?.status,
        }),
      ),

    getRaffles: (query?: AnalyticsRafflesQuery): Promise<PaginatedResult<RaffleReportRow>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_PAGE_SIZE;
      return transport.rpcPage<RaffleReportRow, 'analytics_raffles'>(
        'analytics_raffles',
        page,
        pageSize,
        compact({
          ...filterArgs(query),
          p_page: page,
          p_page_size: pageSize,
          p_raffle_status: query?.raffle_status,
        }),
      );
    },

    getRaffleDetail: (raffleId: string): Promise<RaffleReportDetail> =>
      transport.rpc<RaffleReportDetail, 'analytics_raffle_detail'>(
        'analytics_raffle_detail',
        compact({
          p_raffle_id: raffleId,
        }),
      ),

    getCollaborators: (
      query?: AnalyticsCollaboratorsQuery,
    ): Promise<PaginatedResult<CollaboratorReportRow>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_PAGE_SIZE;
      return transport.rpcPage<CollaboratorReportRow, 'analytics_collaborators'>(
        'analytics_collaborators',
        page,
        pageSize,
        compact({ ...filterArgs(query), p_page: page, p_page_size: pageSize }),
      );
    },

    getParticipants: (
      query?: AnalyticsParticipantsQuery,
    ): Promise<PaginatedResult<ParticipantReportRow>> => {
      const page = query?.page ?? 1;
      const pageSize = query?.page_size ?? DEFAULT_PAGE_SIZE;
      return transport.rpcPage<ParticipantReportRow, 'analytics_participants'>(
        'analytics_participants',
        page,
        pageSize,
        compact({ ...filterArgs(query), p_page: page, p_page_size: pageSize }),
      );
    },

    getSales: (query?: AnalyticsFiltersQuery): Promise<GlobalReports> =>
      transport.rpc<GlobalReports, 'analytics_sales'>(
        'analytics_sales',
        compact(filterArgs(query)),
      ),
  };
}
