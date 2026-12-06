"""Small geometry helpers (no PostGIS needed, §1.5 #9)."""
from __future__ import annotations

import math
import statistics

EARTH_RADIUS_M = 6_371_008.8


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in metres."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def median_point(points: list[tuple[float, float]]) -> tuple[float, float]:
    """Per-axis median: robust to stray points (same idea as cnefe_cep)."""
    return statistics.median(p[0] for p in points), statistics.median(p[1] for p in points)


def spread_m(points: list[tuple[float, float]]) -> float:
    """Largest distance from the median point (0 for one point)."""
    if len(points) < 2:
        return 0.0
    c = median_point(points)
    return max(haversine_m(c[0], c[1], p[0], p[1]) for p in points)
