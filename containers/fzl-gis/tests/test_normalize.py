import pytest

from app.geocode.normalize import normalize, parse_cep, parse_numero, parse_street_line, parse_uf


# --- CEP ---------------------------------------------------------------------
@pytest.mark.parametrize("value,expected", [
    ("04551-060", "04551060"),
    ("04551060", "04551060"),
    ("01.310-100", "01310100"),
    (1310100, "01310100"),        # Excel dropped the leading zero
    ("1310100.0", "01310100"),    # ... and stored it as a float
    (" 13083-970 ", "13083970"),
    ("123", None), ("00000-000", None), ("", None), (None, None),
])
def test_parse_cep(value, expected):
    assert parse_cep(value) == expected


# --- UF ----------------------------------------------------------------------
@pytest.mark.parametrize("value,expected", [
    ("SP", "SP"), ("sp", "SP"), ("São Paulo", "SP"), ("Rio Grande do Sul", "RS"), ("XX", None),
])
def test_parse_uf(value, expected):
    assert parse_uf(value) == expected


# --- número ------------------------------------------------------------------
@pytest.mark.parametrize("value,expected", [
    ("418", (418, None, False)),
    (418, (418, None, False)),
    ("418.0", (418, None, False)),
    ("1.578", (1578, None, False)),
    ("418A", (418, "A", False)),
    ("418-B", (418, "B", False)),
    ("Nº 12", (12, None, False)),
    ("n. 12", (12, None, False)),
    ("S/N", (None, "SN", True)),
    ("s/nº", (None, "SN", True)),
    ("SN", (None, "SN", True)),
    ("sem número", (None, "SN", True)),
    ("0", (None, "SN", True)),
    ("Km 25", (25, "KM", False)),
    ("", (None, None, False)),
    ("abc", (None, None, False)),
])
def test_parse_numero(value, expected):
    assert parse_numero(value) == expected


# --- street line -------------------------------------------------------------
@pytest.mark.parametrize("text,tipo,titulo,nome,numero,mod", [
    ("Rua Funchal, 418", "RUA", None, "FUNCHAL", 418, None),
    ("R. Funchal 418", "RUA", None, "FUNCHAL", 418, None),
    ("R.Funchal,418", "RUA", None, "FUNCHAL", 418, None),
    ("Av. Paulista, 1.578", "AVENIDA", None, "PAULISTA", 1578, None),
    ("AV PAULISTA 1578", "AVENIDA", None, "PAULISTA", 1578, None),
    ("Avenida Paulista nº 1578", "AVENIDA", None, "PAULISTA", 1578, None),
    ("R. Dr. Arnaldo, 455", "RUA", "DOUTOR", "ARNALDO", 455, None),
    ("Av. Dr. Arnaldo 455", "AVENIDA", "DOUTOR", "ARNALDO", 455, None),
    ("Av Santo Amaro, 3000", "AVENIDA", "SANTO", "AMARO", 3000, None),
    ("Av. Sto. Amaro 3000", "AVENIDA", "SANTO", "AMARO", 3000, None),
    ("Pça da Sé, s/n", "PRACA", None, "DA SE", None, "SN"),
    ("Praça da Sé S/N", "PRACA", None, "DA SE", None, "SN"),
    ("Rua 25 de Março, 300", "RUA", None, "25 DE MARCO", 300, None),
    ("Rua 25 de Março 300", "RUA", None, "25 DE MARCO", 300, None),
    ("Av. 9 de Julho", "AVENIDA", None, "9 DE JULHO", None, None),
    ("Rua 57", "RUA", None, "57", None, None),
    ("Rodovia Anhanguera Km 25", "RODOVIA", None, "ANHANGUERA", 25, "KM"),
    ("Rua Funchal, 418A", "RUA", None, "FUNCHAL", 418, "A"),
    ("Al. Santos, 200", "ALAMEDA", None, "SANTOS", 200, None),
    ("Tv. Ouvidor, 10", "TRAVESSA", None, "OUVIDOR", 10, None),
    ("Estr. Municipal do Barro Branco, 5", "ESTRADA", None, "MUNICIPAL DO BARRO BRANCO", 5, None),
    ("Estrada Municipal Barro Branco, 5", "ESTRADA MUNICIPAL", None, "BARRO BRANCO", 5, None),
    ("Rua Nossa Senhora da Saúde, 10", "RUA", "NOSSA SENHORA", "DA SAUDE", 10, None),
    ("R. N. Sra. da Saúde 10", "RUA", "NOSSA SENHORA", "DA SAUDE", 10, None),
    ("Funchal, 418", None, None, "FUNCHAL", 418, None),
    ("Rua Doutor", "RUA", None, "DOUTOR", None, None),  # a title alone is a name
])
def test_parse_street_line(text, tipo, titulo, nome, numero, mod):
    st = parse_street_line(text)
    assert (st["tipo"], st["titulo"], st["nome"], st["numero"], st["modificador"]) == (tipo, titulo, nome, numero, mod)


