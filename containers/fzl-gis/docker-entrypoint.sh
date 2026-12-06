#!/bin/sh
# fzl-gis entrypoint: make sure the `fzlgis` database, role, extensions and
# schema exist in fzl-postgresql (idempotent: safe on every start), then hand
# over to the CMD (uvicorn).
set -eu

if [ -z "${FZL_GIS_DB_PASS:-}" ] || [ "${FZL_GIS_DB_PASS}" = "changeme" ]; then
    echo "[fzl-gis] ERROR: FZL_GIS_DB_PASS is empty or still 'changeme'." >&2
    echo "[fzl-gis]        Start the stack with ./bin/run-stack.sh <domain> gis (it generates one)," >&2
    echo "[fzl-gis]        or set FZL_GIS_DB_PASS in .env." >&2
    exit 1
fi

python -m app.provision

echo "[fzl-gis] starting: $*"
exec "$@"
