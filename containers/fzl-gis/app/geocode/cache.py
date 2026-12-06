"""Per-provider cache in `geocode_cache` (address_key + provider).

Only the external services are cached (BrasilAPI, Nominatim, and ViaCEP
lookups by CEP): their usage policies ask for it, and it makes re-runs of a
file almost free. CNEFE is local and would go stale after a reload, so it is
not cached. Transient statuses (unavailable/error/disabled) are never stored,
so a later run retries them.
"""
from __future__ import annotations

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from app.geocode.normalize import NormalizedAddress
from app.geocode.types import TRANSIENT, GeoResult


def cache_get(pool: ConnectionPool, key: str, provider: str) -> GeoResult | None:
    with pool.connection() as conn:
        row = conn.execute(
            "SELECT status, lat, lon, precision, score, matched_address, raw "
            "FROM geocode_cache WHERE address_key = %s AND provider = %s", (key, provider)).fetchone()
    if not row:
        return None
    status, lat, lon, precision, score, matched, raw = row
    return GeoResult(provider, status, lat, lon, precision, score, matched, raw or {}, from_cache=True)


def cache_put(pool: ConnectionPool, key: str, result: GeoResult) -> None:
    if result.status in TRANSIENT:
        return
    with pool.connection() as conn:
        conn.execute(
            "INSERT INTO geocode_cache (address_key, provider, status, lat, lon, precision, score, "
            "matched_address, raw) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) "
            "ON CONFLICT (address_key, provider) DO UPDATE SET status = EXCLUDED.status, "
            "lat = EXCLUDED.lat, lon = EXCLUDED.lon, precision = EXCLUDED.precision, "
            "score = EXCLUDED.score, matched_address = EXCLUDED.matched_address, raw = EXCLUDED.raw, "
            "created_at = now()",
            (key, result.provider, result.status, result.lat, result.lon, result.precision,
             result.score, result.matched_address, Jsonb(result.raw or {})),
        )


class CachedProvider:
    """Wraps a provider: answer from the cache when possible, store new answers."""

    def __init__(self, provider, pool: ConnectionPool):
        self.provider = provider
        self.pool = pool
        self.name = provider.name

    def geocode(self, addr: NormalizedAddress) -> GeoResult:
        if getattr(self.provider, "enabled", True) is False:
            return self.provider.geocode(addr)  # 'disabled' — never cached
        key = addr.address_key
        hit = cache_get(self.pool, key, self.name)
        if hit is not None:
            return hit
        result = self.provider.geocode(addr)
        cache_put(self.pool, key, result)
        return result
