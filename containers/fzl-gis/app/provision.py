"""Idempotent provisioning of the `fzlgis` database inside fzl-postgresql.

Runs on every container start (docker-entrypoint.sh):
  1. wait for Postgres;
  2. create the role (or re-sync its password with FZL_GIS_DB_PASS);
  3. create the database owned by that role;
  4. enable extensions (needs the admin role): pg_trgm, unaccent, and postgis
     when the server provides it;
  5. apply pending SQL migrations from app/migrations as the service role,
     each in its own transaction, recorded in schema_migrations.

Same pattern as containers/fzl-orbeon/docker-entrypoint-fzl.sh, in Python so
it is testable and shares the settings module with the service.
"""
from __future__ import annotations

import logging
import sys
import time
from pathlib import Path

import psycopg
from psycopg import sql

from app.config import Settings, load_settings

log = logging.getLogger("fzl-gis.provision")

MIGRATIONS_DIR = Path(__file__).with_name("migrations")
REQUIRED_EXTENSIONS = ("pg_trgm", "unaccent")
OPTIONAL_EXTENSIONS = ("postgis",)


def migration_files(directory: Path = MIGRATIONS_DIR) -> list[Path]:
    """NNN_name.sql files in apply order."""
    files = sorted(p for p in directory.glob("*.sql") if p.name[:3].isdigit())
    versions = [p.name.split("_", 1)[0] for p in files]
    if len(versions) != len(set(versions)):
        raise RuntimeError(f"duplicate migration numbers in {directory}: {versions}")
    return files


def wait_for_postgres(cfg: Settings, timeout_s: int = 120) -> None:
    deadline = time.monotonic() + timeout_s
    last_err: Exception | None = None
    while time.monotonic() < deadline:
        try:
            with psycopg.connect(**cfg.conninfo(admin=True, dbname="postgres")):
                return
        except psycopg.OperationalError as exc:
            # A wrong password will not fix itself: fail at once with a clear
            # message instead of hammering Postgres with failed logins.
            if "password authentication failed" in str(exc):
                raise RuntimeError(
                    f"Postgres rejected the admin login for {cfg.admin_user!r}: "
                    "FZL_POSTGRES_PASSWORD in .env does not match the password stored in "
                    "the fzl-postgresql data volume (POSTGRES_PASSWORD only applies when "
                    "the volume is first initialized)."
                ) from None
            last_err = exc  # not up yet
            time.sleep(2)
    raise RuntimeError(f"postgres at {cfg.db_host}:{cfg.db_port} not reachable: {last_err}")


def ensure_role_and_database(cfg: Settings) -> None:
    with psycopg.connect(**cfg.conninfo(admin=True, dbname="postgres"), autocommit=True) as conn:
        role = sql.Identifier(cfg.db_user)
        exists = conn.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (cfg.db_user,)).fetchone()
        verb = "ALTER" if exists else "CREATE"
        # Role DDL takes no bind parameters; Literal() quotes the password safely.
        conn.execute(
            sql.SQL("{} ROLE {} WITH LOGIN PASSWORD {}").format(
                sql.SQL(verb), role, sql.Literal(cfg.db_pass)
            )
        )
        log.info("role %s %s", cfg.db_user, "password synced" if exists else "created")

        if not conn.execute("SELECT 1 FROM pg_database WHERE datname = %s", (cfg.db_name,)).fetchone():
            conn.execute(
                sql.SQL("CREATE DATABASE {} OWNER {} ENCODING 'UTF8'").format(
                    sql.Identifier(cfg.db_name), role
                )
            )
            log.info("database %s created", cfg.db_name)


def ensure_extensions(cfg: Settings) -> dict[str, bool]:
    enabled: dict[str, bool] = {}
    with psycopg.connect(**cfg.conninfo(admin=True), autocommit=True) as conn:
        available = {r[0] for r in conn.execute("SELECT name FROM pg_available_extensions")}
        for ext in REQUIRED_EXTENSIONS + OPTIONAL_EXTENSIONS:
            if ext not in available:
                if ext in REQUIRED_EXTENSIONS:
                    raise RuntimeError(f"required extension {ext} is not available in fzl-postgresql")
                log.warning("optional extension %s is not available in fzl-postgresql — skipped", ext)
                enabled[ext] = False
                continue
            conn.execute(sql.SQL("CREATE EXTENSION IF NOT EXISTS {}").format(sql.Identifier(ext)))
            enabled[ext] = True
    return enabled


def apply_migrations(cfg: Settings, files: list[Path] | None = None) -> list[str]:
    applied_now: list[str] = []
    files = migration_files() if files is None else files
    with psycopg.connect(**cfg.conninfo()) as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            " version text PRIMARY KEY,"
            " name text NOT NULL,"
            " applied_at timestamptz NOT NULL DEFAULT now())"
        )
        conn.commit()
        done = {r[0] for r in conn.execute("SELECT version FROM schema_migrations")}
        for path in files:
            version = path.name.split("_", 1)[0]
            if version in done:
                continue
            with conn.transaction():
                conn.execute(path.read_text(encoding="utf-8"))
                conn.execute(
                    "INSERT INTO schema_migrations (version, name) VALUES (%s, %s)",
                    (version, path.name),
                )
            applied_now.append(path.name)
            log.info("migration applied: %s", path.name)
    return applied_now


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="[fzl-gis] %(message)s")
    cfg = load_settings()
    log.info("provisioning database %s on %s:%s", cfg.db_name, cfg.db_host, cfg.db_port)
    wait_for_postgres(cfg)
    ensure_role_and_database(cfg)
    exts = ensure_extensions(cfg)
    applied = apply_migrations(cfg)
    log.info(
        "provisioning done (extensions: %s; new migrations: %s)",
        ", ".join(f"{k}={'on' if v else 'off'}" for k, v in exts.items()),
        ", ".join(applied) or "none",
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
