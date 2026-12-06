"""Common result type for every geocoding provider."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

# Statuses (same CHECK as geocode_cache/geocode_result in 001_init.sql).
OK = "ok"
NOT_FOUND = "not_found"
NO_COORDINATES = "no_coordinates"   # the service answered, but without lat/lon
UNAVAILABLE = "unavailable"         # service down / rate-limited / upstream error
ERROR = "error"                     # unexpected answer or bug
DISABLED = "disabled"               # switched off in .env
TRANSIENT = {UNAVAILABLE, ERROR, DISABLED}  # never cached

# Precision levels, best first.
PRECISIONS = ["numero", "numero_aproximado", "logradouro", "cep", "bairro", "municipio"]


def precision_rank(precision: str | None) -> int:
    """Lower is better; unknown/None sorts last."""
    return PRECISIONS.index(precision) if precision in PRECISIONS else len(PRECISIONS)


@dataclass
class GeoResult:
    provider: str
    status: str
    lat: float | None = None
    lon: float | None = None
    precision: str | None = None
    score: float | None = None          # 0..1, provider's own confidence
    matched_address: str | None = None
    raw: dict = field(default_factory=dict)
    from_cache: bool = False

    @property
    def ok(self) -> bool:
        return self.status == OK and self.lat is not None and self.lon is not None

    def as_dict(self, with_raw: bool = False) -> dict:
        d = asdict(self)
        if not with_raw:
            d.pop("raw")
        return d
