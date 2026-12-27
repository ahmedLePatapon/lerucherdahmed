#!/bin/sh
# Données de démonstration dans le Supabase local (démarré par `npm run db:start`) :
#   sh scripts/demo.sh              ajoute des miels, des marchés et des commandes de démo
#   sh scripts/demo.sh --supprimer  les retire
set -eu

eval "$(npx supabase status -o env)"

SUPABASE_TEST_URL="$API_URL" SUPABASE_TEST_SECRET_KEY="$SECRET_KEY" npx tsx scripts/demo-seed.ts "$@"
