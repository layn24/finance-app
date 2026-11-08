#!/usr/bin/env bash
# Restore test: loads an encrypted backup into the LOCAL stack (`supabase start`).
#
#   scripts/backup/restore-local.sh <backup.tar.gz.age> <age-identity-file>
#
# Wipes the local database (`supabase db reset` applies the migrations = same schema), then
# loads the backup's data with triggers/FKs deferred, and prints row counts. Never touches
# the cloud project. For a real disaster restore into a new project see README.md.
set -euo pipefail

file="${1:?usage: restore-local.sh <backup.age> <identity-file>}"
identity="${2:?usage: restore-local.sh <backup.age> <identity-file>}"
age_bin="${AGE:-age}"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
project="$(sed -n 's/^project_id *= *"\(.*\)"/\1/p' "$root/supabase/config.toml")"
db="supabase_db_${project}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
"$age_bin" -d -i "$identity" "$file" | tar -xzf - -C "$work"

(cd "$root" && supabase db reset --local)

docker exec -i "$db" psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction \
  -c 'set session_replication_role = replica' -f - <"$work/data.sql"

docker exec -i "$db" psql -U postgres -d postgres -At -c "
  select 'auth.users', count(*) from auth.users
  union all select 'accounts', count(*) from public.accounts
  union all select 'categories', count(*) from public.categories
  union all select 'transactions', count(*) from public.transactions
  union all select 'budgets', count(*) from public.budgets
  union all select 'savings_goals', count(*) from public.savings_goals
  union all select 'loans', count(*) from public.loans"
