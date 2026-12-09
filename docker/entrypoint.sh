#!/bin/sh
set -eu

if [ -z "${AUTH_SECRET:-}" ] || [ "${#AUTH_SECRET}" -lt 32 ]; then
  echo "AUTH_SECRET 至少需要 32 个字符。先在 .env 里设置，再重新启动。" >&2
  exit 1
fi

cd /app
/opt/prisma-cli/node_modules/.bin/prisma migrate deploy
exec node server.js
