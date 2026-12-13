#!/usr/bin/env bash
# One-off data migration: old FastAPI database (Neon) -> Supabase.
#
#   scripts/migrate-neon-to-supabase.sh check   # read-only preflight on both sides
#   scripts/migrate-neon-to-supabase.sh run     # copy everything (one transaction)
#
# Reads NEON_DATABASE_URL from .env.migration (gitignored, never commit it).
# The Supabase side uses the project this repo is linked to (`supabase link`)
# through the CLI's temporary login, so no database password is needed.
# Optionally set SUPABASE_DB_URL (as `postgres`) to target another database.
#
# What it does:
#   * users -> auth.users + auth.identities with the SAME id and the SAME
#     argon2id password hash (Supabase Auth verifies it), so every owner_id
#     stays valid and people keep their password. profiles is filled by the
#     on-signup trigger (full_name) plus avatar_url.
#   * raffles, participants, collaborators, collaborator_raffles, tickets are
#     copied with every column both schemas share; the script prints any
#     source column it leaves behind.
#   * The target is written in ONE transaction: on any error nothing is kept.
#   * Neon is only read. It stays intact as the backup.
set -euo pipefail

MODE="${1:-}"
if [[ "$MODE" != "check" && "$MODE" != "run" ]]; then
  echo "usage: $0 check|run" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${MIGRATION_ENV_FILE:-$ROOT/.env.migration}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE with NEON_DATABASE_URL and SUPABASE_DB_URL." >&2
  exit 1
fi
# Read KEY=value lines literally (no `source`): connection strings contain
# characters like `&` that the shell would interpret.
env_value() {
  local line
  line="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 || true)"
  line="${line#*=}"
  line="${line%$'\r'}"
  line="${line#[\"\']}"
  line="${line%[\"\']}"
  printf '%s' "$line"
}
NEON_DATABASE_URL="${NEON_DATABASE_URL:-$(env_value NEON_DATABASE_URL)}"
SUPABASE_DB_URL="${SUPABASE_DB_URL:-$(env_value SUPABASE_DB_URL)}"
: "${NEON_DATABASE_URL:?NEON_DATABASE_URL is not set in .env.migration}"
SUPABASE_DB_URL="${SUPABASE_DB_URL:-}"
SUPABASE_CLI_ENV=""
if [[ -z "$SUPABASE_DB_URL" ]]; then
  # Temporary credentials for the linked project (PGHOST/PGUSER/PGPASSWORD...).
  SUPABASE_CLI_ENV="$(cd "$ROOT" && supabase db dump --linked --dry-run 2>/dev/null | grep -E '^export PG' || true)"
  if [[ -z "$SUPABASE_CLI_ENV" ]]; then
    echo "Could not get a connection to the linked Supabase project." >&2
    echo "Run 'supabase login' and 'supabase link --project-ref <ref>', or set SUPABASE_DB_URL." >&2
    exit 1
  fi
fi

# Copy order respects foreign keys (raffles.winner_ticket_id is set last).
TABLES=(raffles participants collaborators collaborator_raffles tickets)
OWNED_TABLES=(raffles participants collaborators tickets)

src() { psql "$NEON_DATABASE_URL" -X -v ON_ERROR_STOP=1 -At "$@"; }
dst() {
  if [[ -n "$SUPABASE_DB_URL" ]]; then
    psql "$SUPABASE_DB_URL" -X -q -v ON_ERROR_STOP=1 -At "$@"
  else
    # The CLI login role is a member of postgres; writing auth.users needs it.
    (eval "$SUPABASE_CLI_ENV"; psql -X -q -v ON_ERROR_STOP=1 -At -c "set role postgres" "$@")
  fi
}

columns_of() { # $1 = src|dst, $2 = table
  "$1" -c "select string_agg(column_name, ',' order by ordinal_position)
           from information_schema.columns
           where table_schema = 'public' and table_name = '$2'"
}

shared_columns() { # columns present in both schemas, in target order
  local source col out=""
  source=",$(columns_of src "$1"),"
  IFS=',' read -ra cols <<<"$(columns_of dst "$1")"
  for col in "${cols[@]}"; do
    [[ "$source" == *",$col,"* ]] && out+="${out:+,}$col"
  done
  echo "$out"
}

dropped_columns() { # source columns the target does not have
  local target col out=""
  target=",$(columns_of dst "$1"),"
  IFS=',' read -ra cols <<<"$(columns_of src "$1")"
  for col in "${cols[@]}"; do
    [[ "$target" != *",$col,"* ]] && out+="${out:+,}$col"
  done
  echo "$out"
}

echo "== Preflight =="
problems=0

for table in "${TABLES[@]}"; do
  count="$(dst -c "select count(*) from public.$table")"
  if [[ "$count" != "0" ]]; then
    echo "  target public.$table already has $count rows (the migration needs an empty target)"
    problems=$((problems + 1))
  fi
done
target_users="$(dst -c "select count(*) from auth.users")"
[[ "$target_users" != "0" ]] && echo "  note: target already has $target_users auth user(s); emails that collide abort the run"

for table in "${OWNED_TABLES[@]}"; do
  orphans="$(src -c "select count(*) from public.$table where owner_id is null")"
  if [[ "$orphans" != "0" ]]; then
    echo "  source public.$table has $orphans row(s) without owner_id (created before auth)"
    problems=$((problems + 1))
  fi
