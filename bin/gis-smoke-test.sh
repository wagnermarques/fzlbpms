#!/bin/bash
# End-to-end smoke test of the running fzl-gis service (docs/features/gis-geocoding.md, Task 9).
#
#   ./bin/gis-smoke-test.sh              # sample file samples/enderecos-sp-exemplo.csv
#   ./bin/gis-smoke-test.sh --strict     # also fail when BrasilAPI/Nominatim are down
#   ./bin/gis-smoke-test.sh --keep-run   # keep the smoke run in the database
#
# Needs the gis stack running and CNEFE SP loaded (./bin/gis-cnefe-load.sh SP).
# Uses the real BrasilAPI, ViaCEP and Nominatim (about 30 requests, cached after
# the first run). Exit code: 0 pass, 1 failed check, 2 service unreachable.
set -euo pipefail

CONTAINER="${FZL_GIS_CONTAINER:-fzl-gis}"

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo "ERROR: container $CONTAINER is not running. Start it with ./bin/run-stack.sh <domain> gis" >&2
    exit 2
fi
exec docker exec -u gis "$CONTAINER" python -m app.smoke "$@"
