"""Load one state (UF) of CNEFE 2022 into `cnefe_endereco`.

Pipeline (docs/features/gis-geocoding.md, Task 5):
  1. make sure /data/cnefe/<NN>_<UF>.zip exists (download from IBGE if not);
  2. refresh that UF's municipalities from the IBGE localidades API
     (CNEFE has only the municipality code; users write the name);
  3. stream the CSV out of the zip (`unzip -p`, never extracted to disk) into an
     UNLOGGED staging table with COPY: one row per dwelling/establishment;
  4. in ONE transaction: delete the UF's old rows, insert them grouped by
     address (município+CEP+street+number+modifier) keeping the best-quality
     point, create lookup indexes if missing, record the load in cnefe_carga.
     Until it commits, queries keep seeing the previous data;
  5. drop staging, VACUUM ANALYZE (reuses the space of the replaced rows).
"""
from __future__ import annotations

import logging
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

import httpx
import psycopg

from app.config import Settings
from app.textnorm import norm_text
from app.ufs import uf_code

log = logging.getLogger("fzl-gis.cnefe")

IBGE_CNEFE_BASE = (
    "https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/"
    "Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/"
)
IBGE_MUNICIPIOS_URL = "https://servicodados.ibge.gov.br/api/v1/localidades/estados/{uf}/municipios"
DATA_DIR = Path("/data/cnefe")

# Header as published. The files really say COD_TIPO_ESPECI (the data
# dictionary says COD_TIPO_ESPECIE), so both spellings are accepted.
CNEFE_COLUMNS = [
    "COD_UNICO_ENDERECO", "COD_UF", "COD_MUNICIPIO", "COD_DISTRITO", "COD_SUBDISTRITO",
    "COD_SETOR", "NUM_QUADRA", "NUM_FACE", "CEP", "DSC_LOCALIDADE", "NOM_TIPO_SEGLOGR",
    "NOM_TITULO_SEGLOGR", "NOM_SEGLOGR", "NUM_ENDERECO", "DSC_MODIFICADOR",
    "NOM_COMP_ELEM1", "VAL_COMP_ELEM1", "NOM_COMP_ELEM2", "VAL_COMP_ELEM2",
    "NOM_COMP_ELEM3", "VAL_COMP_ELEM3", "NOM_COMP_ELEM4", "VAL_COMP_ELEM4",
    "NOM_COMP_ELEM5", "VAL_COMP_ELEM5", "LATITUDE", "LONGITUDE", "NV_GEO_COORD",
    "COD_ESPECIE", "DSC_ESTABELECIMENTO", "COD_INDICADOR_ESTAB_ENDERECO",
    "COD_INDICADOR_CONST_ENDERECO", "COD_INDICADOR_FINALIDADE_CONST", "COD_TIPO_ESPECIE",
]
_LAST_ALIASES = {"COD_TIPO_ESPECIE", "COD_TIPO_ESPECI"}

STAGE_TABLE = "cnefe_stage"

# Lookup indexes for the matching ladder (§1.4). Created after the bulk insert
# (IF NOT EXISTS), so a first load doesn't pay index maintenance per row.
INDEXES = [
    # ladder 1 and 3: CEP + street (+ number)
    "CREATE INDEX IF NOT EXISTS cnefe_endereco_cep_logr_idx "
    "ON cnefe_endereco (cep, logradouro_norm, numero)",
    # ladder 2: municipality + street (+ number)
    "CREATE INDEX IF NOT EXISTS cnefe_endereco_mun_logr_idx "
    "ON cnefe_endereco (cod_municipio, logradouro_norm, numero)",
    # ladder 2, fuzzy: street name similarity (pg_trgm)
    "CREATE INDEX IF NOT EXISTS cnefe_endereco_nome_trgm_idx "
    "ON cnefe_endereco USING gin (nome_norm gin_trgm_ops)",
    # reloads: delete one UF
    "CREATE INDEX IF NOT EXISTS cnefe_endereco_uf_idx ON cnefe_endereco (cod_uf)",
]

