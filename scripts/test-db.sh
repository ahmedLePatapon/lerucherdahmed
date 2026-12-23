#!/bin/sh
# Lance les tests de la base contre le Supabase local (démarré par `npm run db:start`).
set -eu

eval "$(npx supabase status -o env)"

SUPABASE_TEST_URL="$API_URL" \
SUPABASE_TEST_SECRET_KEY="$SECRET_KEY" \
SUPABASE_TEST_ANON_KEY="$PUBLISHABLE_KEY" \
VITEST_DB=1 \
npx vitest run
