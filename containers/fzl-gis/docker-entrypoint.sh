#!/bin/sh
# fzl-gis entrypoint: make sure the `fzlgis` database, role, extensions and
# schema exist in fzl-postgresql (idempotent: safe on every start), then hand
# over to the CMD (uvicorn) as the unprivileged `gis` user.
set -eu

# Started as root: fix the bind-mounted data dir (Docker creates it root-owned
# on first run) and re-exec this script as `gis`. Nothing else runs as root.
if [ "$(id -u)" = "0" ]; then
    mkdir -p /data/cnefe
    chown gis:gis /data/cnefe
    exec su-exec gis "$0" "$@"
fi

if [ -z "${FZL_GIS_DB_PASS:-}" ] || [ "${FZL_GIS_DB_PASS}" = "changeme" ]; then
    echo "[fzl-gis] ERROR: FZL_GIS_DB_PASS is empty or still 'changeme'." >&2
    echo "[fzl-gis]        Start the stack with ./bin/run-stack.sh <domain> gis (it generates one)," >&2
    echo "[fzl-gis]        or set FZL_GIS_DB_PASS in .env." >&2
    exit 1
fi

python -m app.provision

echo "[fzl-gis] starting: $*"
exec "$@"
