import httpx
import pytest

from app.geocode import geo
from app.geocode.normalize import normalize
from app.geocode.providers.brasilapi import BrasilApiProvider
from app.geocode.providers.cnefe import CnefeProvider, Row
from app.geocode.providers.nominatim import NominatimProvider, precision_from
from app.geocode.ratelimit import MinIntervalLimiter
from app.geocode.types import precision_rank
from app.geocode.viacep import ViaCep, enrich


class NoWait:
    def wait(self):
        pass


def client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


# --- rate limiter ----------------------------------------------------------------
def test_limiter_spaces_calls():
    t = [100.0]
    slept = []

    def sleep(d):
        slept.append(d)
        t[0] += d

    lim = MinIntervalLimiter(1.1, clock=lambda: t[0], sleep=sleep)
    times = []
    for _ in range(4):
        lim.wait()
        times.append(t[0])
    gaps = [b - a for a, b in zip(times, times[1:])]
    assert all(g >= 1.1 - 1e-9 for g in gaps)
    assert slept[0] == pytest.approx(1.1)


# --- geometry ----------------------------------------------------------------------
def test_haversine_known_distance():
    # Funchal 418: CNEFE vs Nominatim points from Tasks 1/5 (~90 m apart)
    d = geo.haversine_m(-23.594229, -46.689873, -23.5936301, -46.6905142)
    assert 80 < d < 100


def test_precision_rank_order():
    assert precision_rank("numero") < precision_rank("numero_aproximado") < precision_rank("cep") < precision_rank(None)


# --- BrasilAPI ---------------------------------------------------------------------
OK_BODY = {"cep": "04551060", "state": "SP", "city": "São Paulo", "neighborhood": "Vila Olímpia",
           "street": "Rua Funchal", "service": "open-cep",
           "location": {"type": "Point", "coordinates": {"longitude": "-46.6899264", "latitude": "-23.5941962"}}}
SERVICE_ERROR = {"name": "CepPromiseError", "message": "Todos os serviços de CEP retornaram erro.",
                 "type": "service_error", "errors": []}


@pytest.mark.parametrize("code,body,status,lat", [
    (200, OK_BODY, "ok", -23.5941962),
    (200, {**OK_BODY, "location": {"type": "Point", "coordinates": {}}}, "no_coordinates", None),
    (500, SERVICE_ERROR, "unavailable", None),
    (404, {"name": "CepPromiseError", "type": "service_error"}, "not_found", None),
    (429, {}, "unavailable", None),
    (400, {"message": "bad"}, "error", None),
])
def test_brasilapi_statuses(code, body, status, lat):
    p = BrasilApiProvider(client=client(lambda r: httpx.Response(code, json=body)), limiter=NoWait())
    r = p.geocode(normalize({"cep": "04551-060"}))
    assert r.status == status and r.lat == lat
    if status == "ok":
        assert r.precision == "cep" and "Rua Funchal" in r.matched_address


def test_brasilapi_without_cep_and_disabled():
    p = BrasilApiProvider(client=client(lambda r: pytest.fail("no call expected")), limiter=NoWait())
    assert p.geocode(normalize({"logradouro": "Rua A, 1"})).status == "not_found"
    p.enabled = False
    assert p.geocode(normalize({"cep": "04551060"})).status == "disabled"


def test_brasilapi_network_error_is_unavailable():
    def boom(req):
        raise httpx.ConnectError("down")
    p = BrasilApiProvider(client=client(boom), limiter=NoWait())
    assert p.geocode(normalize({"cep": "04551060"})).status == "unavailable"


# --- Nominatim -------------------------------------------------------------------------
def item(rank=30, house="418", typ="commercial", lat="-23.5936301", lon="-46.6905142"):
    return {"lat": lat, "lon": lon, "place_rank": rank, "type": typ, "addresstype": "building",
            "display_name": "E-Tower, 418, Rua Funchal", "address": {"house_number": house}}


