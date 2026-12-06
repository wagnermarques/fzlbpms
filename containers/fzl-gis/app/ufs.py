"""Brazilian states (UF): IBGE code <-> abbreviation."""
from __future__ import annotations

UF_CODES: dict[str, int] = {
    "RO": 11, "AC": 12, "AM": 13, "RR": 14, "PA": 15, "AP": 16, "TO": 17,
    "MA": 21, "PI": 22, "CE": 23, "RN": 24, "PB": 25, "PE": 26, "AL": 27, "SE": 28, "BA": 29,
    "MG": 31, "ES": 32, "RJ": 33, "SP": 35,
    "PR": 41, "SC": 42, "RS": 43,
    "MS": 50, "MT": 51, "GO": 52, "DF": 53,
}
UF_BY_CODE: dict[int, str] = {code: uf for uf, code in UF_CODES.items()}


def uf_code(uf: str) -> int:
    key = (uf or "").strip().upper()
    if key not in UF_CODES:
        raise ValueError(f"unknown UF {uf!r}; expected one of {', '.join(sorted(UF_CODES))}")
    return UF_CODES[key]
