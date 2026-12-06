"""Shared HTTP client settings for the external providers."""
from __future__ import annotations

import httpx

from app import __version__

TIMEOUT = httpx.Timeout(15.0, connect=5.0)


def make_client(user_agent: str | None = None) -> httpx.Client:
    return httpx.Client(
        timeout=TIMEOUT,
        follow_redirects=True,
        headers={"User-Agent": user_agent or f"fzlbpms-gis/{__version__}", "Accept": "application/json"},
    )


def to_float(value) -> float | None:
    """APIs send coordinates as strings ('-23.59'); '' / None / garbage -> None."""
    try:
        f = float(value)
    except (TypeError, ValueError):
        return None
    return f if f == f else None  # NaN guard
