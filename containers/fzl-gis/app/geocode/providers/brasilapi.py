"""BrasilAPI CEP v2 provider: postal-code level coordinates.

Task 1 findings (2026-12-06): BrasilAPI takes coordinates only from OpenCEP,
which was suspended, and often fails with `CepPromiseError` / `service_error`
when its upstreams are unreachable. Coordinates come as strings and
`location.coordinates` may be `{}`. Each case gets its own status, so the
comparison can tell "no coordinates" from "service down".

Task 7 finding (2026-12-06, live): OpenCEP now answers with the *city's
reference point* instead of the CEP's: every São Paulo CEP tested returned
(-23.5475, -46.63611), Campinas (-22.90556, -47.06083), Santos
(-23.96083, -46.33361). These points have <= 5 decimals (converted from
degrees/minutes/seconds), while the genuine CEP point seen in Task 1 had 7
(-23.5941962). Such answers are labelled precision `municipio` (score 0.2,
raw `provavel_centro_municipio`) so they are not mistaken for CEP precision.
"""
from __future__ import annotations

import httpx

from app.geocode.normalize import NormalizedAddress
from app.geocode.providers.http import make_client, to_float
from app.geocode.ratelimit import MinIntervalLimiter
from app.geocode.types import (DISABLED, ERROR, NO_COORDINATES, NOT_FOUND, OK, UNAVAILABLE,
                               GeoResult)

URL = "https://brasilapi.com.br/api/cep/v2/{cep}"
NAME = "brasilapi"


class BrasilApiProvider:
    name = NAME

    def __init__(self, enabled: bool = True, client: httpx.Client | None = None,
                 limiter: MinIntervalLimiter | None = None):
        self.enabled = enabled
        self.client = client or make_client()
        # No published limit; stay polite (about 3 requests/s).
        self.limiter = limiter or MinIntervalLimiter(0.34)

    def geocode(self, addr: NormalizedAddress) -> GeoResult:
        if not self.enabled:
            return GeoResult(NAME, DISABLED)
        if not addr.cep:
            return GeoResult(NAME, NOT_FOUND, raw={"reason": "sem_cep"})
        self.limiter.wait()
        try:
            resp = self.client.get(URL.format(cep=addr.cep))
        except httpx.HTTPError as exc:
            return GeoResult(NAME, UNAVAILABLE, raw={"reason": exc.__class__.__name__})
        try:
            body = resp.json()
        except ValueError:
            body = {"text": resp.text[:300]}
        return self.parse(resp.status_code, body)

    @staticmethod
    def parse(status_code: int, body: dict) -> GeoResult:
        if status_code == 404:
            return GeoResult(NAME, NOT_FOUND, raw=body)
        if status_code == 429 or status_code >= 500 or body.get("type") == "service_error":
            return GeoResult(NAME, UNAVAILABLE, raw=body)
        if status_code != 200:
            return GeoResult(NAME, ERROR, raw={"http_status": status_code, **body})
        coords = ((body.get("location") or {}).get("coordinates") or {})
        lat, lon = to_float(coords.get("latitude")), to_float(coords.get("longitude"))
        matched = ", ".join(x for x in (body.get("street"), body.get("neighborhood"), body.get("city"),
                                        body.get("state"), body.get("cep")) if x)
        if lat is None or lon is None:
            return GeoResult(NAME, NO_COORDINATES, matched_address=matched or None, raw=body)
        if _decimals(coords.get("latitude")) <= 5 and _decimals(coords.get("longitude")) <= 5:
            return GeoResult(NAME, OK, lat=lat, lon=lon, precision="municipio", score=0.2,
                             matched_address=matched or None, raw={**body, "provavel_centro_municipio": True})
        return GeoResult(NAME, OK, lat=lat, lon=lon, precision="cep", score=0.5,
                         matched_address=matched or None, raw=body)


def _decimals(value) -> int:
    s = str(value or "").strip()
    return len(s.split(".", 1)[1]) if "." in s else 0
