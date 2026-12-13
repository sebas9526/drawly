-- Covering index for raffles.winner_ticket_id (FK to tickets): without it,
-- deleting/updating a ticket scans raffles to check the reference.
-- Partial: only closed raffles have a winner.
create index ix_raffles_winner_ticket_id
  on public.raffles (winner_ticket_id)
  where winner_ticket_id is not null;
