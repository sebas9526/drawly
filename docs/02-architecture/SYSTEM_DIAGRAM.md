# System Diagram

```mermaid
flowchart LR
  subgraph Clients
    O[Organizer browser]
    P[Participant browser<br/>public portal]
  end

  subgraph Vercel
    W[Next.js web app<br/>@drawly/api-client]
  end

  subgraph Supabase["Supabase project (us-east-1)"]
    A[Supabase Auth]
    R[PostgREST Data API]
    subgraph DB[PostgreSQL]
      T[(Tables + RLS)]
      F[RPC functions<br/>SECURITY DEFINER]
      H[private helpers]
      C[pg_cron sweeps]
    end
  end

  O --> W
  P --> W
  W -- "session (cookies)" --> A
  W -- "rpc / select (JWT or anon key)" --> R
  R --> F
  R -- "SELECT own rows" --> T
  F --> H
  F --> T
  C --> T
  A -- "on signup trigger" --> T
```

- **Organizer** requests carry the Supabase session JWT (`authenticated` role): own-row reads through RLS, every write through an RPC.
- **Participant** requests use the anon key (`anon` role): only the six public functions are executable.
- **pg_cron** expires reservations and publishes scheduled raffles every minute.