done

# Rows the new partial unique indexes would reject.
dup_report="$(src <<'SQL'
select 'raffles.public_slug "' || public_slug || '" x' || count(*)
  from public.raffles where deleted_at is null group by public_slug having count(*) > 1
union all
select 'collaborator_raffles ' || collaborator_id || '/' || raffle_id || ' x' || count(*)
  from public.collaborator_raffles where deleted_at is null
 group by collaborator_id, raffle_id having count(*) > 1;
SQL
)"
bad_status="$(src <<'SQL'
select 'raffles.status "' || status || '" x' || count(*) from public.raffles
 where status not in ('draft', 'published', 'closed', 'archived') group by status
union all
select 'tickets.status "' || status || '" x' || count(*) from public.tickets
 where status not in ('available', 'reserved', 'paid', 'cancelled', 'winner') group by status;
SQL
)"
if [[ -n "$bad_status" ]]; then
  echo "  status values the new enums do not accept:"
  sed 's/^/    /' <<<"$bad_status"
  problems=$((problems + 1))
fi

if [[ -n "$dup_report" ]]; then
  echo "  duplicates the new unique indexes reject:"
  sed 's/^/    /' <<<"$dup_report"
  problems=$((problems + 1))
fi

for table in "${TABLES[@]}"; do
  dropped="$(dropped_columns "$table")"
  [[ -n "$dropped" ]] && echo "  public.$table: source columns not carried over: $dropped"
done

echo "  source rows:"
src -c "select 'users', count(*) from public.users" | sed 's/|/: /; s/^/    /'
for table in "${TABLES[@]}"; do
  src -c "select '$table', count(*) from public.$table" | sed 's/|/: /; s/^/    /'
done

if [[ "$problems" -gt 0 ]]; then
  echo "Preflight found $problems problem(s); fix them before running." >&2
  exit 1
fi
echo "Preflight OK."
[[ "$MODE" == "check" ]] && exit 0

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "== Export from Neon =="
src -c "\\copy (select id, email, password_hash, full_name, avatar_url, email_verified_at, created_at, updated_at, deleted_at from public.users) to '$WORK/users.csv' csv"
for table in "${TABLES[@]}"; do
  cols="$(shared_columns "$table")"
  if [[ "$table" == "raffles" ]]; then
    # Loaded without winner_ticket_id: the tickets do not exist yet.
    cols="$(tr ',' '\n' <<<"$cols" | grep -vx winner_ticket_id | paste -sd, -)"
  fi
  echo "$cols" >"$WORK/$table.cols"
  src -c "\\copy (select $cols from public.$table) to '$WORK/$table.csv' csv"
  echo "  $table: $(wc -l <"$WORK/$table.csv" | tr -d ' ') rows"
done
src -c "\\copy (select id, winner_ticket_id from public.raffles where winner_ticket_id is not null) to '$WORK/winners.csv' csv"

echo "== Import into Supabase (single transaction) =="
{
  echo "begin;"
  echo "create temp table users_stage (id uuid, email text, password_hash text, full_name text, avatar_url text, email_verified_at timestamptz, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz) on commit drop;"
  echo "\\copy users_stage from '$WORK/users.csv' csv"
  cat <<'SQL'
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, deleted_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated',
       lower(email), password_hash, coalesce(email_verified_at, created_at),
       '{"provider":"email","providers":["email"]}'::jsonb,
       jsonb_build_object('full_name', full_name),
       created_at, updated_at, deleted_at, '', '', '', ''
from users_stage;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
       jsonb_build_object('sub', id::text, 'email', lower(email), 'email_verified', true),
       created_at, updated_at
from users_stage;

-- profiles rows come from the on-signup trigger; keep the original audit data.
alter table public.profiles disable trigger user;
update public.profiles p
   set avatar_url = s.avatar_url, created_at = s.created_at, updated_at = s.updated_at
  from users_stage s where s.id = p.id;
alter table public.profiles enable trigger user;
SQL
  for table in "${TABLES[@]}"; do
    echo "\\copy public.$table ($(cat "$WORK/$table.cols")) from '$WORK/$table.csv' csv"
  done
  cat <<SQL
create temp table winners_stage (id uuid, winner_ticket_id uuid) on commit drop;
\\copy winners_stage from '$WORK/winners.csv' csv
alter table public.raffles disable trigger user;
update public.raffles r set winner_ticket_id = w.winner_ticket_id from winners_stage w where w.id = r.id;
alter table public.raffles enable trigger user;
commit;
SQL
} >"$WORK/import.sql"

dst -f "$WORK/import.sql" >/dev/null
echo "  committed."

echo "== Verify =="
verify_sql="select 'users', count(*) from public.users"
for table in "${TABLES[@]}"; do
  verify_sql+=" union all select '$table', count(*) from public.$table"
done
verify_sql+=" union all select 'tickets:' || status::text, count(*) from public.tickets group by status order by 1"
src -c "$verify_sql" >"$WORK/source.txt"
dst -c "${verify_sql/public.users/auth.users}" >"$WORK/target.txt"
if diff -u "$WORK/source.txt" "$WORK/target.txt"; then
  sed 's/|/: /; s/^/  /' "$WORK/target.txt"
  echo "Counts match. Migration complete."
else
  echo "Counts differ (see diff above)." >&2
  exit 1
fi