@pytest.mark.parametrize("it,numero,expected", [
    (item(), 418, "numero"),
    (item(house="420"), 418, "logradouro"),       # building found, but not our number
    (item(rank=26), 418, "logradouro"),
    (item(rank=21, typ="postcode"), 418, "cep"),
    (item(rank=22, typ="suburb"), 418, "bairro"),
    (item(rank=16, typ="city"), 418, "municipio"),
])
def test_nominatim_precision(it, numero, expected):
    assert precision_from(it, numero) == expected


def test_nominatim_structured_then_postcode_and_params():
    calls = []

    def handler(req):
        calls.append(dict(req.url.params))
        return httpx.Response(200, json=[] if len(calls) == 1 else [item(rank=21, typ="postcode")])

    p = NominatimProvider(client=client(handler), limiter=NoWait())
    r = p.geocode(normalize({"logradouro": "R. Funchal, 418", "municipio": "São Paulo", "uf": "SP", "cep": "04551-060"}))
    assert r.status == "ok" and r.precision == "cep" and r.raw["query"] == "cep"
    assert calls[0]["street"] == "418 RUA FUNCHAL" and calls[0]["city"] == "SAO PAULO"
    assert calls[0]["state"] == "Sao Paulo" and calls[0]["countrycodes"] == "br"
    assert calls[1]["postalcode"] == "04551-060"


def test_nominatim_rate_limited_and_not_found():
    p = NominatimProvider(client=client(lambda r: httpx.Response(429)), limiter=NoWait())
    assert p.geocode(normalize({"cep": "04551060"})).status == "unavailable"
    p = NominatimProvider(client=client(lambda r: httpx.Response(200, json=[])), limiter=NoWait())
    r = p.geocode(normalize({"logradouro": "Rua X, 1", "municipio": "Santos"}))
    assert r.status == "not_found" and r.raw["tried"] == ["estruturada"]


def test_nominatim_uses_shared_limiter_by_default():
    from app.geocode.providers import nominatim
    assert NominatimProvider(client=client(lambda r: httpx.Response(200, json=[]))).limiter is nominatim.NOMINATIM_LIMITER
    assert nominatim.NOMINATIM_LIMITER.interval_s >= 1.0


# --- ViaCEP enrichment --------------------------------------------------------------------
VIACEP = {"cep": "04551-060", "logradouro": "Rua Funchal", "bairro": "Vila Olímpia",
          "localidade": "São Paulo", "uf": "SP", "ibge": "3550308"}


def test_viacep_lookup_statuses():
    v = ViaCep(client=client(lambda r: httpx.Response(200, json=VIACEP)), limiter=NoWait())
    assert v.lookup("04551060") == ("ok", VIACEP)
    v = ViaCep(client=client(lambda r: httpx.Response(200, json={"erro": "true"})), limiter=NoWait())
    assert v.lookup("99999999")[0] == "not_found"
    v = ViaCep(client=client(lambda r: httpx.Response(503)), limiter=NoWait())
    assert v.lookup("04551060")[0] == "unavailable"


def test_enrich_fills_only_missing_parts():
    fields = {"cep": "04551-060", "numero": "418"}
    addr = normalize(fields)
    new, filled = enrich(addr, fields, VIACEP)
    assert set(filled) == {"logradouro", "bairro", "municipio", "uf"}
    assert (new.logradouro_norm, new.numero, new.municipio, new.uf, new.cep) == (
        "RUA FUNCHAL", 418, "SAO PAULO", "SP", "04551060")
    assert "enriquecido_viacep" in new.warnings


def test_enrich_never_replaces_user_street():
    fields = {"logradouro": "Rua Outra, 10", "cep": "04551060"}
    new, filled = enrich(normalize(fields), fields, VIACEP)
    assert new.logradouro_norm == "RUA OUTRA" and "logradouro" not in filled
    assert new.municipio == "SAO PAULO"


def test_enrich_keeps_free_text_parts():
    fields = {"endereco": "Rua Funchal, 418 - Vila Olimpia, 04551-060"}
    addr = normalize(fields)
    new, filled = enrich(addr, fields, VIACEP)
    assert new.bairro == "VILA OLIMPIA" and new.numero == 418 and new.uf == "SP"


