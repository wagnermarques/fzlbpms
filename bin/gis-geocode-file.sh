#!/bin/bash
# Geocode a CSV/XLSX file through the Karaf route `geocodificacao` (Task 10 of
# docs/features/gis-geocoding.md) and copy the result back.
#
#   ./bin/gis-geocode-file.sh enderecos.csv [output-dir]
#   ./bin/gis-geocode-file.sh enderecos.cascade.xlsx     # cascade mode (faster)
#
# The inbox/outbox belong to Karaf's user inside the container, so the file is
# streamed in as that user (written under a dot-name, which Camel ignores, then
# renamed). Results land in output-dir (default: next to the input):
#   <name>.geocoded.csv|xlsx, <name>.geocoded.resumo.json, or <name>.erro.txt
# Timeout: GEOCOD_WAIT_S (default 3600 s). A cold file needs about 1-2 s per row
# in compare mode (Nominatim is limited to 1 request per second).
set -euo pipefail

CONTAINER="${FZL_KARAF_CONTAINER_NAME:-fzl-karaf-camel-integration}"
INBOX=/opt/karaf/input_data/geocodificacao/inbox
OUTBOX=/opt/karaf/output_data/geocodificacao/outbox
WAIT_S="${GEOCOD_WAIT_S:-3600}"

if [ $# -lt 1 ] || [ ! -f "$1" ]; then
    echo "usage: $0 <file.csv|file.xlsx> [output-dir]" >&2
    exit 1
fi
src="$1"
name="$(basename "$src")"
case "${name,,}" in *.csv|*.xlsx) ;; *) echo "ERROR: only .csv or .xlsx" >&2; exit 1 ;; esac
outdir="${2:-$(dirname "$src")}"
base="${name%.*}"
ext="${name##*.}"; ext="${ext,,}"

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo "ERROR: container $CONTAINER is not running" >&2
    exit 1
fi

# drop results of a previous run of the same file, so we wait for the new one
docker exec -u appuser "$CONTAINER" sh -c "mkdir -p '$INBOX' && rm -f '$OUTBOX/$base.geocoded.$ext' '$OUTBOX/$base.geocoded.resumo.json' '$OUTBOX/$base.erro.txt'"
docker exec -i -u appuser "$CONTAINER" sh -c "cat > '$INBOX/.upload-$name' && mv '$INBOX/.upload-$name' '$INBOX/$name'" < "$src"
echo "sent $name to $CONTAINER:$INBOX; waiting (up to ${WAIT_S}s)..."

start=$(date +%s)
while :; do
    if docker exec "$CONTAINER" test -f "$OUTBOX/$base.erro.txt"; then
        docker exec "$CONTAINER" cat "$OUTBOX/$base.erro.txt" | tee "$outdir/$base.erro.txt" >&2
        exit 1
    fi
    if docker exec "$CONTAINER" test -f "$OUTBOX/$base.geocoded.resumo.json"; then
        break
    fi
    if [ $(( $(date +%s) - start )) -ge "$WAIT_S" ]; then
        echo "ERROR: no result after ${WAIT_S}s; see ./bin/tail-karaf-log.sh" >&2
        exit 1
    fi
    sleep 3
done
for f in "$base.geocoded.$ext" "$base.geocoded.resumo.json"; do
    docker exec "$CONTAINER" cat "$OUTBOX/$f" > "$outdir/$f"
    echo "wrote $outdir/$f"
done
echo "done in $(( $(date +%s) - start ))s"
