from fastapi.testclient import TestClient

from app import main


def test_health_ok(monkeypatch):
    monkeypatch.setattr(main, "db_status", lambda: {"ok": True, "postgis": False, "migrations": ["001_init.sql"]})
    r = TestClient(main.app).get("/gis/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok" and body["service"] == "fzl-gis"
    assert set(body["providers"]) == {"cnefe", "brasilapi", "nominatim", "viacep_enrichment"}


def test_health_degraded_when_db_down(monkeypatch):
    monkeypatch.setattr(main, "db_status", lambda: {"ok": False, "error": "OperationalError"})
    r = TestClient(main.app).get("/gis/api/health")
    assert r.status_code == 503
    assert r.json()["status"] == "degraded"