# --- CNEFE choice logic (no database) --------------------------------------------------------
def rows_funchal():
    mk = lambda n, lat, lon, nv=1, mod=None, loc="VILA OLIMPIA": Row("RUA FUNCHAL", n, mod, lat, lon, nv, "04551060", loc)
    return [mk(410, -23.5940, -46.6900), mk(418, -23.594229, -46.689873), mk(430, -23.5946, -46.6895),
            mk(411, -23.5939, -46.6902), mk(418, -23.5942, -46.6898, nv=2, mod="A")]


def test_cnefe_exact_number_prefers_modifier_then_quality():
    p = CnefeProvider(pool=None)
    a = normalize({"logradouro": "Rua Funchal, 418", "cep": "04551060"})
    r = p._choose(rows_funchal(), a.logradouro_candidates, a, 1.0, "t", {})
    assert (r.lat, r.precision, r.score) == (-23.594229, "numero", 1.0)
    a = normalize({"logradouro": "Rua Funchal, 418A", "cep": "04551060"})
    r = p._choose(rows_funchal(), a.logradouro_candidates, a, 1.0, "t", {})
    assert r.lat == -23.5942  # the 'A' row


def test_cnefe_interpolates_same_side():
    p = CnefeProvider(pool=None)
    a = normalize({"logradouro": "Rua Funchal, 424", "cep": "04551060"})
    r = p._choose(rows_funchal(), a.logradouro_candidates, a, 1.0, "t", {})
    assert r.precision == "numero_aproximado" and r.raw["entre"] == [418, 430]
    assert -23.5946 < r.lat < -23.594229  # between 418 and 430


def test_cnefe_street_centre_without_number_and_homonyms_rejected():
    p = CnefeProvider(pool=None)
    a = normalize({"logradouro": "Rua Funchal", "cep": "04551060"})
    r = p._choose(rows_funchal(), a.logradouro_candidates, a, 1.0, "t", {})
    assert r.precision == "logradouro"
    far = rows_funchal() + [Row("RUA FUNCHAL", 999, None, -23.70, -46.80, 1, "05000000", "OUTRO")]
    trace = {}
    assert p._choose(far, a.logradouro_candidates, a, 1.0, "t", trace) is None
    assert trace["reason"] == "logradouro_ambiguo"


def test_cnefe_homonyms_narrowed_by_bairro():
    p = CnefeProvider(pool=None)
    rows = rows_funchal() + [Row("RUA FUNCHAL", 418, None, -23.70, -46.80, 1, "05000000", "JARDIM LONGE")]
    a = normalize({"logradouro": "Rua Funchal, 418", "bairro": "Vila Olímpia"})
    r = p._choose(rows, a.logradouro_candidates, a, 0.95, "t", {})
    assert r.lat == -23.594229 and "ambiguo" not in r.raw
    b = normalize({"logradouro": "Rua Funchal, 418"})
    r = p._choose(rows, b.logradouro_candidates, b, 0.95, "t", {})
    assert r.raw["ambiguo"] == 2 and r.score == 0.4


def test_brasilapi_city_reference_point_is_municipio_precision():
    body = {**OK_BODY, "location": {"type": "Point", "coordinates": {"longitude": "-46.63611", "latitude": "-23.5475"}}}
    p = BrasilApiProvider(client=client(lambda r: httpx.Response(200, json=body)), limiter=NoWait())
    r = p.geocode(normalize({"cep": "04551-060"}))
    assert (r.status, r.precision, r.score) == ("ok", "municipio", 0.2)
    assert r.raw["provavel_centro_municipio"] is True


def test_limiter_spacing_holds_across_threads():
    """Batch rows run in parallel threads; the shared limiter must still space calls."""
    import threading
    import time
    lim = MinIntervalLimiter(0.05)
    stamps, lock = [], threading.Lock()

    def worker():
        for _ in range(3):
            lim.wait()
            with lock:
                stamps.append(time.monotonic())
    threads = [threading.Thread(target=worker) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    stamps.sort()
    assert len(stamps) == 12
    assert min(b - a for a, b in zip(stamps, stamps[1:])) >= 0.05 - 0.005
