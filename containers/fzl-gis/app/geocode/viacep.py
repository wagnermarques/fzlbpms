"""ViaCEP enrichment (§1.5 #7): fill missing address parts from the CEP.

ViaCEP has no coordinates; it returns the official street, neighbourhood,
city and IBGE code for a postal code. It is used *before* geocoding, and only
fills what the row does not have. The user's own street is never replaced;
a generic city-wide CEP returns no street, so nothing is invented.
"""
from __future__ import annotations

import httpx

from app.geocode.normalize import NormalizedAddress, normalize
from app.geocode.providers.http import make_client
from app.geocode.ratelimit import MinIntervalLimiter
from app.geocode.types import ERROR, NOT_FOUND, OK, UNAVAILABLE

URL = "https://viacep.com.br/ws/{cep}/json/"
NAME = "viacep"


class ViaCep:
    def __init__(self, enabled: bool = True, client: httpx.Client | None = None,
                 limiter: MinIntervalLimiter | None = None):
        self.enabled = enabled
        self.client = client or make_client()
        self.limiter = limiter or MinIntervalLimiter(0.34)

    def lookup(self, cep: str) -> tuple[str, dict]:
        """-> (status, body)."""
        self.limiter.wait()
        try:
            resp = self.client.get(URL.format(cep=cep))
        except httpx.HTTPError as exc:
            return UNAVAILABLE, {"reason": exc.__class__.__name__}
        if resp.status_code == 429 or resp.status_code >= 500:
            return UNAVAILABLE, {"http_status": resp.status_code}
        if resp.status_code == 400:
            return NOT_FOUND, {"http_status": 400}
        try:
            body = resp.json()
        except ValueError:
            return ERROR, {"text": resp.text[:300]}
        if body.get("erro"):
            return NOT_FOUND, body
        return OK, body


def enrich(addr: NormalizedAddress, fields: dict, body: dict) -> tuple[NormalizedAddress, list[str]]:
    """Return a new address with missing parts filled from a ViaCEP body,
    and the list of fields that were filled."""
    filled: list[str] = []
    merged = {k: v for k, v in fields.items() if v is not None and str(v).strip() != ""}
    if not addr.nome and body.get("logradouro"):
        street = body["logradouro"]
        merged["logradouro"] = street
        if addr.numero is not None:
            merged["numero"] = f"{addr.numero}{addr.modificador or ''}"
        elif addr.sem_numero:
            merged["numero"] = "S/N"
        merged.pop("endereco", None)
        filled.append("logradouro")
    for key, src in (("bairro", "bairro"), ("municipio", "localidade"), ("uf", "uf")):
        if not getattr(addr, key) and body.get(src):
            merged[key] = body[src]
            filled.append(key)
    if not filled:
        return addr, []
    # A free-text `endereco` stays: normalize() parses it and the explicit
    # fields added above win over what it parses.
    merged["cep"] = addr.cep
    new = normalize(merged)
    new.warnings = sorted(set(new.warnings) | {"enriquecido_viacep"})
    return new, filled


def cached_lookup(viacep: ViaCep, pool, cep: str) -> tuple[str, dict, bool]:
    """ViaCEP lookup through geocode_cache (key 'cep:<cep>', provider 'viacep').
    -> (status, body, from_cache). Transient failures are not cached."""
    from app.geocode.cache import cache_get, cache_put
    from app.geocode.types import GeoResult

    key = f"cep:{cep}"
    hit = cache_get(pool, key, NAME)
    if hit is not None:
        return hit.status, hit.raw, True
    status, body = viacep.lookup(cep)
    cache_put(pool, key, GeoResult(NAME, status, raw=body))
    return status, body, False
