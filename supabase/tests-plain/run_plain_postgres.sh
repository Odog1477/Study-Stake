#!/usr/bin/env bash
# Runs the migration + tests against a throwaway database on a plain Postgres.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests-plain/run_plain_postgres.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=studystake_test
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests-plain/prelude_plain_postgres.sql
for f in migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -v ON_ERROR_STOP=1 -d "$DB" -f tests-plain/session_logic_test.sql 2>&1 | grep -v '^$'
