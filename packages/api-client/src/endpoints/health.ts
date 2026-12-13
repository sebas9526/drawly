import type { Transport } from '../client/transport';

export interface HealthStatus {
  status: string;
}

export function createHealthEndpoints(transport: Transport) {
  return {
    /** Round trip to the database through the public API. */
    check: (): Promise<HealthStatus> => transport.rpc<HealthStatus, 'health'>('health'),
  };
}
