import pytest

from app import config, provision


def test_defaults(monkeypatch):
    for var in ("FZL_GIS_DB_NAME", "FZL_GIS_DB_USER", "FZL_GIS_NOMINATIM_USER_AGENT",
                "FZL_GIS_NOMINATIM_ENABLED", "FZL_GIS_BRASILAPI_ENABLED"):
        monkeypatch.delenv(var, raising=False)
    s = config.load_settings()
    assert (s.db_name, s.db_user) == ("fzlgis", "fzlgis")
    assert s.nominatim_enabled and s.brasilapi_enabled
    assert s.nominatim_user_agent.startswith("fzlbpms-gis/")
    assert "@" not in s.nominatim_user_agent  # never personal data


@pytest.mark.parametrize("value,expected", [("0", False), ("false", False), ("off", False),
                                            ("1", True), ("TRUE", True), ("", True)])
def test_flags(monkeypatch, value, expected):
    monkeypatch.setenv("FZL_GIS_NOMINATIM_ENABLED", value)
    assert config.load_settings().nominatim_enabled is expected


@pytest.mark.parametrize("bad", ["fzl-gis", "FzlGis", "1gis", "gis;drop", 'a"b'])
def test_rejects_unsafe_identifiers(monkeypatch, bad):
    monkeypatch.setenv("FZL_GIS_DB_NAME", bad)
    with pytest.raises(ValueError):
        config.load_settings()


def test_conninfo_switches_to_admin(monkeypatch):
    monkeypatch.setenv("FZL_GIS_DB_PASS", "svc")
    monkeypatch.setenv("FZL_POSTGRES_USER", "postgres")
    monkeypatch.setenv("FZL_POSTGRES_PASSWORD", "adm")
    s = config.load_settings()
    assert s.conninfo()["user"] == "fzlgis" and s.conninfo()["password"] == "svc"
    admin = s.conninfo(admin=True, dbname="postgres")
    assert (admin["user"], admin["password"], admin["dbname"]) == ("postgres", "adm", "postgres")


def test_migration_files_ordered_and_unique():
    files = provision.migration_files()
    assert files, "no migrations found"
    assert files[0].name == "001_init.sql"
    assert [f.name for f in files] == sorted(f.name for f in files)


def test_duplicate_migration_numbers_rejected(tmp_path):
    (tmp_path / "001_a.sql").write_text("SELECT 1;")
    (tmp_path / "001_b.sql").write_text("SELECT 1;")
    with pytest.raises(RuntimeError):
        provision.migration_files(tmp_path)


def test_init_schema_has_core_tables():
    ddl = (provision.MIGRATIONS_DIR / "001_init.sql").read_text()
    for table in ("ibge_municipio", "cnefe_endereco", "cnefe_carga",
                  "geocode_cache", "geocode_run", "geocode_result"):
        assert f"CREATE TABLE {table}" in ddl


def test_wrong_admin_password_fails_fast(monkeypatch):
    import psycopg

    calls = []

    def fake_connect(**kw):
        calls.append(kw)
        raise psycopg.OperationalError('FATAL:  password authentication failed for user "postgres"')

    monkeypatch.setattr(provision.psycopg, "connect", fake_connect)
    monkeypatch.setattr(provision.time, "sleep", lambda s: pytest.fail("must not retry on auth failure"))
    with pytest.raises(RuntimeError, match="does not match"):
        provision.wait_for_postgres(config.load_settings(), timeout_s=60)
    assert len(calls) == 1
