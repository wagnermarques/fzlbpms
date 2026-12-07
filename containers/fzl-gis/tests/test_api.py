import io
import uuid

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook

from app import main
from app.api import geocode as gapi
from app.geocode import compare
from app.geocode.service import Geocoder
from app.geocode.types import GeoResult

FUNCHAL = (-23.594229, -46.689873)


class Fake:
    def __init__(self, name, result=None, exc=None):
        self.name, self.result, self.exc, self.calls = name, result, exc, 0

    def geocode(self, addr):
        self.calls += 1
        if self.exc:
            raise self.exc
        r = self.result or GeoResult(self.name, "not_found")
        return GeoResult(**{**r.__dict__, "provider": self.name})


def ok(lat, lon, precision, score=0.9):
    return GeoResult("x", "ok", lat, lon, precision, score, "addr")


class MemStore:
    def __init__(self):
        self.runs, self.saved = {}, {}

    def create_run(self, pool, source, mode, n):
        rid = uuid.uuid4(); self.runs[rid] = {"mode": mode, "finished": False}; return rid

    def run_exists(self, pool, rid):
        return rid in self.runs

    def save_results(self, pool, rid, ref, fields, key, results):
        for r in results:
            self.saved[(rid, ref, r.provider)] = r

    def finish_run(self, pool, rid):
        self.runs[rid]["finished"] = True

    def run_summary(self, pool, rid):
        if rid not in self.runs:
            return None
        return {"run_id": str(rid), "rows_saved": len({k[1] for k in self.saved if k[0] == rid}),
                "finished": self.runs[rid]["finished"]}


@pytest.fixture
def env(monkeypatch):
    provs = {
        "cnefe": Fake("cnefe", ok(*FUNCHAL, "numero", 1.0)),
        "brasilapi": Fake("brasilapi", ok(-23.5475, -46.63611, "municipio", 0.2)),
        "nominatim": Fake("nominatim", ok(-23.5936301, -46.6905142, "numero", 0.9)),
    }
    mem = MemStore()
    monkeypatch.setattr(gapi, "get_geocoder", lambda: Geocoder(provs))
    monkeypatch.setattr(gapi, "get_store_pool", lambda: None)
    for fn in ("create_run", "run_exists", "save_results", "finish_run", "run_summary"):
        monkeypatch.setattr(gapi.store, fn, getattr(mem, fn))
    return TestClient(main.app), provs, mem


ADDR = {"logradouro": "Rua Funchal, 418", "municipio": "São Paulo", "uf": "SP", "cep": "04551-060"}


def test_single_compare_runs_all_and_picks_best(env):
    c, provs, _ = env
    r = c.post("/gis/api/geocode", json={"address": ADDR})
    assert r.status_code == 200, r.text
    b = r.json()
    assert set(b["results"]) == {"cnefe", "brasilapi", "nominatim"}
    assert b["best"]["provider"] == "cnefe" and b["best"]["confirmado_por"] == ["nominatim"]
    assert b["best"]["divergente"] == []  # brasilapi is city level: not counted as divergent
    assert 80 < b["distances_m"]["cnefe-nominatim"] < 100
    assert b["normalized"]["logradouro_norm"] == "RUA FUNCHAL" and "raw" not in b["results"]["cnefe"]


def test_cascade_stops_at_first_good_answer(env):
    c, provs, _ = env
    b = c.post("/gis/api/geocode", json={"address": ADDR, "mode": "cascade"}).json()
    assert list(b["results"]) == ["cnefe"] and provs["nominatim"].calls == 0


def test_cascade_continues_past_coarse_answers(env):
    c, provs, _ = env
    provs["cnefe"].result = GeoResult("cnefe", "not_found")
    b = c.post("/gis/api/geocode", json={"address": ADDR, "mode": "cascade"}).json()
    assert list(b["results"]) == ["cnefe", "brasilapi", "nominatim"]  # brasilapi only municipio
    assert b["best"]["provider"] == "nominatim"


def test_provider_subset_and_numbers_as_text(env):
    c, provs, _ = env
    b = c.post("/gis/api/geocode", json={"address": {"cep": 4551060, "numero": 418},
                                         "providers": ["cnefe"]}).json()
    assert list(b["results"]) == ["cnefe"] and b["normalized"]["cep"] == "04551060"


def test_unusable_address_calls_nobody(env):
    c, provs, _ = env
    b = c.post("/gis/api/geocode", json={"address": {"municipio": "Santos"}}).json()
    assert all(r["status"] == "not_found" for r in b["results"].values())
    assert sum(p.calls for p in provs.values()) == 0 and b["best"] is None


