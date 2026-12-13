import { Transport, type TransportConfig } from './client/transport';
import { createAnalyticsEndpoints } from './endpoints/analytics';
import { createAuthEndpoints } from './endpoints/auth';
import { createCollaboratorsEndpoints } from './endpoints/collaborators';
import { createDashboardEndpoints } from './endpoints/dashboard';
import { createHealthEndpoints } from './endpoints/health';
import { createParticipantsEndpoints } from './endpoints/participants';
import { createPublicEndpoints } from './endpoints/public';
import { createRafflesEndpoints } from './endpoints/raffles';
import { createTicketsEndpoints } from './endpoints/tickets';

export type ApiClientConfig = TransportConfig;

/**
 * Single entry point apps use to talk to the Drawly backend (Supabase).
 * Framework-agnostic: each app injects its own Supabase client (browser
 * cookies in Next.js, AsyncStorage in a future React Native app).
 */
export function createDrawlyApiClient(config: ApiClientConfig) {
  const transport = new Transport(config);

  return {
    analytics: createAnalyticsEndpoints(transport),
    auth: createAuthEndpoints(transport),
    collaborators: createCollaboratorsEndpoints(transport),
    dashboard: createDashboardEndpoints(transport),
    health: createHealthEndpoints(transport),
    participants: createParticipantsEndpoints(transport),
    public: createPublicEndpoints(transport),
    raffles: createRafflesEndpoints(transport),
    tickets: createTicketsEndpoints(transport),
  };
}

export type DrawlyApiClient = ReturnType<typeof createDrawlyApiClient>;