# Group the raw rows by address. CNEFE text is already upper-case ASCII; it is
# still trimmed and space-collapsed so it matches app.textnorm.norm_text().
# Representative point = the row with the best (lowest) NV_GEO_COORD level.
GROUP_INSERT = r"""
INSERT INTO cnefe_endereco (
    cod_uf, cod_municipio, cep, localidade, tipo_logradouro, titulo_logradouro,
    nome_logradouro, numero, modificador, logradouro_norm, nome_norm,
    lat, lon, nv_geo_coord, n_registros)
SELECT
    %(cod_uf)s::smallint,
    s.cod_municipio::integer,
    s.cep,
    min(s.localidade),
    s.tipo, s.titulo, s.nome,
    CASE WHEN s.num ~ '^[0-9]{1,9}$' THEN s.num::integer END,
    s.modificador,
    btrim(regexp_replace(concat_ws(' ', s.tipo, s.nome), '\s+', ' ', 'g')),
    btrim(regexp_replace(coalesce(s.nome, ''), '\s+', ' ', 'g')),
    (array_agg(s.lat ORDER BY s.nv, s.cod_unico))[1],
    (array_agg(s.lon ORDER BY s.nv, s.cod_unico))[1],
    min(s.nv),
    count(*)
FROM (
    SELECT
        "COD_UNICO_ENDERECO"                         AS cod_unico,
        btrim("COD_MUNICIPIO")                       AS cod_municipio,
        lpad(btrim("CEP"), 8, '0')                   AS cep,
        NULLIF(btrim("DSC_LOCALIDADE"), '')          AS localidade,
        NULLIF(btrim("NOM_TIPO_SEGLOGR"), '')        AS tipo,
        NULLIF(btrim("NOM_TITULO_SEGLOGR"), '')      AS titulo,
        NULLIF(btrim("NOM_SEGLOGR"), '')             AS nome,
        btrim("NUM_ENDERECO")                        AS num,
        NULLIF(btrim("DSC_MODIFICADOR"), '')         AS modificador,
        btrim("LATITUDE")::double precision          AS lat,
        btrim("LONGITUDE")::double precision         AS lon,
        btrim("NV_GEO_COORD")::smallint              AS nv
    FROM cnefe_stage
    WHERE btrim("COD_UF") = %(cod_uf_text)s
      AND btrim("LATITUDE")  ~ '^-?[0-9]+(\.[0-9]+)?$'
      AND btrim("LONGITUDE") ~ '^-?[0-9]+(\.[0-9]+)?$'
      AND btrim("NV_GEO_COORD") ~ '^[0-9]$'
      AND btrim("CEP") ~ '^[0-9]{1,8}$'
) s
GROUP BY s.cod_municipio, s.cep, s.tipo, s.titulo, s.nome, s.num, s.modificador
"""


# CEP-level summary (migration 003). A CEP whose points spread more than
# GENERIC_CEP_SPREAD_M is generic (city-wide/rural code) and not precise.
GENERIC_CEP_SPREAD_M = 2000
CEP_INSERT = """
INSERT INTO cnefe_cep (cep, cod_uf, cod_municipio, n_enderecos, n_logradouros,
                       lat, lon, spread_m, generico)
SELECT cep, %(cod_uf)s, mode() WITHIN GROUP (ORDER BY cod_municipio),
       count(*), count(DISTINCT logradouro_norm),
       percentile_cont(0.5) WITHIN GROUP (ORDER BY lat),
       percentile_cont(0.5) WITHIN GROUP (ORDER BY lon),
       coalesce(sqrt(var_pop(lat) * 111320.0 ^ 2
                     + var_pop(lon) * (111320.0 * cos(radians(avg(lat)))) ^ 2), 0),
       coalesce(sqrt(var_pop(lat) * 111320.0 ^ 2
                     + var_pop(lon) * (111320.0 * cos(radians(avg(lat)))) ^ 2), 0) > %(generic_m)s
FROM cnefe_endereco
WHERE cod_uf = %(cod_uf)s
GROUP BY cep
"""


@dataclass
class LoadReport:
    uf: str
    source: str
    source_bytes: int
    rows_raw: int
    rows_grouped: int
    ceps: int
    ceps_generic: int
    municipios: int
    municipios_missing: int
    seconds: float


def zip_name(uf: str) -> str:
    return f"{uf_code(uf):02d}_{uf.strip().upper()}.zip"


def check_header(line: str) -> None:
    cols = line.rstrip("\r\n").split(";")
    if len(cols) != len(CNEFE_COLUMNS) or cols[:-1] != CNEFE_COLUMNS[:-1] or cols[-1] not in _LAST_ALIASES:
        raise ValueError(f"unexpected CNEFE header ({len(cols)} columns): {line[:200]!r}")


