#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true)" != "$(<.nvmrc)" ]]; then
  echo "Run 'nvm install' from the Snowball root to activate Node $(<.nvmrc)." >&2
  exit 1
fi
if ! command -v pnpm >/dev/null; then
  echo "Run 'npm install -g $(node -p 'require("./package.json").packageManager')' first." >&2
  exit 1
fi
node --version
pnpm --version

umask 077
if [[ ! -e .env ]]; then
  secret=$(node -p "require('node:crypto').randomBytes(24).toString('hex')")
  printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgresql://snowball:%s@127.0.0.1:5433/snowball\n' "$secret" "$secret" > .env
fi
pnpm install --frozen-lockfile
pnpm --filter @snowball/api exec prisma generate
pnpm check
pnpm check:expo
if docker info >/dev/null 2>&1; then
  docker compose up -d --wait
  pnpm check:db
else
  echo "Docker unavailable to this user. Follow README.md to start PostgreSQL."
fi
