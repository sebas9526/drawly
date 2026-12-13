import type { PaginatedResult } from '../client/response';
import { buildPaginationMeta, compact, type Transport } from '../client/transport';
import type {
  CreateRaffleRequest,
  GenerateTicketsResult,
  ListRafflesQuery,
  RaffleDto,
  RegisterWinnerRequest,
  RegisterWinnerResult,
  UpdateRaffleRequest,
} from '../dto/raffle';
import { RAFFLE_COLUMNS } from './columns';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/** Raffle admin operations. Reads go through RLS-scoped table queries; every
 * write is a database function that enforces the raffle lifecycle rules. */
export function createRafflesEndpoints(transport: Transport) {
  return {
    list: async (query?: ListRafflesQuery): Promise<PaginatedResult<RaffleDto>> => {
      const page = Math.max(query?.page ?? 1, 1);
      const pageSize = Math.min(Math.max(query?.page_size ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
      const from = (page - 1) * pageSize;
      const { data, error, count } = await transport.supabase
        .from('raffles')
        .select(RAFFLE_COLUMNS, { count: 'exact' })
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw transport.fail(error);
      return { data: data ?? [], pagination: buildPaginationMeta(page, pageSize, count ?? 0) };
    },

    get: async (id: string): Promise<RaffleDto> => {
      const { data, error } = await transport.supabase
        .from('raffles')
        .select(RAFFLE_COLUMNS)
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle();
      if (error) throw transport.fail(error);
      if (data === null) throw transport.fail({ code: 'PT404', message: 'Raffle not found.' });
      return data;
    },

    create: (payload: CreateRaffleRequest): Promise<RaffleDto> =>
      transport.rpc<RaffleDto, 'create_raffle'>(
        'create_raffle',
        compact({
          p_title: payload.title,
          p_description: payload.description,
          p_prize: payload.prize,
          p_ticket_price: payload.ticket_price,
          p_total_tickets: payload.total_tickets,
          p_starting_number: payload.starting_number,
          p_draw_date: payload.draw_date,
          p_publish_at: payload.publish_at,
        }),
      ),

    update: (id: string, payload: UpdateRaffleRequest): Promise<RaffleDto> =>
      transport.rpc<RaffleDto, 'update_raffle'>(
        'update_raffle',
        compact({
          p_raffle_id: id,
          p_title: payload.title,
          p_description: payload.description,
          p_prize: payload.prize,
          p_ticket_price: payload.ticket_price,
          p_total_tickets: payload.total_tickets,
          p_draw_date: payload.draw_date,
          p_publish_at: payload.publish_at,
        }),
      ),

    remove: async (id: string): Promise<void> => {
      await transport.rpc<unknown, 'delete_raffle'>('delete_raffle', compact({ p_raffle_id: id }));
    },

    /** Generates the raffle's configured `total_tickets`; fails if already generated. */
    generateTickets: (id: string): Promise<GenerateTicketsResult> =>
      transport.rpc<GenerateTicketsResult, 'generate_tickets'>(
        'generate_tickets',
        compact({
          p_raffle_id: id,
        }),
      ),

    publish: (id: string): Promise<RaffleDto> =>
      transport.rpc<RaffleDto, 'publish_raffle'>('publish_raffle', compact({ p_raffle_id: id })),

    /** Manual winner entry: a paid number closes the raffle; any other
     * existing number only records the attempt (raffle stays open). */
    registerWinner: (id: string, payload: RegisterWinnerRequest): Promise<RegisterWinnerResult> =>
      transport.rpc<RegisterWinnerResult, 'register_winner'>(
        'register_winner',
        compact({
          p_raffle_id: id,
          p_ticket_number: payload.ticket_number,
        }),
      ),
  };
}
