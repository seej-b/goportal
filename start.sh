#!/bin/sh
# GoPortal — Role-Based Corporate Workspace Launcher · single-container orchestration
set -e
echo "[start] Starting backend (Node :${PORT:-3000})..."
node /app/backend/server.js &
NODE_PID=$!
echo "[start] Starting NGINX (:8090)..."
nginx -g 'daemon off;' &
NGINX_PID=$!
term() { echo "[start] Stopping..."; kill "$NODE_PID" "$NGINX_PID" 2>/dev/null || true; wait; }
trap term TERM INT
wait -n "$NODE_PID" "$NGINX_PID"
STATUS=$?
echo "[start] One process exited (code $STATUS), stopping the rest..."
kill "$NODE_PID" "$NGINX_PID" 2>/dev/null || true
wait || true
exit "$STATUS"