@pytest.mark.parametrize("text,numero,complemento", [
    ("Av. Paulista, 1578 apto 52", 1578, "APTO 52"),
    ("Av. Paulista 1578 apto 52", 1578, "APTO 52"),
    ("Rua Funchal, 418, 5º andar", 418, "5O ANDAR"),
    ("Rua Funchal, 418 - Vila Olímpia", 418, "VILA OLIMPIA"),
    ("Rua X 10 Casa 2", 10, "CASA 2"),
])
def test_complemento_split(text, numero, complemento):
    st = parse_street_line(text)
    assert st["numero"] == numero
    assert st["complemento"] == complemento


# --- full normalize ------------------------------------------------------------
def test_columns_input():
    a = normalize({"logradouro": "R. Dr. Arnaldo", "numero": "455", "bairro": "Cerqueira César",
                   "municipio": "São Paulo", "uf": "sp", "cep": "1246903"})
    assert (a.tipo, a.titulo, a.nome, a.numero) == ("RUA", "DOUTOR", "ARNALDO", 455)
    assert (a.bairro, a.municipio, a.uf, a.cep) == ("CERQUEIRA CESAR", "SAO PAULO", "SP", "01246903")
    assert a.logradouro_norm == "RUA ARNALDO"  # CNEFE form (title in its own column)
    assert a.logradouro_candidates == ["RUA ARNALDO", "RUA DOUTOR ARNALDO"]
    assert a.nome_candidates == ["ARNALDO", "DOUTOR ARNALDO"]
    assert a.street_text == "RUA DOUTOR ARNALDO"
    assert a.warnings == []


def test_explicit_number_column_wins():
    a = normalize({"logradouro": "Rua Funchal, 418", "numero": "420"})
    assert a.numero == 420


def test_free_text_address():
    a = normalize({"endereco": "Rua Funchal, 418 - Vila Olímpia, São Paulo - SP, 04551-060"})
    assert (a.logradouro_norm, a.numero, a.bairro, a.municipio, a.uf, a.cep) == (
        "RUA FUNCHAL", 418, "VILA OLIMPIA", "SAO PAULO", "SP", "04551060")


def test_free_text_with_dotted_cep_and_slash_uf():
    a = normalize({"endereco": "Av. Paulista, 1.578, Bela Vista, São Paulo/SP CEP 01.310-200"})
    assert (a.logradouro_norm, a.numero, a.municipio, a.uf, a.cep) == (
        "AVENIDA PAULISTA", 1578, "SAO PAULO", "SP", "01310200")


def test_municipio_with_uf_suffix():
    a = normalize({"logradouro": "Rua A, 1", "municipio": "Santos - SP"})
    assert (a.municipio, a.uf) == ("SANTOS", "SP")


def test_same_address_same_key_whatever_the_spelling():
    keys = {
        normalize({"logradouro": "R. Dr. Arnaldo, 455", "municipio": "São Paulo", "uf": "SP"}).address_key,
        normalize({"logradouro": "RUA DOUTOR ARNALDO", "numero": 455, "municipio": "sao paulo", "uf": "São Paulo"}).address_key,
        normalize({"endereco": "Rua Doutor Arnaldo, 455, São Paulo - SP"}).address_key,
    }
    assert len(keys) == 1
    other = normalize({"logradouro": "Rua Doutor Arnaldo, 456", "municipio": "São Paulo", "uf": "SP"})
    assert other.address_key not in keys


def test_warnings():
    a = normalize({"logradouro": "Funchal", "cep": "123", "uf": "XX"})
    assert set(a.warnings) >= {"cep_invalido", "uf_invalida", "tipo_ausente", "sem_numero_informado",
                               "sem_municipio_nem_cep"}
    assert normalize({"cep": "04551-060"}).usable
    assert not normalize({"bairro": "Centro"}).usable


