# Entity Relationship Diagram

Source of truth: `supabase/migrations/20261213000001_schema.sql`. Audit fields (`created_at`, `updated_at`, `deleted_at`) are omitted below.

```mermaid
erDiagram

AUTH_USERS ||--|| PROFILES : has
AUTH_USERS ||--o{ RAFFLES : owns
AUTH_USERS ||--o{ PARTICIPANTS : owns
AUTH_USERS ||--o{ COLLABORATORS : owns
RAFFLES ||--o{ TICKETS : contains
PARTICIPANTS ||--o{ TICKETS : holds
COLLABORATORS ||--o{ TICKETS : sells
COLLABORATORS ||--o{ COLLABORATOR_RAFFLES : "linked via"
RAFFLES ||--o{ COLLABORATOR_RAFFLES : "linked via"
RAFFLES |o--o| TICKETS : "winner_ticket_id"

AUTH_USERS {
  uuid id
  string email
}

PROFILES {
  uuid id
  string full_name
  string avatar_url
}

RAFFLES {
  uuid id
  uuid owner_id
  string title
  decimal ticket_price
  int total_tickets
  int starting_number
  datetime draw_date
  datetime publish_at
  raffle_status status
  uuid winner_ticket_id
  string public_slug
}

PARTICIPANTS {
  uuid id
  uuid owner_id
  string full_name
  string phone
  string email
  string document
}

COLLABORATORS {
  uuid id
  uuid owner_id
  uuid user_id
  string name
  string color
  boolean is_active
}

COLLABORATOR_RAFFLES {
  uuid id
  uuid collaborator_id
  uuid raffle_id
}

TICKETS {
  uuid id
  uuid owner_id
  uuid raffle_id
  uuid participant_id
  uuid collaborator_id
  int number
  ticket_status status
  datetime expires_at
}

RATE_LIMITS {
  string bucket
  string client_key
  datetime window_start
  int hits
}
```
