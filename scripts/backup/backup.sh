#!/usr/bin/env bash
# Dumps the database and encrypts it with age (docs/SEGURIDAD.md §7).
#
#   scripts/backup/backup.sh <out-dir> [db-url]
#
# Without a db-url it dumps the LOCAL stack (`supabase start`), used to test the pipeline.
# Output: <out-dir>/finanzas-YYYY-MM-DD.tar.gz.age — the only file that leaves the runner.
# The plaintext dump never leaves <out-dir>/plain and is deleted before exiting.
# AGE selects the binary (age in CI; rage is a compatible implementation on Windows).
set -euo pipefail

out="${1:?usage: backup.sh <out-dir> [db-url]}"
url="${2:-}"
age_bin="${AGE:-age}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
recipients="$here/age-recipients.txt"

if ! grep -q '^age1' "$recipients"; then
  echo "::error::$recipients has no age public key yet (see scripts/backup/README.md)" >&2
  exit 1
fi

target=()
[ -n "$url" ] && target=(--remote="$url")

plain="$out/plain"
mkdir -p "$plain"
trap 'rm -rf "$plain"' EXIT

# Session/token tables are left out: they are useless after a restore and the most
# sensitive rows in auth. Users, identities and MFA factors are kept so login keeps working.
exclude=(
  -x auth.sessions -x auth.refresh_tokens -x auth.one_time_tokens -x auth.flow_state
  -x auth.mfa_challenges -x auth.mfa_amr_claims -x auth.audit_log_entries
  -x public.ingest_rate_limit
)

supabase db dump "${target[@]}" --role-only -f "$plain/roles.sql"
supabase db dump "${target[@]}" -f "$plain/schema.sql"
# Only the app's data (public) and its users (auth); Storage and internals are not used.
supabase db dump "${target[@]}" --data-only --use-copy -s public,auth "${exclude[@]}" -f "$plain/data.sql"

# A dump without the main tables is a broken backup: fail loudly instead of storing it.
for table in accounts categories transactions; do
  grep -q "^COPY \"public\".\"$table\"" "$plain/data.sql" || {
    echo "::error::data.sql has no public.$table section" >&2
    exit 1
  }
done
if grep -q '^COPY "auth"."refresh_tokens"' "$plain/data.sql"; then
  echo "::error::refresh tokens leaked into the dump" >&2
  exit 1
fi

name="finanzas-$(date -u +%Y-%m-%d).tar.gz.age"
tar -czf - -C "$plain" roles.sql schema.sql data.sql | "$age_bin" -R "$recipients" -o "$out/$name"
echo "$out/$name"
