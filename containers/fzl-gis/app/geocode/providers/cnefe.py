"""CNEFE provider: geocoding against the IBGE address register in fzlgis.

Matching ladder (docs/features/gis-geocoding.md §1.4, refined in Tasks 5-7):
  1. CEP + street (every candidate reading) + number                 score 1.00
  2. municipality + street + number                                 score 0.95
  2b. municipality + same name with another street type            score 0.85
     (users get the type wrong: "R. Dr. Arnaldo" is AVENIDA DOUTOR ARNALDO)
  3. municipality + fuzzy street name (pg_trgm, similarity >= 0.6)  score 0.90 x similarity
     Within the street found by 1-3:
       - exact number                                -> precision numero (by NV_GEO_COORD)
       - number missing in CNEFE: interpolate between the nearest lower and
         upper numbers on the same side (same parity) -> numero_aproximado
       - otherwise the median point of the street     -> logradouro
  4. CEP centre from cnefe_cep, unless the CEP is generic (spread > 2 km,
     Task 5 finding)                                   -> cep, score 0.5
Homonymous streets (same name in different neighbourhoods of a city) are
narrowed with the row's bairro; when still ambiguous the result is flagged.
"""
from __future__ import annotations

import difflib
import threading
import time
from dataclasses import dataclass

from psycopg_pool import ConnectionPool

from app.geocode.geo import haversine_m, median_point, spread_m
from app.geocode.normalize import NormalizedAddress
from app.geocode.types import NOT_FOUND, OK, GeoResult

NAME = "cnefe"
FUZZY_MIN_SIMILARITY = 0.6
INTERPOLATE_MAX_GAP_M = 1500     # neighbours further apart: different street segments
NEAREST_MAX_NUMBER_DIFF = 100    # no bracket: use the nearest number if this close
STREET_MAX_SPREAD_M = 3000       # a street spread wider than this is a homonym mix
EXACT_MAX_SPREAD_M = 1000        # same number found this far apart: homonyms


@dataclass
class Row:
    logradouro_norm: str
    numero: int | None
    modificador: str | None
    lat: float
    lon: float
    nv: int
    cep: str
    localidade: str | None
    titulo: str | None = None

    @property
    def point(self) -> tuple[float, float]:
        return self.lat, self.lon


_ROW_SQL = ("SELECT logradouro_norm, numero, modificador, lat, lon, nv_geo_coord, cep, localidade, "
            "titulo_logradouro "
            "FROM cnefe_endereco WHERE {where} AND logradouro_norm = ANY(%(cands)s)")


def _precision_for_nv(nv: int) -> str:
    return "numero" if nv <= 3 else ("logradouro" if nv == 4 else "bairro")


def _similar(a: str | None, b: str | None) -> bool:
    if not a or not b:
        return False
    return a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= 0.8


