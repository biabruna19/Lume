#!/usr/bin/env bash
# Roda as migrations + testes de RLS num banco PostgreSQL descartável.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
DB=lume_rls_test_$$
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f 00-supabase-shim.sql
for f in ../migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -qAt -v ON_ERROR_STOP=1 -d "$DB" -f rls.test.sql 2>&1 | grep -E 'ok:|FALHOU|ERROR' | sed -E 's/^.*NOTICE: +/  /'
test "${PIPESTATUS[0]}" -eq 0
echo "Todos os testes de RLS passaram."
