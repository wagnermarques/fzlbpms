"""Shared Postgres connection pool for the service (autocommit connections)."""
from __future__ import annotations

import threading

from psycopg.conninfo import make_conninfo
from psycopg_pool import ConnectionPool

from app.config import Settings, load_settings

_lock = threading.Lock()
_pool: ConnectionPool | None = None


def get_pool(cfg: Settings | None = None) -> ConnectionPool:
    global _pool
    with _lock:
        if _pool is None:
            cfg = cfg or load_settings()
            _pool = ConnectionPool(
                make_conninfo(**cfg.conninfo()),
                min_size=1,
                max_size=8,
                kwargs={"autocommit": True},
                open=True,
                name="fzl-gis",
            )
        return _pool


def close_pool() -> None:
    global _pool
    with _lock:
        if _pool is not None:
            _pool.close()
            _pool = None
