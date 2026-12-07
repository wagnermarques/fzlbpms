"""Task 12: comparison view/functions (migration 004) and GET /comparison.

The SQL repeats rules that live in Python (precision order, best-pick
tie-break, Earth radius, agreement thresholds). These tests fail if the two
drift apart; the smoke test checks the same thing on live data.
"""
import re
import uuid

from fastapi.testclient import TestClient

from app import main
from app.api import geocode as gapi
from app.geocode import compare, geo, types
from app.provision import MIGRATIONS_DIR

SQL = (MIGRATIONS_DIR / "004_comparison.sql").read_text(encoding="utf-8")


def _array(after: str) -> list[str]:
    m = re.search(re.escape(after) + r"\s*\(?\s*ARRAY\[([^\]]+)\]", SQL)
    assert m, after
    return re.findall(r"'([a-z_]+)'", m.group(1))


def test_objects_created():
    for name in ("FUNCTION gis_distance_m", "FUNCTION gis_precision_rank", "VIEW v_geocode_comparison",
                 "FUNCTION gis_provider_summary", "FUNCTION gis_pair_summary"):
        assert f"CREATE {name}" in SQL


def test_sql_rules_match_python():
    assert _array("RETURN coalesce(array_position(") == types.PRECISIONS
    assert _array("score DESC NULLS LAST,\n             array_position(") == compare.BEST_TIEBREAK
    assert str(geo.EARTH_RADIUS_M) in SQL
    assert f"d <= {compare.CONFIRM_RADIUS_M})" in SQL
    assert f"d > {compare.DIVERGENT_M})" in SQL


def test_comparison_endpoint(monkeypatch):
    calls = []

    def fake(pool, run_id, rows):
        calls.append((run_id, rows))
        return {"run_id": str(run_id) if run_id else None, "providers": [], "pairs": []}

    rid = uuid.uuid4()
    monkeypatch.setattr(gapi, "get_store_pool", lambda: None)
    monkeypatch.setattr(gapi.store, "comparison", fake)
    monkeypatch.setattr(gapi.store, "run_exists", lambda pool, r: r == rid)
    c = TestClient(main.app)
    assert c.get("/gis/api/comparison").status_code == 200
    assert c.get(f"/gis/api/comparison?run_id={rid}&rows=true").json()["run_id"] == str(rid)
    assert calls == [(None, False), (rid, True)]
    assert c.get(f"/gis/api/comparison?run_id={uuid.uuid4()}").status_code == 404
    assert c.get("/gis/api/comparison?rows=true").status_code == 400