def test_provider_exception_becomes_error_status(env):
    c, provs, _ = env
    provs["nominatim"].exc = RuntimeError("boom")
    b = c.post("/gis/api/geocode", json={"address": ADDR}).json()
    assert b["results"]["nominatim"]["status"] == "error" and b["best"]["provider"] == "cnefe"


def test_validation_errors(env):
    c, _, _ = env
    assert c.post("/gis/api/geocode", json={"address": ADDR, "mode": "fast"}).status_code == 422
    assert c.post("/gis/api/geocode", json={"address": ADDR, "run_id": str(uuid.uuid4())}).status_code == 422
    rows = [{"ref": i, **ADDR} for i in range(gapi.MAX_BATCH + 1)]
    assert c.post("/gis/api/geocode/batch", json={"rows": rows}).status_code == 422
    dup = [{"ref": 1, **ADDR}, {"ref": 1, **ADDR}]
    assert c.post("/gis/api/geocode/batch", json={"rows": dup}).status_code == 422
    assert c.post("/gis/api/geocode/batch", json={"rows": [{"ref": 1}], "run_id": str(uuid.uuid4())}).status_code == 404


def test_run_lifecycle_and_batch_storage(env):
    c, _, mem = env
    rid = c.post("/gis/api/runs", json={"source_name": "enderecos.csv", "row_count": 3}).json()["run_id"]
    rows = [{"ref": 2, **ADDR}, {"ref": 3, "cep": "04551060", "numero": "418"}, {"ref": 4, "uf": "SP"}]
    b = c.post("/gis/api/geocode/batch", json={"run_id": rid, "rows": rows, "include_raw": True}).json()
    assert b["count"] == 3 and [r["ref"] for r in b["rows"]] == [2, 3, 4]  # input order kept
    assert "raw" in b["rows"][0]["results"]["cnefe"]
    assert len(mem.saved) == 9 and "ref" not in b["rows"][0]["normalized"]
    s = c.post(f"/gis/api/runs/{rid}/finish").json()
    assert s["rows_saved"] == 3 and s["finished"] is True
    assert c.get(f"/gis/api/runs/{uuid.uuid4()}").status_code == 404


def test_pick_best_flags_divergence():
    res = {"cnefe": GeoResult("cnefe", "ok", *FUNCHAL, "numero", 0.85),
           "nominatim": GeoResult("nominatim", "ok", -23.45, -46.55, "logradouro", 0.7)}
    best = compare.pick_best(res)
    assert best["provider"] == "cnefe" and best["divergente"] == ["nominatim"]
    assert compare.pick_best({"cnefe": GeoResult("cnefe", "not_found")}) is None


# --- tabular -----------------------------------------------------------------------------
def make_xlsx():
    wb = Workbook(); ws = wb.active; ws.title = "Planilha1"
    ws.append(["logradouro", "numero", "cep", "municipio"])
    ws.append(["Rua Funchal", 418.0, 4551060, "São Paulo"])
    ws.append(["Av. Paulista; 1578", 1578, "01310-200", None])
    ws.append([None, None, None, None])
    out = io.BytesIO(); wb.save(out); return out.getvalue()


def test_xlsx_to_csv(env):
    c, _, _ = env
    r = c.post("/gis/api/tabular/xlsx-to-csv", content=make_xlsx())
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    lines = r.text.splitlines()
    assert lines == ["logradouro,numero,cep,municipio", "Rua Funchal,418,4551060,São Paulo",
                     "Av. Paulista; 1578,1578,01310-200,"]
    r = c.post("/gis/api/tabular/xlsx-to-csv", params={"delimiter": ";"}, content=make_xlsx())
    assert r.text.splitlines()[2] == '"Av. Paulista; 1578";1578;01310-200;'
    assert c.post("/gis/api/tabular/xlsx-to-csv", params={"sheet": "Nope"}, content=make_xlsx()).status_code == 422
    assert c.post("/gis/api/tabular/xlsx-to-csv", content=b"not a zip").status_code == 422
    assert c.post("/gis/api/tabular/xlsx-to-csv", content=b"").status_code == 400


def test_csv_to_xlsx_keeps_ceps_text_and_coordinates_numeric(env):
    c, _, _ = env
    csv_text = "ref;cep;lat;lon;obs\n1;04551060;-23.594229;-46.689873;=HYPERLINK(\"x\")\n"
    r = c.post("/gis/api/tabular/csv-to-xlsx", content=csv_text.encode("cp1252"))
    assert r.status_code == 200
    ws = load_workbook(io.BytesIO(r.content)).active
    row = [cell.value for cell in ws[2]]
    assert row == ["1", "04551060", -23.594229, -46.689873, '=HYPERLINK("x")']
    assert ws["E2"].data_type == "s"
