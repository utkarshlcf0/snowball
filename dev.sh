#!/usr/bin/env bash
set -eu

# Keep Expo in the foreground so its QR code and keyboard shortcuts work.
setsid pnpm dev:api &
api_pid=$!
trap 'kill -TERM -- "-$api_pid" 2>/dev/null || true' EXIT
pnpm dev:mobile
