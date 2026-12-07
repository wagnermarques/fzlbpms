# fzl-gis — GIS services for fzlbpms (geocoding first; more GIS features later).
#
# Python 3 on Alpine. It uses the existing fzl-postgresql (database `fzlgis`,
# own role), which docker-entrypoint.sh creates/migrates idempotently on every
# start. Internal service: Karaf/Camel calls it at http://fzl-gis:8000/gis/api.
# See docs/features/gis-geocoding.md.
FROM python:3.13-alpine AS base

LABEL maintainer="wagnerdocri@gmail.com" \
      org.opencontainers.image.title="fzl-gis" \
      org.opencontainers.image.description="fzlbpms GIS service (geocoding: CNEFE, BrasilAPI CEP, Nominatim)"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    LANG=C.UTF-8

# postgresql-client: psql for debugging (docker exec fzl-gis psql ...).
# unzip: the CNEFE loader streams the IBGE zip files (Task 5).
# su-exec: the entrypoint starts as root only to fix ownership of the
# bind-mounted /data/cnefe (Docker creates it root-owned), then drops to `gis`.
RUN apk add --no-cache postgresql-client unzip su-exec

WORKDIR /opt/fzl-gis
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
COPY app ./app
COPY samples ./samples
RUN chmod 755 /usr/local/bin/docker-entrypoint.sh \
    && addgroup -S gis && adduser -S -G gis -h /opt/fzl-gis gis \
    && mkdir -p /data/cnefe && chown gis:gis /data/cnefe

# ---- test stage: `docker build --target test containers/fzl-gis` runs pytest.
FROM base AS test
COPY requirements-dev.txt .
RUN pip install -r requirements-dev.txt
COPY tests ./tests
RUN python -m pytest -q tests

# ---- runtime stage (default target).
FROM base AS runtime
# No USER here on purpose: docker-entrypoint.sh drops to `gis` via su-exec
# after fixing /data/cnefe ownership. Use `docker exec -u gis` for CLI runs.
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
    CMD wget -qO- http://127.0.0.1:8000/gis/api/health >/dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
