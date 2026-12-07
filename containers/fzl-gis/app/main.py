"""fzl-gis HTTP API (FastAPI). All routes live under /gis/api."""
from __future__ import annotations

from contextlib import asynccontextmanager

import psycopg
from fastapi import APIRouter, FastAPI
from fastapi.responses import JSONResponse

from app import __version__
from app.api import geocode as geocode_api
from app.api import tabular as tabular_api
from app.config import load_settings
from app.db import close_pool

settings = load_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    close_pool()


app = FastAPI(
    title="fzl-gis",
    version=__version__,
    docs_url="/gis/api/docs",
    openapi_url="/gis/api/openapi.json",
    redoc_url=None,
    lifespan=lifespan,
)
api = APIRouter(prefix="/gis/api")


def db_status() -> dict:
    """Cheap DB check used by the health endpoint and the Docker HEALTHCHECK."""
    try:
        with psycopg.connect(**settings.conninfo()) as conn:
            postgis = conn.execute(
                "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis')"
            ).fetchone()[0]
            migrations = [r[0] for r in conn.execute("SELECT name FROM schema_migrations ORDER BY version")]
        return {"ok": True, "postgis": postgis, "migrations": migrations}
    except psycopg.Error as exc:
        return {"ok": False, "error": exc.__class__.__name__}


@api.get("/health")
def health() -> JSONResponse:
    db = db_status()
    body = {
        "service": "fzl-gis",
        "version": __version__,
        "status": "ok" if db["ok"] else "degraded",
        "db": db,
        "providers": {
            "cnefe": True,
            "brasilapi": settings.brasilapi_enabled,
            "nominatim": settings.nominatim_enabled,
            "viacep_enrichment": settings.viacep_enabled,
        },
    }
    return JSONResponse(body, status_code=200 if db["ok"] else 503)


api.include_router(geocode_api.router)
api.include_router(tabular_api.router)
app.include_router(api)