def ensure_zip(uf: str, data_dir: Path = DATA_DIR, client: httpx.Client | None = None) -> Path:
    """Return the local zip for `uf`, downloading it from IBGE if missing."""
    target = data_dir / zip_name(uf)
    if target.exists():
        log.info("using %s (%.1f MB)", target, target.stat().st_size / 1e6)
        return target
    url = IBGE_CNEFE_BASE + zip_name(uf)
    part = target.with_suffix(".zip.part")
    log.info("downloading %s", url)
    own = client is None
    client = client or httpx.Client(timeout=httpx.Timeout(60.0, read=300.0), follow_redirects=True)
    try:
        with client.stream("GET", url) as resp:
            resp.raise_for_status()
            expected = int(resp.headers.get("content-length", "0"))
            done = 0
            with part.open("wb") as fh:
                for chunk in resp.iter_bytes(1 << 20):
                    fh.write(chunk)
                    done += len(chunk)
        if expected and done != expected:
            raise RuntimeError(f"incomplete download: {done} of {expected} bytes")
        part.rename(target)
    finally:
        if own:
            client.close()
        part.unlink(missing_ok=True)
    log.info("downloaded %s (%.1f MB)", target.name, target.stat().st_size / 1e6)
    return target


def fetch_municipios(uf: str, client: httpx.Client | None = None) -> list[tuple[int, int, str, str, str]]:
    """[(cod_municipio, cod_uf, uf, nome, nome_norm)] from the IBGE localidades API."""
    own = client is None
    client = client or httpx.Client(timeout=30.0)
    try:
        resp = client.get(IBGE_MUNICIPIOS_URL.format(uf=uf.upper()))
        resp.raise_for_status()
        data = resp.json()
    finally:
        if own:
            client.close()
    code = uf_code(uf)
    rows = [(int(m["id"]), code, uf.upper(), m["nome"], norm_text(m["nome"])) for m in data]
    if not rows:
        raise RuntimeError(f"IBGE returned no municipalities for {uf}")
    return rows


def upsert_municipios(conn: psycopg.Connection, rows: list[tuple]) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO ibge_municipio (cod_municipio, cod_uf, uf, nome, nome_norm) "
            "VALUES (%s, %s, %s, %s, %s) "
            "ON CONFLICT (cod_municipio) DO UPDATE SET "
            "cod_uf = EXCLUDED.cod_uf, uf = EXCLUDED.uf, nome = EXCLUDED.nome, nome_norm = EXCLUDED.nome_norm",
            rows,
        )


def _zip_member(zip_path: Path) -> str:
    out = subprocess.run(["unzip", "-Z1", str(zip_path)], check=True, capture_output=True, text=True)
    members = [m for m in out.stdout.splitlines() if m.lower().endswith(".csv")]
    if len(members) != 1:
        raise RuntimeError(f"expected one CSV in {zip_path.name}, found {members}")
    return members[0]


def copy_to_stage(conn: psycopg.Connection, zip_path: Path) -> int:
    """Stream the CSV from the zip into the staging table. Returns raw row count."""
    cols = ", ".join(f'"{c}" text' for c in CNEFE_COLUMNS)
    conn.execute(f"DROP TABLE IF EXISTS {STAGE_TABLE}")
    conn.execute(f"CREATE UNLOGGED TABLE {STAGE_TABLE} ({cols})")
    conn.commit()

    member = _zip_member(zip_path)
    proc = subprocess.Popen(["unzip", "-p", str(zip_path), member], stdout=subprocess.PIPE)
    assert proc.stdout is not None
    sent = 0
    next_report = 500_000_000
    try:
        header = proc.stdout.readline().decode("latin-1")
        check_header(header)
        copy_sql = (
            f"COPY {STAGE_TABLE} FROM STDIN "
            "WITH (FORMAT csv, DELIMITER ';', HEADER false, ENCODING 'LATIN1')"
        )
        with conn.cursor() as cur, cur.copy(copy_sql) as copy:
            while chunk := proc.stdout.read(1 << 20):
                copy.write(chunk)
                sent += len(chunk)
                if sent >= next_report:
                    log.info("  ... %.1f GB copied to staging", sent / 1e9)
                    next_report += 500_000_000
        conn.commit()
    finally:
        proc.stdout.close()
        rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"unzip exited with {rc}")
    rows = conn.execute(f"SELECT count(*) FROM {STAGE_TABLE}").fetchone()[0]
    log.info("staging: %s rows (%.2f GB of CSV)", f"{rows:,}", sent / 1e9)
    return rows


