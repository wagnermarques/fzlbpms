"""fzl-gis command line.

    python -m app.cli cnefe load --uf SP [--file /data/cnefe/35_SP.zip] [--keep-stage]
    python -m app.cli cnefe status

Run inside the container as the service user, e.g.
    docker exec -u gis fzl-gis python -m app.cli cnefe load --uf SP
or with the wrapper ./bin/gis-cnefe-load.sh SP
"""
from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

import psycopg

from app.config import load_settings


def _status() -> int:
    cfg = load_settings()
    with psycopg.connect(**cfg.conninfo()) as conn:
        rows = conn.execute(
            "SELECT uf, rows_raw, rows_grouped, pg_size_pretty(source_bytes), loaded_at "
            "FROM cnefe_carga ORDER BY uf"
        ).fetchall()
        size = conn.execute("SELECT pg_size_pretty(pg_total_relation_size('cnefe_endereco'))").fetchone()[0]
        ceps = dict(conn.execute(
            "SELECT c.uf, format('%s CEPs, %s generic', count(*), count(*) FILTER (WHERE e.generico)) "
            "FROM cnefe_carga c JOIN cnefe_cep e USING (cod_uf) GROUP BY c.uf"
        ).fetchall())
    if not rows:
        print("no CNEFE state loaded yet")
    for uf, raw, grouped, src, at in rows:
        print(f"{uf}: {raw:,} raw rows -> {grouped:,} addresses; {ceps.get(uf, '0 CEPs')} "
              f"(zip {src}), loaded {at:%Y-%m-%d %H:%M %Z}")
    print(f"cnefe_endereco total size (table + indexes): {size}")
    return 0


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="[fzl-gis] %(asctime)s %(message)s", datefmt="%H:%M:%S")
    parser = argparse.ArgumentParser(prog="fzl-gis")
    sub = parser.add_subparsers(dest="area", required=True)
    cnefe = sub.add_parser("cnefe", help="CNEFE (IBGE) address register")
    csub = cnefe.add_subparsers(dest="cmd", required=True)
    load = csub.add_parser("load", help="download (if needed) and load one state")
    load.add_argument("--uf", required=True, help="state abbreviation, e.g. SP")
    load.add_argument("--file", type=Path, help="local zip instead of /data/cnefe/<NN>_<UF>.zip")
    load.add_argument("--keep-stage", action="store_true", help="keep the raw staging table (debug)")
    csub.add_parser("status", help="show loaded states")
    args = parser.parse_args(argv)

    if args.area == "cnefe" and args.cmd == "status":
        return _status()
    if args.area == "cnefe" and args.cmd == "load":
        from app.cnefe.loader import load_uf

        load_uf(load_settings(), args.uf, zip_path=args.file, keep_stage=args.keep_stage)
        return 0
    parser.error("unknown command")
    return 2


if __name__ == "__main__":
    sys.exit(main())
