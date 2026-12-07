"""Row geocoding: normalize -> ViaCEP enrichment -> providers (compare or
cascade) -> distances and best pick. No HTTP here; the API layer calls this.

compare (default, §1.5): every provider answers, so the three locations can be
    compared later.
cascade: CNEFE -> BrasilAPI -> Nominatim, stopping at the first `ok` answer
    whose precision is at least `min_precision` (default `logradouro`).
    Providers not reached are left out of the answer and of the storage.
"""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Callable, Protocol

from app.geocode.compare import PROVIDER_ORDER, pairwise_distances, pick_best
from app.geocode.normalize import NormalizedAddress, normalize
from app.geocode.types import ERROR, NOT_FOUND, GeoResult, precision_rank

log = logging.getLogger("fzl-gis.geocode")

MODES = ("compare", "cascade")
ROW_WORKERS = 4  # rows of a batch in parallel; Nominatim stays at 1 req/s (shared limiter)


class Provider(Protocol):
    name: str

    def geocode(self, addr: NormalizedAddress) -> GeoResult: ...


# (addr, fields) -> (addr, info): info like {"status": "ok", "filled": [...], "from_cache": bool}
Enricher = Callable[[NormalizedAddress, dict], tuple[NormalizedAddress, dict]]


@dataclass
class RowOutcome:
    ref: int | None
    fields: dict
    addr: NormalizedAddress
    results: dict[str, GeoResult]
    enrichment: dict | None = None
    best: dict | None = None
    distances_m: dict[str, int] = field(default_factory=dict)

    def as_dict(self, include_raw: bool = False) -> dict:
        return {
            "ref": self.ref,
            "address_key": self.addr.address_key,
            "normalized": self.addr.as_dict(),
            "enrichment": self.enrichment,
            "results": {p: r.as_dict(with_raw=include_raw) for p, r in self.results.items()},
            "distances_m": self.distances_m,
            "best": self.best,
        }


class Geocoder:
    def __init__(self, providers: dict[str, Provider], enricher: Enricher | None = None):
        self.providers = providers
        self.enricher = enricher

    def _call(self, provider: Provider, addr: NormalizedAddress) -> GeoResult:
        try:
            return provider.geocode(addr)
        except Exception as exc:  # one provider's bug must not fail the batch
            log.exception("provider %s failed", provider.name)
            return GeoResult(provider.name, ERROR, raw={"exception": exc.__class__.__name__})

    def geocode_row(self, fields: dict, mode: str = "compare", providers: list[str] | None = None,
                    min_precision: str = "logradouro", ref: int | None = None) -> RowOutcome:
        if mode not in MODES:
            raise ValueError(f"mode must be one of {MODES}")
        wanted = [p for p in PROVIDER_ORDER if p in self.providers and (not providers or p in providers)]
        clean = {k: v for k, v in (fields or {}).items() if v is not None and str(v).strip() != ""}
        addr = normalize(clean)
        out = RowOutcome(ref=ref, fields=clean, addr=addr, results={})

        if not addr.usable:
            out.results = {p: GeoResult(p, NOT_FOUND, raw={"reason": "endereco_insuficiente"}) for p in wanted}
            return out
        if self.enricher and addr.cep and not (addr.nome and addr.municipio and addr.bairro):
            try:
                addr, out.enrichment = self.enricher(addr, clean)
                out.addr = addr
            except Exception as exc:
                log.exception("enrichment failed")
                out.enrichment = {"status": ERROR, "exception": exc.__class__.__name__}

        for name in wanted:
            r = self._call(self.providers[name], addr)
            out.results[name] = r
            if mode == "cascade" and r.ok and precision_rank(r.precision) <= precision_rank(min_precision):
                break
        out.distances_m = pairwise_distances(out.results)
        out.best = pick_best(out.results)
        return out

    def geocode_rows(self, rows: list[tuple[int | None, dict]], **kw) -> list[RowOutcome]:
        """Several rows in parallel, results in input order."""
        if len(rows) <= 1:
            return [self.geocode_row(f, ref=ref, **kw) for ref, f in rows]
        with ThreadPoolExecutor(max_workers=min(ROW_WORKERS, len(rows)), thread_name_prefix="row") as ex:
            return list(ex.map(lambda rf: self.geocode_row(rf[1], ref=rf[0], **kw), rows))


def viacep_enricher(viacep, pool) -> Enricher:
    """Enricher backed by ViaCEP and the cache (§1.5 #7)."""
    from app.geocode.viacep import cached_lookup, enrich

    def _enrich(addr: NormalizedAddress, fields: dict):
        status, body, hit = cached_lookup(viacep, pool, addr.cep)
        info = {"status": status, "from_cache": hit, "filled": []}
        if status == "ok":
            addr, info["filled"] = enrich(addr, fields, body)
        return addr, info
    return _enrich


def build_geocoder(cfg, pool) -> Geocoder:
    """The production wiring: CNEFE (not cached) + cached external providers."""
    from app.geocode.cache import CachedProvider
    from app.geocode.providers.brasilapi import BrasilApiProvider
    from app.geocode.providers.cnefe import CnefeProvider
    from app.geocode.providers.nominatim import NominatimProvider
    from app.geocode.viacep import ViaCep

    providers = {
        "cnefe": CnefeProvider(pool),
        "brasilapi": CachedProvider(BrasilApiProvider(cfg.brasilapi_enabled), pool),
        "nominatim": CachedProvider(NominatimProvider(cfg.nominatim_enabled, cfg.nominatim_user_agent), pool),
    }
    enricher = viacep_enricher(ViaCep(), pool) if cfg.viacep_enabled else None
    return Geocoder(providers, enricher)