def test_empty_values_are_ignored():
    a = normalize({"logradouro": "Rua Funchal", "numero": "", "cep": None, "municipio": "  "})
    assert (a.numero, a.cep, a.municipio) == (None, None, None)


def test_as_dict_roundtrip_keys():
    d = normalize({"logradouro": "Rua Funchal, 418"}).as_dict()
    assert {"logradouro_norm", "address_key", "warnings", "numero"} <= set(d)


def test_number_column_keeps_trailing_number_in_name():
    # Real CNEFE names end in numbers; with a separate number column, keep them.
    a = normalize({"logradouro": "Rua Sem Denominacao 3", "numero": "800"})
    assert (a.logradouro_norm, a.numero) == ("RUA SEM DENOMINACAO 3", 800)
    b = normalize({"logradouro": "Rua Sem Denominacao 3, 800"})
    assert (b.logradouro_norm, b.numero) == ("RUA SEM DENOMINACAO 3", 800)


@pytest.mark.parametrize("text,titulo,nome", [
    ("R. Primeiro Tenente Aviador Aurelio Vieira Sampaio, 107", "PRIMEIRO TENENTE AVIADOR", "AURELIO VIEIRA SAMPAIO"),
    ("R. 1º Ten. Av. Aurelio Vieira Sampaio, 107", "PRIMEIRO TENENTE AVIADOR", "AURELIO VIEIRA SAMPAIO"),
    ("Av. Prof. Dr. Orlando Marques de Paiva, 87", "PROFESSOR DOUTOR", "ORLANDO MARQUES DE PAIVA"),
    ("Rua Ten. Cel. Carlos da Silva, 5", "TENENTE CORONEL", "CARLOS DA SILVA"),
    ("Rua Sgt. PM Joao Silva, 5", "SARGENTO POLICIA MILITAR", "JOAO SILVA"),
    ("R. N. Sra. da Saude 10", "NOSSA SENHORA", "DA SAUDE"),
    ("R. NSra da Saude 10", "NOSSA SENHORA", "DA SAUDE"),
])
def test_multi_word_titles_from_cnefe_vocabulary(text, titulo, nome):
    st = parse_street_line(text)
    assert (st["titulo"], st["nome"]) == (titulo, nome)


def test_shorter_title_split_is_also_a_candidate():
    # CNEFE stores some as title TENENTE + name 'CORONEL ...'.
    a = normalize({"logradouro": "Rua Tenente Coronel Alexandre Marcondes, 393"})
    assert a.titulo == "TENENTE CORONEL"
    assert "RUA CORONEL ALEXANDRE MARCONDES" in a.logradouro_candidates
    assert a.logradouro_candidates[0] == "RUA ALEXANDRE MARCONDES"


def test_complement_word_right_after_title_is_a_name():
    a = normalize({"logradouro": "Av Sta. Casa nº 51"})
    assert (a.tipo, a.titulo, a.nome, a.numero) == ("AVENIDA", "SANTA", "CASA", 51)


def test_multi_word_type_from_cnefe():
    a = normalize({"logradouro": "Avenida Marginal Manoel de Oliveira, 100"})
    assert (a.tipo, a.nome) == ("AVENIDA MARGINAL", "MANOEL DE OLIVEIRA")
    b = normalize({"logradouro": "1ª Travessa da Rua Bahia, 10"})
    assert (b.tipo, b.nome) == ("1A TRAVESSA DA RUA", "BAHIA")


@pytest.mark.parametrize("text,nome,numero", [
    ("Rua Armando Sala 371", "ARMANDO SALA", 371),        # surname, not "sala 371"
    ("R Dr. Marcio Tadeu Sala, 203", "MARCIO TADEU SALA", 203),
    ("Viela N 1 nº 16", "N 1", 16),                       # a lone N is not "Nossa"
])
def test_real_cnefe_names_that_look_like_complements(text, nome, numero):
    st = parse_street_line(text)
    assert (st["nome"], st["numero"]) == (nome, numero)


def test_rural_types():
    a = normalize({"logradouro": "Bairro Dona Hercilia Hessel de Assis, 241"})
    assert (a.tipo, a.titulo, a.nome, a.numero) == ("BAIRRO", "DONA", "HERCILIA HESSEL DE ASSIS", 241)
