"""Result storage: runs and per-provider results, the base of the comparison."""
from __future__ import annotations

import uuid

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from app.geocode.types import GeoResult

STORED_PROVIDERS = {"cnefe", "brasilapi", "nominatim"}


def create_run(pool: ConnectionPool, source_name: str | None, mode: str, row_count: int | None) -> uuid.UUID:
    with pool.connection() as conn:
        return conn.execute(
            "INSERT INTO geocode_run (source_name, mode, row_count) VALUES (%s, %s, %s) RETURNING id",
            (source_name, mode, row_count)).fetchone()[0]


def finish_run(pool: ConnectionPool, run_id: uuid.UUID) -> None:
    with pool.connection() as conn:
        conn.execute("UPDATE geocode_run SET finished_at = now() WHERE id = %s", (run_id,))


def run_exists(pool: ConnectionPool, run_id: uuid.UUID) -> bool:
    with pool.connection() as conn:
        return conn.execute("SELECT 1 FROM geocode_run WHERE id = %s", (run_id,)).fetchone() is not None


def save_results(pool: ConnectionPool, run_id: uuid.UUID, row_ref: int, address_input: dict,
                 address_key: str, results: list[GeoResult]) -> None:
    """One row per provider; re-sending the same row replaces its results."""
    with pool.connection() as conn, conn.transaction():
        for r in results:
            if r.provider not in STORED_PROVIDERS:
                continue
            conn.execute(
                "INSERT INTO geocode_result (run_id, row_ref, address_input, address_key, provider, "
                "status, lat, lon, precision, score, matched_address, from_cache) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                "ON CONFLICT (run_id, row_ref, provider) DO UPDATE SET address_input = EXCLUDED.address_input, "
                "address_key = EXCLUDED.address_key, status = EXCLUDED.status, lat = EXCLUDED.lat, "
                "lon = EXCLUDED.lon, precision = EXCLUDED.precision, score = EXCLUDED.score, "
                "matched_address = EXCLUDED.matched_address, from_cache = EXCLUDED.from_cache, "
                "created_at = now()",
                (run_id, row_ref, Jsonb(address_input), address_key, r.provider, r.status, r.lat, r.lon,
                 r.precision, r.score, r.matched_address, r.from_cache),
            )


def run_summary(pool: ConnectionPool, run_id: uuid.UUID) -> dict | None:
    with pool.connection() as conn:
        run = conn.execute(
            "SELECT id, source_name, mode, row_count, created_at, finished_at FROM geocode_run WHERE id = %s",
            (run_id,)).fetchone()
        if not run:
            return None
        rows = conn.execute("SELECT count(DISTINCT row_ref) FROM geocode_result WHERE run_id = %s",
                            (run_id,)).fetchone()[0]
        by = conn.execute(
            "SELECT provider, status, coalesce(precision, '-'), count(*) FROM geocode_result "
            "WHERE run_id = %s GROUP BY 1, 2, 3 ORDER BY 1, 2, 3", (run_id,)).fetchall()
    providers: dict = {}
    for prov, status, precision, n in by:
        p = providers.setdefault(prov, {"status": {}, "precision": {}})
        p["status"][status] = p["status"].get(status, 0) + n
        if precision != "-":
            p["precision"][precision] = p["precision"].get(precision, 0) + n
    return {
        "run_id": str(run[0]), "source_name": run[1], "mode": run[2], "row_count": run[3],
        "created_at": run[4].isoformat(), "finished_at": run[5].isoformat() if run[5] else None,
        "rows_saved": rows, "providers": providers,
    }
