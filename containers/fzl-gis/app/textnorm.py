"""Basic text normalization shared by the CNEFE loader and the geocoder.

CNEFE text is upper-case ASCII without accents, so everything we compare
against it is brought to the same form. The address-specific rules
(abbreviations, titles, "S/N", ...) live in app/geocode/normalize.py (Task 6).
"""
from __future__ import annotations

import re
import unicodedata

_SPACES = re.compile(r"\s+")


def strip_accents(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def norm_text(text: str | None) -> str:
    """'  São   Paulo ' -> 'SAO PAULO'. None -> ''."""
    if not text:
        return ""
    return _SPACES.sub(" ", strip_accents(text).upper()).strip()
