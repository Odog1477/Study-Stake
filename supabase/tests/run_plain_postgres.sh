#!/usr/bin/env bash
# Runs the migration + tests against a throwaway database on a plain Postgres.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run_plain_postgres.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=studystake_test
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/prelude_plain_postgres.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f migrations/20261130000000_init.sql
psql -v ON_ERROR_STOP=1 -d "$DB" -f tests/session_logic_test.sql 2>&1 | grep -v '^$'
