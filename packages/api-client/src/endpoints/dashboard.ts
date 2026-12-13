import type { Transport } from '../client/transport';
import type {
  DashboardOverview,
  DashboardRecentRaffle,
  DashboardRecentReservation,
} from '../dto/dashboard';

/** Admin dashboard. `getOverview` returns everything in one aggregated call;
 * the two "recent" helpers read from that same payload. */
export function createDashboardEndpoints(transport: Transport) {
  const getOverview = (): Promise<DashboardOverview> =>
    transport.rpc<DashboardOverview, 'dashboard_overview'>('dashboard_overview');

  return {
    getOverview,
    getRecentReservations: async (): Promise<DashboardRecentReservation[]> =>
      (await getOverview()).recent_reservations,
    getRecentRaffles: async (): Promise<DashboardRecentRaffle[]> =>
      (await getOverview()).recent_raffles,
  };
}
