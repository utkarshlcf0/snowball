#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
if [[ ! -e .env ]]; then
  secret=$(node -p "require('node:crypto').randomBytes(24).toString('hex')")
  printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgresql://snowball:%s@127.0.0.1:5433/snowball\n' "$secret" "$secret" > .env
fi
if [[ ! -x .tools/node_modules/.bin/node || ! -x .tools/node_modules/.bin/pnpm ]]; then
  npm install --prefix .tools --no-audit --no-fund node@24 pnpm@10.28.2
fi
export PATH="$PWD/.tools/node_modules/.bin:$PATH"
node --version
pnpm --version
pnpm install
pnpm typecheck
pnpm check:expo
if docker info >/dev/null 2>&1; then
  docker compose up -d --wait
  pnpm check:db
else
  echo "Docker unavailable to this user. Follow README.md to start PostgreSQL."
fi
