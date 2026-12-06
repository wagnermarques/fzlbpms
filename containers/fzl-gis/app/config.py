"""Settings read from the environment (set in docker-compose.yml / .env)."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass

from app import __version__

# Database and role names are interpolated into DDL as identifiers, so only
# plain lower-case Postgres identifiers are accepted.
_IDENT = re.compile(r"^[a-z_][a-z0-9_]{0,62}$")

_TRUE = {"1", "true", "yes", "on"}


def _flag(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in _TRUE


def _ident(name: str, default: str) -> str:
    value = os.environ.get(name, "").strip() or default
    if not _IDENT.match(value):
        raise ValueError(
            f"{name}={value!r} is not a plain lower-case Postgres identifier "
            "(letters, digits, underscore; must not start with a digit)"
        )
    return value


@dataclass(frozen=True)
class Settings:
    db_host: str
    db_port: int
    db_name: str
    db_user: str
    db_pass: str
    admin_user: str
    admin_pass: str
    brasilapi_enabled: bool
    nominatim_enabled: bool
    viacep_enabled: bool
    nominatim_user_agent: str

    def conninfo(self, *, admin: bool = False, dbname: str | None = None) -> dict:
        """Keyword arguments for psycopg.connect()."""
        return {
            "host": self.db_host,
            "port": self.db_port,
            "dbname": dbname or self.db_name,
            "user": self.admin_user if admin else self.db_user,
            "password": self.admin_pass if admin else self.db_pass,
            "application_name": "fzl-gis",
            "connect_timeout": 5,
        }


def load_settings() -> Settings:
    return Settings(
        db_host=os.environ.get("FZL_GIS_DB_HOST", "fzl-postgresql"),
        db_port=int(os.environ.get("FZL_GIS_DB_PORT", "5432")),
        db_name=_ident("FZL_GIS_DB_NAME", "fzlgis"),
        db_user=_ident("FZL_GIS_DB_USER", "fzlgis"),
        db_pass=os.environ.get("FZL_GIS_DB_PASS", ""),
        admin_user=os.environ.get("FZL_POSTGRES_USER", "postgres"),
        admin_pass=os.environ.get("FZL_POSTGRES_PASSWORD", ""),
        brasilapi_enabled=_flag("FZL_GIS_BRASILAPI_ENABLED", True),
        nominatim_enabled=_flag("FZL_GIS_NOMINATIM_ENABLED", True),
        viacep_enabled=_flag("FZL_GIS_VIACEP_ENABLED", True),
        # Generic on purpose: Nominatim's policy asks for an identifying
        # User-Agent, and we never put personal data (e-mail) in it.
        nominatim_user_agent=os.environ.get("FZL_GIS_NOMINATIM_USER_AGENT", "").strip()
        or f"fzlbpms-gis/{__version__}",
    )