def load_uf(cfg: Settings, uf: str, zip_path: Path | None = None, keep_stage: bool = False) -> LoadReport:
    t0 = time.monotonic()
    uf = uf.strip().upper()
    code = uf_code(uf)
    zip_path = zip_path or ensure_zip(uf)
    source_bytes = zip_path.stat().st_size

    municipios = fetch_municipios(uf)
    log.info("IBGE: %d municipalities in %s", len(municipios), uf)

    with psycopg.connect(**cfg.conninfo()) as conn:
        # Session-only memory for the big GROUP BY and index builds.
        conn.execute("SET work_mem = '512MB'")
        conn.execute("SET maintenance_work_mem = '1GB'")
        upsert_municipios(conn, municipios)
        conn.commit()

        rows_raw = copy_to_stage(conn, zip_path)

        log.info("grouping by address and replacing %s in cnefe_endereco (one transaction) ...", uf)
        with conn.transaction():
            conn.execute("DELETE FROM cnefe_endereco WHERE cod_uf = %s", (code,))
            cur = conn.execute(GROUP_INSERT, {"cod_uf": code, "cod_uf_text": str(code)})
            rows_grouped = cur.rowcount
            log.info("building per-CEP summary (cnefe_cep) ...")
            conn.execute("DELETE FROM cnefe_cep WHERE cod_uf = %s", (code,))
            conn.execute(CEP_INSERT, {"cod_uf": code, "generic_m": GENERIC_CEP_SPREAD_M})
            ceps, ceps_generic = conn.execute(
                "SELECT count(*), count(*) FILTER (WHERE generico) FROM cnefe_cep WHERE cod_uf = %s",
                (code,),
            ).fetchone()
            for ddl in INDEXES:
                log.info("  %s", ddl.split(" ON ")[0].replace("CREATE INDEX IF NOT EXISTS ", "index "))
                conn.execute(ddl)
            missing = conn.execute(
                "SELECT count(DISTINCT e.cod_municipio) FROM cnefe_endereco e "
                "LEFT JOIN ibge_municipio m USING (cod_municipio) "
                "WHERE e.cod_uf = %s AND m.cod_municipio IS NULL",
                (code,),
            ).fetchone()[0]
            conn.execute(
                "INSERT INTO cnefe_carga (cod_uf, uf, source_url, source_bytes, rows_raw, rows_grouped) "
                "VALUES (%s, %s, %s, %s, %s, %s) "
                "ON CONFLICT (cod_uf) DO UPDATE SET source_url = EXCLUDED.source_url, "
                "source_bytes = EXCLUDED.source_bytes, rows_raw = EXCLUDED.rows_raw, "
                "rows_grouped = EXCLUDED.rows_grouped, loaded_at = now()",
                (code, uf, IBGE_CNEFE_BASE + zip_name(uf), source_bytes, rows_raw, rows_grouped),
            )
        if not keep_stage:
            conn.execute(f"DROP TABLE IF EXISTS {STAGE_TABLE}")
            conn.commit()
        conn.autocommit = True
        # The DELETE above leaves the UF's previous rows as dead tuples; plain
        # VACUUM (no lock on readers) makes that space reusable, so repeated
        # reloads don't keep growing the table.
        log.info("VACUUM ANALYZE ...")
        conn.execute("VACUUM (ANALYZE) cnefe_endereco")
        conn.execute("VACUUM (ANALYZE) cnefe_cep")
        conn.execute("ANALYZE ibge_municipio")

    report = LoadReport(uf, str(zip_path), source_bytes, rows_raw, rows_grouped, ceps, ceps_generic,
                        len(municipios), missing, time.monotonic() - t0)
    log.info(
        "done: %s raw rows -> %s addresses; %s CEPs (%s generic > %d m); "
        "%d municipalities (%d without IBGE name); %.0f s",
        f"{rows_raw:,}", f"{rows_grouped:,}", f"{ceps:,}", f"{ceps_generic:,}", GENERIC_CEP_SPREAD_M,
        report.municipios, missing, report.seconds,
    )
    return report
