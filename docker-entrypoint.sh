#!/bin/sh
# Prepares the data volume and drops root, so files on a bind mount stay owned
# by the user who runs the container (PUID/PGID, as self-hosted images usually do).
set -e

DATA_DIR="${OK_DATA_DIR:-/data}"
mkdir -p "$DATA_DIR/media"

if [ "$(id -u)" = "0" ]; then
  PUID="${PUID:-1000}"
  PGID="${PGID:-1000}"
  chown -R "$PUID:$PGID" "$DATA_DIR" 2>/dev/null || \
    echo "[open-kitchen] could not chown $DATA_DIR – continuing, the volume may be read-only for the app"
  exec setpriv --reuid "$PUID" --regid "$PGID" --init-groups "$@"
fi

exec "$@"
