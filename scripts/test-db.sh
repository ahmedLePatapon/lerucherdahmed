#!/bin/sh
# Lance les tests contre le Supabase local (démarré par `npm run db:start`) :
#   sh scripts/test-db.sh       tests de la base (Vitest)
#   sh scripts/test-db.sh e2e   tests de bout en bout du site branché sur la base
#                               (après `npm run build`)
set -eu

eval "$(npx supabase status -o env)"

export SUPABASE_TEST_URL="$API_URL"
export SUPABASE_TEST_SECRET_KEY="$SECRET_KEY"
export SUPABASE_TEST_ANON_KEY="$PUBLISHABLE_KEY"

if [ "${1:-}" = "e2e" ]; then
    npx playwright test --project=desktop
else
    VITEST_DB=1 npx vitest run
fi
