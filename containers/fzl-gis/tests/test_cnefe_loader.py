import httpx
import pytest

from app import textnorm, ufs
from app.cnefe import loader

REAL_HEADER = ";".join(loader.CNEFE_COLUMNS[:-1] + ["COD_TIPO_ESPECI"]) + "\r\n"


def test_zip_name():
    assert loader.zip_name("sp") == "35_SP.zip"
    assert loader.zip_name("RR") == "14_RR.zip"
    with pytest.raises(ValueError):
        loader.zip_name("XX")


def test_uf_table_complete():
    assert len(ufs.UF_CODES) == 27
    assert ufs.UF_BY_CODE[35] == "SP"


def test_header_accepts_published_and_dictionary_spelling():
    loader.check_header(REAL_HEADER)  # as published (truncated last column)
    loader.check_header(";".join(loader.CNEFE_COLUMNS) + "\n")  # dictionary spelling


@pytest.mark.parametrize("bad", ["A;B;C\r\n", REAL_HEADER.replace("CEP", "ZIP"), REAL_HEADER.replace(";", ",")])
def test_header_rejects_other_layouts(bad):
    with pytest.raises(ValueError):
        loader.check_header(bad)


def test_norm_text():
    assert textnorm.norm_text("  São   Paulo ") == "SAO PAULO"
    assert textnorm.norm_text("Mogi das Cruzes") == "MOGI DAS CRUZES"
    assert textnorm.norm_text("Embu-Guaçu") == "EMBU-GUACU"
    assert textnorm.norm_text(None) == ""


def test_fetch_municipios_parses_ibge_payload():
    payload = [{"id": 3550308, "nome": "São Paulo"}, {"id": 3509502, "nome": "Campinas"}]
    transport = httpx.MockTransport(lambda req: httpx.Response(200, json=payload))
    with httpx.Client(transport=transport) as client:
        rows = loader.fetch_municipios("sp", client)
    assert rows[0] == (3550308, 35, "SP", "São Paulo", "SAO PAULO")
    assert len(rows) == 2


def test_ensure_zip_downloads_then_reuses(tmp_path):
    calls = []

    def handler(req):
        calls.append(str(req.url))
        return httpx.Response(200, content=b"PK-fake", headers={"content-length": "7"})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        path = loader.ensure_zip("RR", tmp_path, client)
        assert path.read_bytes() == b"PK-fake" and path.name == "14_RR.zip"
        assert calls[0].endswith("/Arquivos_CNEFE/CSV/UF/14_RR.zip")
        loader.ensure_zip("RR", tmp_path, client)  # already there: no second request
    assert len(calls) == 1
    assert not list(tmp_path.glob("*.part"))


def test_ensure_zip_rejects_truncated_download(tmp_path):
    transport = httpx.MockTransport(
        lambda req: httpx.Response(200, content=b"short", headers={"content-length": "999"})
    )
    with httpx.Client(transport=transport) as client, pytest.raises(RuntimeError, match="incomplete"):
        loader.ensure_zip("RR", tmp_path, client)
    assert not list(tmp_path.iterdir())  # no partial file left behind


def test_group_insert_keeps_best_point_and_groups_by_address():
    sql = loader.GROUP_INSERT
    assert "GROUP BY s.cod_municipio, s.cep, s.tipo, s.titulo, s.nome, s.num, s.modificador" in sql
    assert "ORDER BY s.nv" in sql  # best NV_GEO_COORD level first


def test_cep_summary_uses_median_and_flags_generic():
    sql = loader.CEP_INSERT
    assert "percentile_cont(0.5) WITHIN GROUP (ORDER BY lat)" in sql
    assert "> %(generic_m)s" in sql
    assert loader.GENERIC_CEP_SPREAD_M == 2000
