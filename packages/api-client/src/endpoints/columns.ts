/** Public wire columns per table: every column except owner_id / deleted_at,
 * so table reads return exactly the RaffleDto / TicketDto shapes. */
export const RAFFLE_COLUMNS =
  'id, organization_id, title, description, prize, cover_image, ticket_price, total_tickets, starting_number, draw_date, publish_at, status, public_slug, closed_at, winner_ticket_id, lottery_name, lottery_result, lottery_result_url, lottery_result_at, created_at, updated_at';

export const TICKET_COLUMNS =
  'id, raffle_id, participant_id, collaborator_id, number, status, reserved_at, expires_at, sold_at, winner_at, created_at, updated_at';