class CnefeProvider:
    name = NAME

    def __init__(self, pool: ConnectionPool, refresh_s: int = 300):
        self.pool = pool
        self.refresh_s = refresh_s
        self._lock = threading.Lock()
        self._loaded_at = 0.0
        self._loaded_ufs: set[str] = set()
        self._mun_by_name: dict[str, list[tuple[int, str]]] = {}

    # --- reference data (municipalities, loaded states) ---------------------
    def _refresh(self, conn) -> None:
        with self._lock:
            if time.monotonic() - self._loaded_at < self.refresh_s and self._loaded_ufs:
                return
            self._loaded_ufs = {r[0] for r in conn.execute("SELECT uf FROM cnefe_carga")}
            idx: dict[str, list[tuple[int, str]]] = {}
            for cod, uf, nome in conn.execute("SELECT cod_municipio, uf, nome_norm FROM ibge_municipio"):
                idx.setdefault(nome, []).append((cod, uf))
            self._mun_by_name = idx
            self._loaded_at = time.monotonic()

    def resolve_municipio(self, addr: NormalizedAddress) -> tuple[int | None, str | None]:
        """-> (cod_municipio, how) using the name (+UF); tolerant to small typos."""
        if not addr.municipio:
            return None, None
        opts = self._mun_by_name.get(addr.municipio, [])
        if addr.uf:
            opts = [o for o in opts if o[1] == addr.uf]
        if len(opts) == 1:
            return opts[0][0], "nome"
        if not opts:
            names = [n for n, v in self._mun_by_name.items() if not addr.uf or any(u == addr.uf for _, u in v)]
            close = difflib.get_close_matches(addr.municipio, names, n=1, cutoff=0.85)
            if close:
                cands = [o for o in self._mun_by_name[close[0]] if not addr.uf or o[1] == addr.uf]
                if len(cands) == 1:
                    return cands[0][0], f"aproximado:{close[0]}"
        return None, "ambiguo" if len(opts) > 1 else None

    # --- main ----------------------------------------------------------------
    def geocode(self, addr: NormalizedAddress) -> GeoResult:
        with self.pool.connection() as conn:
            self._refresh(conn)
            if addr.uf and addr.uf not in self._loaded_ufs:
                return GeoResult(NAME, NOT_FOUND, raw={"reason": "uf_nao_carregada", "uf": addr.uf,
                                                       "carregadas": sorted(self._loaded_ufs)})
            if not self._loaded_ufs:
                return GeoResult(NAME, NOT_FOUND, raw={"reason": "cnefe_vazio"})

            cep_row = None
            if addr.cep:
                cep_row = conn.execute(
                    "SELECT cod_municipio, lat, lon, spread_m, generico, n_enderecos "
                    "FROM cnefe_cep WHERE cep = %s", (addr.cep,)).fetchone()
            cod_mun, how = self.resolve_municipio(addr)
            if cod_mun is None and cep_row:
                cod_mun, how = cep_row[0], "cep"
            trace = {"municipio": how, "cod_municipio": cod_mun}
            cands = addr.logradouro_candidates

            if addr.cep and cands:  # 1
                rows = self._rows(conn, "cep = %(v)s", addr.cep, cands)
                res = self._choose(rows, cands, addr, base_score=1.0, step="cep+logradouro", trace=trace)
                if res:
                    return res
            if cod_mun and cands:  # 2
                rows = self._rows(conn, "cod_municipio = %(v)s", cod_mun, cands)
                res = self._choose(rows, cands, addr, base_score=0.95, step="municipio+logradouro", trace=trace)
                if res:
                    return res
            if cod_mun and addr.nome:  # 2b: same name, any street type ("R. Dr. Arnaldo" is an AVENIDA)
                res = self._any_type(conn, cod_mun, addr, trace)
                if res:
                    return res
            if cod_mun and addr.nome:  # 3
                res = self._fuzzy(conn, cod_mun, addr, trace)
                if res:
                    return res
            if cep_row:  # 4
                _, lat, lon, spread, generico, n = cep_row
                if not generico:
                    return GeoResult(NAME, OK, lat=lat, lon=lon, precision="cep", score=0.5,
                                     matched_address=f"CEP {addr.cep} (centro de {n} enderecos)",
                                     raw={**trace, "step": "cep", "spread_m": round(spread)})
                trace["cep_generico"] = {"spread_m": round(spread), "n_enderecos": n}
            trace["reason"] = trace.get("reason") or "sem_correspondencia"
            return GeoResult(NAME, NOT_FOUND, raw=trace)

    # --- helpers --------------------------------------------------------------
    @staticmethod
    def _rows(conn, where: str, value, cands: list[str]) -> list[Row]:
        cur = conn.execute(_ROW_SQL.format(where=where), {"v": value, "cands": cands})
        return [Row(*r) for r in cur.fetchall()]

    def _choose(self, rows: list[Row], cands: list[str], addr: NormalizedAddress,
                base_score: float, step: str, trace: dict) -> GeoResult | None:
        for cand in cands:  # candidate order = preference order
            rs = [r for r in rows if r.logradouro_norm == cand]
            if not rs:
                continue
            if addr.bairro and len({r.localidade for r in rs}) > 1:
                rb = [r for r in rs if _similar(r.localidade, addr.bairro)]
                if rb:
                    rs = rb
            info = {**trace, "step": step, "logradouro": cand}

            if addr.numero is not None:
                exact = [r for r in rs if r.numero == addr.numero]
                if exact:
                    score = base_score
                    if spread_m([r.point for r in exact]) > EXACT_MAX_SPREAD_M:
                        info["ambiguo"] = len({r.cep for r in exact})
                        score = min(score, 0.4)
                    exact.sort(key=lambda r: (r.modificador != addr.modificador, r.nv))
                    best = exact[0]
                    return GeoResult(NAME, OK, lat=best.lat, lon=best.lon, precision=_precision_for_nv(best.nv),
                                     score=score, raw={**info, "nv_geo_coord": best.nv, "cep": best.cep},
                                     matched_address=self._label(best, addr.numero))
                approx = self._interpolate(rs, addr.numero)
                if approx:
                    lat, lon, label, detail = approx
                    return GeoResult(NAME, OK, lat=lat, lon=lon, precision="numero_aproximado",
                                     score=round(base_score * 0.75, 3), matched_address=label,
                                     raw={**info, **detail})

            pts = [r.point for r in rs]
            if spread_m(pts) > STREET_MAX_SPREAD_M:
                trace["reason"] = "logradouro_ambiguo"
                trace["logradouro_ambiguo"] = {"logradouro": cand, "spread_m": round(spread_m(pts))}
                continue
            lat, lon = median_point(pts)
            return GeoResult(NAME, OK, lat=lat, lon=lon, precision="logradouro",
                             score=round(base_score * 0.6, 3),
                             matched_address=f"{cand} (centro, {len(rs)} enderecos)",
                             raw={**info, "n": len(rs)})
        return None

    @staticmethod
    def _label(r: Row, numero: int | None) -> str:
        mod = f" {r.modificador}" if r.modificador and r.modificador != "SN" else ""
        loc = f" - {r.localidade}" if r.localidade else ""
        return f"{CnefeProvider._street(r)}, {numero}{mod}{loc}, CEP {r.cep}"

    @staticmethod
    def _street(r: Row) -> str:
        """'AVENIDA DOUTOR ARNALDO': logradouro_norm has no title, put it back."""
        if not r.titulo:
            return r.logradouro_norm
        tipo, _, nome = r.logradouro_norm.partition(" ")
        return f"{tipo} {r.titulo} {nome}" if nome else f"{r.titulo} {tipo}"

    @staticmethod
    def _interpolate(rs: list[Row], n: int):
        same_side = [r for r in rs if r.numero and r.numero % 2 == n % 2]
        lower = max((r for r in same_side if r.numero < n), key=lambda r: r.numero, default=None)
        upper = min((r for r in same_side if r.numero > n), key=lambda r: r.numero, default=None)
        if lower and upper and haversine_m(lower.lat, lower.lon, upper.lat, upper.lon) <= INTERPOLATE_MAX_GAP_M:
            t = (n - lower.numero) / (upper.numero - lower.numero)
            lat = round(lower.lat + t * (upper.lat - lower.lat), 7)  # ~1 cm; more is noise
            lon = round(lower.lon + t * (upper.lon - lower.lon), 7)
            return lat, lon, f"{lower.logradouro_norm}, ~{n} (entre {lower.numero} e {upper.numero})", \
                {"entre": [lower.numero, upper.numero]}
        near = min(same_side, key=lambda r: abs(r.numero - n), default=None)
        if near and abs(near.numero - n) <= NEAREST_MAX_NUMBER_DIFF:
            return near.lat, near.lon, f"{near.logradouro_norm}, ~{n} (vizinho {near.numero})", \
                {"vizinho": near.numero}
        return None

    def _any_type(self, conn, cod_mun: int, addr: NormalizedAddress, trace: dict) -> GeoResult | None:
        """Exact name with a different street type than the input. Users often
        get the type wrong; CNEFE's own type is kept in the matched address."""
        found = [r[0] for r in conn.execute(
            "SELECT logradouro_norm, count(*) FROM cnefe_endereco "
            "WHERE cod_municipio = %s AND nome_norm = ANY(%s) GROUP BY 1 ORDER BY 2 DESC",
            (cod_mun, addr.nome_candidates)).fetchall()]
        others = [lg for lg in found if lg not in addr.logradouro_candidates]
        if not others:
            return None
        rows = self._rows(conn, "cod_municipio = %(v)s", cod_mun, others)
        return self._choose(rows, others, addr, base_score=0.85, step="municipio+nome(tipo_diferente)",
                            trace=trace)

    def _fuzzy(self, conn, cod_mun: int, addr: NormalizedAddress, trace: dict) -> GeoResult | None:
        # threshold of the % operator for this session (pooled connection)
        conn.execute("SELECT set_config('pg_trgm.similarity_threshold', %s, false)",
                     (str(FUZZY_MIN_SIMILARITY),))
        best = None
        for nome in addr.nome_candidates:
            row = conn.execute(
                "SELECT nome_norm, similarity(nome_norm, %(n)s) AS sim "
                "FROM cnefe_endereco WHERE cod_municipio = %(m)s AND nome_norm %% %(n)s "
                "GROUP BY nome_norm ORDER BY sim DESC LIMIT 1", {"n": nome, "m": cod_mun}).fetchone()
            if row and (best is None or row[1] > best[1]):
                best = row
        if not best or best[0] in addr.nome_candidates:
            return None  # nothing similar, or the exact name already failed in steps 1-2
        nome_found, sim = best
        tipos = conn.execute(
            "SELECT logradouro_norm, count(*) FROM cnefe_endereco "
            "WHERE cod_municipio = %s AND nome_norm = %s GROUP BY 1 ORDER BY 2 DESC",
            (cod_mun, nome_found)).fetchall()
        # prefer the reading with the same street type as the input
        logradouros = sorted((t[0] for t in tipos),
                             key=lambda lg: not (addr.tipo and lg.startswith(addr.tipo + " ")))
        rows = self._rows(conn, "cod_municipio = %(v)s", cod_mun, logradouros)
        res = self._choose(rows, logradouros, addr, base_score=round(0.9 * float(sim), 3),
                           step="municipio+logradouro_aproximado", trace={**trace, "similaridade": round(float(sim), 3),
                                                                          "nome_encontrado": nome_found})
        return res
