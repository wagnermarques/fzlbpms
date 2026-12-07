# PostgreSQL 16 with PostGIS, from the official PostGIS image (built on
# postgres:16-alpine, so the existing data volume stays compatible).
# Do not 'apk add postgis' on postgres:16-alpine: Alpine's package is built
# for its own postgresql18 and the PG16 server never sees it
# (docs/features/gis-geocoding.md, §1.5 #9).
FROM postgis/postgis:16-3.5-alpine

# Locale pt_BR (also passed to initdb via POSTGRES_INITDB_ARGS in docker-compose.yml)
ENV LANG pt_BR.UTF-8
ENV LC_ALL pt_BR.UTF-8

# Note: docker-compose.yml mounts init-scripts/ over /docker-entrypoint-initdb.d,
# which hides the image's own 10_postgis.sh. Harmless: those scripts only run on
# an empty volume, and each database enables PostGIS itself when it needs it
# (fzl-gis does so at startup).

EXPOSE 5432
