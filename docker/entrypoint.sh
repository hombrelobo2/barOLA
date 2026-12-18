#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Prepara la carpeta de datos y arranca la app con el usuario PUID:PGID (no como root).
set -e
DATA="${BAROLA_DATA:-/data}"
PUID="${PUID:-1000}"
PGID="${PGID:-1000}"
mkdir -p "$DATA"
if [ "$(id -u)" = "0" ]; then
  [ "$(stat -c %u "$DATA")" != "$PUID" ] && chown -R "$PUID:$PGID" "$DATA"
  export HOME=/tmp   # gunicorn guarda su socket de control en $HOME
  exec setpriv --reuid="$PUID" --regid="$PGID" --clear-groups "$@"
fi
exec "$@"
