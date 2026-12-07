"""Comparison of the providers' answers for one row: distances and a `best` pick.

Computed on the server so every client (Camel, the comparison view, a person
calling the API) gets the same numbers.

`best` rule: among the `ok` answers, the finest precision wins
(numero > numero_aproximado > logradouro > cep > bairro > municipio), then
the higher score, then the provider order cnefe > nominatim > brasilapi
(CNEFE is the official register; BrasilAPI is at most CEP level).
`confirmado_por` lists the other providers whose point is within
CONFIRM_RADIUS_M of the best one; `divergente` flags a fine answer (CEP level
or better) more than DIVERGENT_M away, the rows worth a human look.
"""
from __future__ import annotations

from itertools import combinations

from app.geocode.geo import haversine_m
from app.geocode.types import GeoResult, precision_rank

PROVIDER_ORDER = ["cnefe", "brasilapi", "nominatim"]   # cascade order (§1.4)
BEST_TIEBREAK = ["cnefe", "nominatim", "brasilapi"]
CONFIRM_RADIUS_M = 300
DIVERGENT_M = 1000


def pairwise_distances(results: dict[str, GeoResult]) -> dict[str, int]:
    ok = [p for p in PROVIDER_ORDER if p in results and results[p].ok]
    return {f"{a}-{b}": round(haversine_m(results[a].lat, results[a].lon, results[b].lat, results[b].lon))
            for a, b in combinations(ok, 2)}


def pick_best(results: dict[str, GeoResult]) -> dict | None:
    ok = [r for r in results.values() if r.ok]
    if not ok:
        return None
    best = min(ok, key=lambda r: (precision_rank(r.precision), -(r.score or 0),
                                  BEST_TIEBREAK.index(r.provider) if r.provider in BEST_TIEBREAK else 99))
    confirmed, divergent = [], []
    for r in ok:
        if r is best:
            continue
        d = haversine_m(best.lat, best.lon, r.lat, r.lon)
        if d <= CONFIRM_RADIUS_M:
            confirmed.append(r.provider)
        elif d > DIVERGENT_M and precision_rank(r.precision) <= precision_rank("cep"):
            divergent.append(r.provider)
    return {
        "provider": best.provider, "lat": best.lat, "lon": best.lon,
        "precision": best.precision, "score": best.score,
        "matched_address": best.matched_address,
        "confirmado_por": sorted(confirmed), "divergente": sorted(divergent),
    }
