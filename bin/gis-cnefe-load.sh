#!/bin/bash
# Load one state of CNEFE 2022 (IBGE) into fzl-gis's database.
#
#   ./bin/gis-cnefe-load.sh SP            # download if needed, then load
#   ./bin/gis-cnefe-load.sh status        # show loaded states and table size
#
# The zip is kept in containers/fzl-gis/data/ (gitignored), so reloading does
# not download again. SP: ~1.1 GB zip, ~23M rows -> ~13M addresses.
# Needs the gis stack running: ./bin/run-stack.sh <domain> gis
set -euo pipefail

CONTAINER="${FZL_GIS_CONTAINER:-fzl-gis}"

if [ $# -ne 1 ]; then
    echo "usage: $0 <UF>|status   (e.g. $0 SP)" >&2
    exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo "ERROR: container $CONTAINER is not running. Start it with ./bin/run-stack.sh <domain> gis" >&2
    exit 1
fi

if [ "$1" = "status" ]; then
    exec docker exec -u gis "$CONTAINER" python -m app.cli cnefe status
fi
exec docker exec -u gis "$CONTAINER" python -m app.cli cnefe load --uf "$1"
