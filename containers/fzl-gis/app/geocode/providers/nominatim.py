"""Nominatim (OpenStreetMap public API) provider.

Usage policy: at most 1 request/second, identifying User-Agent, cache results,
no heavy bulk use. Enforced here with a process-wide limiter (1.1 s) and the
per-provider cache (app/geocode/cache.py).

Strategy (Task 1 findings): a structured query (street = "<number> <street>",
city, state, countrycodes=br) first; if nothing is found and there is a CEP, a
postal-code query. Precision comes from `place_rank` (30 = building/house),
downgraded when the returned house number is not the one asked for.
"""
from __future__ import annotations

import httpx

from app.geocode.normalize import UF_NAMES, NormalizedAddress
from app.geocode.providers.http import make_client, to_float
from app.geocode.ratelimit import MinIntervalLimiter
from app.geocode.types import DISABLED, ERROR, NOT_FOUND, OK, UNAVAILABLE, GeoResult

URL = "https://nominatim.openstreetmap.org/search"
NAME = "nominatim"
UF_TO_NAME = {sigla: nome.title() for nome, sigla in UF_NAMES.items()}

# One limiter per process, shared by every instance and thread.
NOMINATIM_LIMITER = MinIntervalLimiter(1.1)

SCORES = {"numero": 0.9, "logradouro": 0.7, "cep": 0.5, "bairro": 0.4, "municipio": 0.2}


def precision_from(item: dict, numero: int | None) -> str:
    rank = int(item.get("place_rank") or 0)
    if item.get("type") == "postcode" or item.get("addresstype") == "postcode":
        return "cep"
    if rank >= 30:
        house = str((item.get("address") or {}).get("house_number") or "").strip()
        if numero is not None and house and house.split()[0].split("-")[0] != str(numero):
            return "logradouro"  # a building on the street, but not our number
        return "numero" if numero is not None else "logradouro"
    if rank >= 26:
        return "logradouro"
    if rank >= 21:
        return "bairro"
    return "municipio"


class NominatimProvider:
    name = NAME

    def __init__(self, enabled: bool = True, user_agent: str | None = None,
                 client: httpx.Client | None = None, limiter: MinIntervalLimiter | None = None):
        self.enabled = enabled
        self.client = client or make_client(user_agent)
        self.limiter = limiter or NOMINATIM_LIMITER

    def _search(self, params: dict) -> tuple[list | None, GeoResult | None]:
        base = {"format": "jsonv2", "countrycodes": "br", "addressdetails": 1, "limit": 1}
        self.limiter.wait()
        try:
            resp = self.client.get(URL, params={**base, **params})
        except httpx.HTTPError as exc:
            return None, GeoResult(NAME, UNAVAILABLE, raw={"reason": exc.__class__.__name__})
        if resp.status_code in (429, 503) or resp.status_code >= 500:
            return None, GeoResult(NAME, UNAVAILABLE, raw={"http_status": resp.status_code})
        if resp.status_code != 200:
            return None, GeoResult(NAME, ERROR, raw={"http_status": resp.status_code, "text": resp.text[:300]})
        try:
            data = resp.json()
        except ValueError:
            return None, GeoResult(NAME, ERROR, raw={"text": resp.text[:300]})
        return (data if isinstance(data, list) else []), None

    def queries(self, addr: NormalizedAddress) -> list[tuple[str, dict]]:
        out: list[tuple[str, dict]] = []
        state = UF_TO_NAME.get(addr.uf or "", None)
        if addr.street_text and (addr.municipio or addr.cep):
            street = f"{addr.numero} {addr.street_text}" if addr.numero is not None else addr.street_text
            q = {"street": street}
            if addr.municipio:
                q["city"] = addr.municipio
            if state:
                q["state"] = state
            if not addr.municipio and addr.cep:
                q["postalcode"] = f"{addr.cep[:5]}-{addr.cep[5:]}"
            out.append(("estruturada", q))
        if addr.cep:
            out.append(("cep", {"postalcode": f"{addr.cep[:5]}-{addr.cep[5:]}", "country": "Brasil"}))
        return out

    def geocode(self, addr: NormalizedAddress) -> GeoResult:
        if not self.enabled:
            return GeoResult(NAME, DISABLED)
        tried = []
        for label, params in self.queries(addr):
            items, failure = self._search(params)
            if failure:
                failure.raw["tried"] = tried + [label]
                return failure
            tried.append(label)
            if items:
                return self.to_result(items[0], addr.numero, label)
        return GeoResult(NAME, NOT_FOUND, raw={"tried": tried} if tried else {"reason": "sem_logradouro_nem_cep"})

    @staticmethod
    def to_result(item: dict, numero: int | None, query: str) -> GeoResult:
        lat, lon = to_float(item.get("lat")), to_float(item.get("lon"))
        if lat is None or lon is None:
            return GeoResult(NAME, ERROR, raw={"query": query, "item": item})
        precision = precision_from(item, numero)
        return GeoResult(
            NAME, OK, lat=lat, lon=lon, precision=precision, score=SCORES[precision],
            matched_address=item.get("display_name"),
            raw={"query": query, "place_rank": item.get("place_rank"), "type": item.get("type"),
                 "category": item.get("category"), "osm_type": item.get("osm_type"),
                 "osm_id": item.get("osm_id"), "address": item.get("address")},
        )
