#!/bin/sh
# Installs dependencies into the container-owned node_modules volume only when
# package-lock.json changes. This keeps `docker compose up` self-healing after a
# dependency is added, without the anonymous-volume staleness problem.
set -eu

LOCK=/app/package-lock.json
STAMP=/app/node_modules/.package-lock.sha256
CURRENT=$(sha256sum "$LOCK" | cut -d' ' -f1)
STORED=$(cat "$STAMP" 2>/dev/null || echo "")

if [ "$CURRENT" != "$STORED" ]; then
  echo "[dev] package-lock.json changed -> npm ci"
  npm ci
  printf '%s' "$CURRENT" > "$STAMP"
fi

exec "$@"
