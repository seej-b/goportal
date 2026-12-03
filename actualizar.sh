#!/bin/sh
# GoPortal — update in one command (git pull + rebuild + restart, volume preserved)
# Usage: ./actualizar.sh
set -e

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
cd "$SCRIPT_DIR"

IMAGE="goportal"
CONTAINER="goportal-app"
VOLUME="goportal-data"

echo "[deploy] Project: $SCRIPT_DIR"

if [ -d .git ]; then
  echo "[deploy] git pull..."
  git pull --ff-only
else
  echo "[deploy] Not a git repo, skipping git pull."
fi

if [ ! -f .env ]; then
  echo "[deploy] ERROR: missing .env (copy from .env.example)." >&2
  exit 1
fi

echo "[deploy] Building image $IMAGE..."
docker build -t "$IMAGE" .

if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "[deploy] Stopping and removing previous container..."
  docker stop "$CONTAINER" >/dev/null
  docker rm "$CONTAINER" >/dev/null
fi

echo "[deploy] Starting container $CONTAINER..."
docker run -d \
  --name "$CONTAINER" \
  --restart always \
  -p 8090:8090 \
  --env-file ./.env \
  -v "$VOLUME":/app/backend/data \
  "$IMAGE"

echo "[deploy] Waiting for boot..."
sleep 10
docker ps --filter "name=$CONTAINER" --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
echo "[deploy] Recent logs:"
docker logs "$CONTAINER" 2>&1 | tail -15
echo "[deploy] Ready. Try: curl http://localhost:8090/health"
