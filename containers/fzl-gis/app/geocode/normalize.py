"""Address normalization (docs/features/gis-geocoding.md, Task 6).

Turns a messy spreadsheet address into the vocabulary of CNEFE 2022
(upper-case, no accents, full street types and titles) so the three providers,
the cache key and the comparison all see the same address.

Rules come from the SP data (Task 6 survey, 2026-12-06):
- street type (NOM_TIPO_SEGLOGR): RUA, AVENIDA, ESTRADA, ... and a few
  multi-word ones (ESTRADA MUNICIPAL, RUA PROJETADA, VIA DE PEDESTRE);
- title (NOM_TITULO_SEGLOGR) is a separate column in 14% of addresses
  (DOUTOR, SAO, PROFESSOR, NOSSA SENHORA, ...), but sometimes stays inside the
  name ("SAO ..." ~10.8k times). So we always offer both variants: with and
  without the title (`logradouro_candidates`, `nome_candidates`);
- number modifiers (DSC_MODIFICADOR): SN, A/B/C, FUNDOS, CASA n, KM.

Input fields (all optional, any case/accents): endereco (one free-text line),
logradouro, numero, complemento, bairro, municipio, uf, cep.
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from dataclasses import dataclass, field

from app.textnorm import norm_text

NORMALIZER_VERSION = "v1"  # part of address_key: bump when rules change

# --- vocabularies -----------------------------------------------------------

# Multi-word CNEFE street types (SP survey: those with >= 20 addresses),
# matched before single words, longest first.
MULTI_TIPOS = sorted([
    "ESTRADA MUNICIPAL", "VIA DE PEDESTRE", "RUA PROJETADA", "ESTRADA VICINAL",
    "1A TRAVESSA DA RUA", "2A TRAVESSA DA RUA", "3A TRAVESSA DA RUA", "4A TRAVESSA DA RUA",
    "5A TRAVESSA DA RUA", "RUA PARTICULAR", "ESTRADA VELHA", "TRAVESSA PARTICULAR",
    "1A TRAVESSA DA AVENIDA", "2A TRAVESSA DA AVENIDA", "3A TRAVESSA DA AVENIDA",
    "4A TRAVESSA DA AVENIDA", "SERVIDAO DE PASSAGEM", "1A TRAVESSA", "2A TRAVESSA",
    "3A TRAVESSA", "ESTRADA INTERMUNICIPAL", "AREA VERDE", "ANEL VIARIO", "VIA COLETORA",
    "AVENIDA MARGINAL", "ENTRADA PARTICULAR",
], key=lambda t: -len(t))

# Single-token abbreviations / spellings -> CNEFE street type.
TIPO_ALIASES = {
    "R": "RUA", "RUA": "RUA",
    "AV": "AVENIDA", "AVE": "AVENIDA", "AVN": "AVENIDA", "AVEN": "AVENIDA", "AVENIDA": "AVENIDA",
    "AL": "ALAMEDA", "ALAM": "ALAMEDA", "ALAMEDA": "ALAMEDA",
    "TV": "TRAVESSA", "TRAV": "TRAVESSA", "TRAVESSA": "TRAVESSA",
    "PC": "PRACA", "PCA": "PRACA", "PRACA": "PRACA",
    "EST": "ESTRADA", "ESTR": "ESTRADA", "ESTRADA": "ESTRADA",
    "ROD": "RODOVIA", "RODOVIA": "RODOVIA",
    "VIELA": "VIELA", "VLA": "VIELA",
    "PSG": "PASSAGEM", "PASS": "PASSAGEM", "PASSAGEM": "PASSAGEM",
    "LGO": "LARGO", "LG": "LARGO", "LARGO": "LARGO",
    "BC": "BECO", "BECO": "BECO",
    "LAD": "LADEIRA", "LADEIRA": "LADEIRA",
    "VD": "VIADUTO", "VIADUTO": "VIADUTO",
    "PQ": "PARQUE", "PRQ": "PARQUE", "PARQUE": "PARQUE",
    "ESC": "ESCADARIA", "ESCADARIA": "ESCADARIA", "ESCADAO": "ESCADAO",
    "CAM": "CAMINHO", "CAMINHO": "CAMINHO",
    "COND": "CONDOMINIO", "CONDOMINIO": "CONDOMINIO",
    "VIA": "VIA", "ACESSO": "ACESSO", "SERVIDAO": "SERVIDAO", "VILA": "VILA",
    "PASSEIO": "PASSEIO", "MARGINAL": "MARGINAL", "PROLONGAMENTO": "PROLONGAMENTO",
    "RUELA": "RUELA", "VEREDA": "VEREDA", "TRAVESSIA": "TRAVESSIA", "ENTRADA": "ENTRADA",
    "SITIO": "SITIO", "FAZENDA": "FAZENDA", "CHACARA": "CHACARA", "VICINAL": "VICINAL",
    "BAIRRO": "BAIRRO", "ASSENTAMENTO": "ASSENTAMENTO", "ESTANCIA": "ESTANCIA",
    "RANCHO": "RANCHO", "LOTEAMENTO": "LOTEAMENTO", "RESIDENCIAL": "RESIDENCIAL",
    "CORREGO": "CORREGO", "MODULO": "MODULO",
}

# Titles: the vocabulary of CNEFE's NOM_TITULO_SEGLOGR, generated from the SP
# data (data/titulos_cnefe.txt, 318 titles with >= 20 addresses, 58 of them
# multi-word such as PRIMEIRO TENENTE AVIADOR or PROFESSOR DOUTOR), plus a few
# common ones in case another state's file lacks them.
_TITULOS_FILE = Path(__file__).with_name("data") / "titulos_cnefe.txt"


def _load_titulos() -> frozenset[str]:
    words = {"DOUTOR", "DOUTORA", "SAO", "SANTO", "SANTA", "PADRE", "PROFESSOR", "PROFESSORA",
             "NOSSA SENHORA", "DOM", "DONA"}
    if _TITULOS_FILE.exists():
        for line in _TITULOS_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                words.add(line)
    return frozenset(words)


TITULOS = _load_titulos()
_TITULO_MAX_WORDS = max(len(t.split()) for t in TITULOS)

TITULO_ALIASES = {
    "DR": "DOUTOR", "DRA": "DOUTORA", "PROF": "PROFESSOR", "PROFA": "PROFESSORA",
    "PE": "PADRE", "PDE": "PADRE", "CEL": "CORONEL", "GAL": "GENERAL", "GEN": "GENERAL",
    "CAP": "CAPITAO", "CAPT": "CAPITAO", "STO": "SANTO", "STA": "SANTA", "S": "SAO",
    "ENG": "ENGENHEIRO", "ENGO": "ENGENHEIRO", "PRES": "PRESIDENTE", "MAL": "MARECHAL",
    "BRIG": "BRIGADEIRO", "DEP": "DEPUTADO", "SEN": "SENADOR", "VER": "VEREADOR",
    "TEN": "TENENTE", "MAJ": "MAJOR", "SGT": "SARGENTO", "CMTE": "COMANDANTE",
    "CMDT": "COMANDANTE", "DES": "DESEMBARGADOR", "MIN": "MINISTRO", "GOV": "GOVERNADOR",
    "ALM": "ALMIRANTE", "CONS": "CONSELHEIRO", "MONS": "MONSENHOR", "CARD": "CARDEAL",
    "COMEND": "COMENDADOR", "PREF": "PREFEITO", "SD": "SOLDADO", "REV": "REVERENDO",
    "VISC": "VISCONDE", "SRA": "SENHORA",
    "1O": "PRIMEIRO", "2O": "SEGUNDO", "3O": "TERCEIRO", "1A": "PRIMEIRA",
    "PRIM": "PRIMEIRO", "SEG": "SEGUNDO", "AV": "AVIADOR", "PM": "POLICIA MILITAR",
}
# Tokens that abbreviate "NOSSA SENHORA" on their own.
NOSSA_SENHORA_TOKENS = {"NSRA", "NSSRA"}

# Words that start a complement: everything from them on is not the street.
COMPLEMENTO_WORDS = {
    "APTO", "APT", "AP", "APARTAMENTO", "BLOCO", "BL", "CASA", "SALA", "SL", "CONJ",
    "CONJUNTO", "LOJA", "LJ", "ANDAR", "FUNDOS", "FDS", "FRENTE", "LOTE", "LT", "QUADRA",
    "QD", "BOX", "TERREO", "SOBRELOJA", "CX", "CAIXA",
}
NUMERO_MARKERS = {"N", "NO", "NR", "NRO", "NUM", "NUMERO"}

UF_NAMES = {
    "ACRE": "AC", "ALAGOAS": "AL", "AMAPA": "AP", "AMAZONAS": "AM", "BAHIA": "BA",
    "CEARA": "CE", "DISTRITO FEDERAL": "DF", "ESPIRITO SANTO": "ES", "GOIAS": "GO",
    "MARANHAO": "MA", "MATO GROSSO": "MT", "MATO GROSSO DO SUL": "MS", "MINAS GERAIS": "MG",
    "PARA": "PA", "PARAIBA": "PB", "PARANA": "PR", "PERNAMBUCO": "PE", "PIAUI": "PI",
    "RIO DE JANEIRO": "RJ", "RIO GRANDE DO NORTE": "RN", "RIO GRANDE DO SUL": "RS",
    "RONDONIA": "RO", "RORAIMA": "RR", "SANTA CATARINA": "SC", "SAO PAULO": "SP",
    "SERGIPE": "SE", "TOCANTINS": "TO",
}
UF_SIGLAS = set(UF_NAMES.values())

_SN = re.compile(r"\b(?:S\s*/\s*N(?:O\b)?|S\s+N\b(?=\s*(?:,|$))|SEM\s+NUMERO|SN)\b")
_CEP_IN_TEXT = re.compile(r"\b(\d{2})\.?(\d{3})-?(\d{3})\b")
_NUM_TOKEN = re.compile(r"^(\d{1,6})([A-Z])?$")


# --- small parsers ----------------------------------------------------------

def _clean(text) -> str:
    """norm_text + punctuation to spaces (keeps , / - for splitting)."""
    if text is None:
        return ""
    s = norm_text(str(text))
    s = s.replace("º", "O").replace("ª", "A")
    s = re.sub(r"(?<=\d)\.(?=\d{3}\b)", "", s)  # 1.578 -> 1578 (thousands)
    s = re.sub(r"[.;:()\[\]\"'´`]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def parse_cep(value) -> str | None:
    """'01310-100', '01.310-100', 1310100 (Excel ate the zero), '1310100.0' -> '01310100'."""
    if value is None:
        return None
    s = str(value).strip()
    if re.fullmatch(r"\d+\.0+", s):  # spreadsheet float
        s = s.split(".")[0]
    digits = re.sub(r"\D", "", s)
    if len(digits) == 7:
        digits = "0" + digits
    return digits if len(digits) == 8 and digits != "00000000" else None


def parse_uf(value) -> str | None:
    s = _clean(value)
    if not s:
        return None
    if s in UF_SIGLAS:
        return s
    return UF_NAMES.get(s)


def parse_numero(value) -> tuple[int | None, str | None, bool]:
    """-> (numero, modificador, sem_numero). '418', '418A', '418-A', '1.578',
    '418.0', 'S/N', 'KM 25', 'Nº 12' are understood."""
    if value is None:
        return None, None, False
    raw = str(value).strip()
    if re.fullmatch(r"\d+\.0+", raw):
        raw = raw.split(".")[0]
    if re.fullmatch(r"\d{1,3}(\.\d{3})+", raw):  # thousands separator
        raw = raw.replace(".", "")
    s = _clean(raw)
    if not s:
        return None, None, False
    if _SN.fullmatch(s) or s in {"SN", "S N", "0"}:
        return None, "SN", True
    m = re.fullmatch(r"KM\s*(\d{1,4})(?:\s*[,]\s*\d+)?", s)
    if m:
        return int(m.group(1)), "KM", False
    s = re.sub(r"^(?:NUMERO|NUM|NRO|NR|NO|N)\s*(?=\d)", "", s)
    m = re.fullmatch(r"(\d{1,6})\s*-?\s*([A-Z])?", s)
    if m:
        return int(m.group(1)), m.group(2), False
    m = re.match(r"(\d{1,6})\b", s)
    if m:
        return int(m.group(1)), None, False
    return None, None, False


# --- result -----------------------------------------------------------------

@dataclass
class NormalizedAddress:
    tipo: str | None = None
    titulo: str | None = None
    nome: str = ""
    numero: int | None = None
    modificador: str | None = None
    sem_numero: bool = False
    complemento: str | None = None
    bairro: str | None = None
    municipio: str | None = None
    uf: str | None = None
    cep: str | None = None
    warnings: list[str] = field(default_factory=list)
    # other (title, name) readings of the same street, e.g. ('TENENTE', 'CORONEL X')
    alt_splits: list[tuple[str, str]] = field(default_factory=list)

    @property
    def logradouro_norm(self) -> str:
        """Same form as cnefe_endereco.logradouro_norm: type + name, no title."""
        return " ".join(p for p in (self.tipo, self.nome) if p)

    def _splits(self) -> list[tuple[str | None, str]]:
        return [(self.titulo, self.nome)] + list(self.alt_splits)

    @property
    def logradouro_candidates(self) -> list[str]:
        """CNEFE logradouro_norm forms to try: for each title reading, first
        without the title (how CNEFE usually stores it), then with it."""
        out: list[str] = []
        for titulo, nome in self._splits():
            out.append(" ".join(p for p in (self.tipo, nome) if p))
            if titulo:
                out.append(" ".join(p for p in (self.tipo, titulo, nome) if p))
        return [c for i, c in enumerate(out) if c and c not in out[:i]]

    @property
    def nome_candidates(self) -> list[str]:
        out: list[str] = []
        for titulo, nome in self._splits():
            out.append(nome)
            if titulo:
                out.append(f"{titulo} {nome}".strip())
        return [c for i, c in enumerate(out) if c and c not in out[:i]]

    @property
    def street_text(self) -> str:
        """Human form for free-text providers (Nominatim): 'RUA DOUTOR ARNALDO'."""
        return " ".join(p for p in (self.tipo, self.titulo, self.nome) if p)

    @property
    def address_key(self) -> str:
        """Stable cache key: same address -> same key, whatever the input spelling."""
        parts = [
            NORMALIZER_VERSION, self.street_text, str(self.numero or ""), self.modificador or "",
            self.municipio or "", self.uf or "", self.cep or "",
        ]
        return hashlib.sha256("|".join(parts).encode()).hexdigest()[:32]

    @property
    def usable(self) -> bool:
        """Enough to try any provider: a street, or at least a CEP."""
        return bool(self.nome or self.cep)

    def as_dict(self) -> dict:
        return {
            "tipo": self.tipo, "titulo": self.titulo, "nome": self.nome,
            "logradouro_norm": self.logradouro_norm, "numero": self.numero,
            "modificador": self.modificador, "sem_numero": self.sem_numero,
            "complemento": self.complemento, "bairro": self.bairro,
            "municipio": self.municipio, "uf": self.uf, "cep": self.cep,
            "address_key": self.address_key, "warnings": list(self.warnings),
        }


# --- street line parsing ----------------------------------------------------

def _match_titulos(rest: list[str]) -> list[tuple[str, list[str]]]:
    """All CNEFE titles at the start of `rest`, longest first, after expanding
    abbreviations of the leading tokens ('PROF DR' -> 'PROFESSOR DOUTOR',
    '1O TEN' -> 'PRIMEIRO TENENTE', 'N SRA' -> 'NOSSA SENHORA'). Shorter
    splits matter: CNEFE stores 'RUA TENENTE CORONEL X' both as title
    'TENENTE CORONEL' + 'X' and as 'TENENTE' + 'CORONEL X'. At least one name
    word must remain, so 'RUA DOUTOR' keeps DOUTOR as the name."""
    expanded: list[str] = []
    window = rest[: _TITULO_MAX_WORDS + 1]
    for k, tok in enumerate(window):
        nxt = window[k + 1] if k + 1 < len(window) else ""
        if tok in NOSSA_SENHORA_TOKENS:
            expanded.append("NOSSA SENHORA")
        elif tok in {"N", "NS", "NSA"} and not expanded and nxt in {"SRA", "SENHORA"}:
            expanded.append("NOSSA")  # 'N SRA' only; a lone 'N' is a name ('VIELA N 1')
        else:
            expanded.append(TITULO_ALIASES.get(tok, tok))
    found = []
    for n in range(min(len(expanded), len(rest) - 1), 0, -1):
        candidate = " ".join(expanded[:n])
        if candidate in TITULOS:
            found.append((candidate, rest[n:]))
    return found


def _strip_tipo(tokens: list[str]) -> list[str]:
    joined = " ".join(tokens)
    for mt in MULTI_TIPOS:
        if joined == mt or joined.startswith(mt + " "):
            return tokens[len(mt.split()):]
    if tokens and tokens[0] in TIPO_ALIASES and len(tokens) > 1:
        return tokens[1:]
    return tokens


def _split_tipo_titulo_nome(tokens: list[str]) -> tuple[str | None, str | None, list[str]]:
    tipo = None
    i = 0
    joined = " ".join(tokens)
    for mt in MULTI_TIPOS:
        if joined == mt or joined.startswith(mt + " "):
            tipo, i = mt, len(mt.split())
            break
    if tipo is None and tokens and tokens[0] in TIPO_ALIASES and len(tokens) > 1:
        tipo, i = TIPO_ALIASES[tokens[0]], 1

    splits = _match_titulos(tokens[i:])
    if splits:
        return tipo, splits[0][0], splits[0][1]
    return tipo, None, tokens[i:]


def _cut_complemento(tokens: list[str]) -> tuple[list[str], list[str]]:
    """Cut at a complement word only when a house number comes before it
    ('AV PAULISTA 1578 APTO 52'). Without one, the word is part of the name:
    surnames like SALA ('RUA ARMANDO SALA 371') and 'AV STA CASA' are real
    CNEFE streets (Task 6 round-trip test)."""
    tipo, titulo, nome = _split_tipo_titulo_nome(tokens)
    start = len(tokens) - len(nome)
    seen_number = False
    for idx in range(start, len(tokens)):
        tok = tokens[idx]
        if seen_number and tok in COMPLEMENTO_WORDS:
            return tokens[:idx], tokens[idx:]
        if idx > start and _NUM_TOKEN.match(tok):
            seen_number = True
    return tokens, []


def parse_street_line(text: str, trailing_number: bool = True) -> dict:
    """'R. Dr. Arnaldo, 455 - apto 3' -> tipo/titulo/nome/numero/modificador/complemento.

    trailing_number=False: a number at the end (without comma) stays in the
    name. Used when the row has its own number column, because names such as
    'RUA SEM DENOMINACAO 3' end in a number (Task 6 round-trip test)."""
    s = _clean(text)
    out: dict = {"tipo": None, "titulo": None, "nome": "", "numero": None,
                 "modificador": None, "sem_numero": False, "complemento": None, "alt_splits": []}
    if not s:
        return out
    complemento: list[str] = []

    # " - " usually separates the street from the neighbourhood/complement.
    if " - " in s:
        s, after = s.split(" - ", 1)
        complemento.append(after.strip())

    if _SN.search(s):
        out["sem_numero"], out["modificador"] = True, "SN"
        s = _SN.sub(" ", s)

    head, _, tail = s.partition(",")
    tokens = head.replace("/", " ").split()
    tokens, comp = _cut_complemento(tokens)
    if comp:
        complemento.insert(0, " ".join(comp))

    numero = mod = None
    if tail.strip() and not out["sem_numero"]:
        numero, mod, sn = parse_numero(tail.split(",")[0])
        if sn:
            out["sem_numero"], mod = True, "SN"
        rest = tail.split(",", 1)
        extra = re.sub(r"^\s*(?:N|NO|NR|NUM|NUMERO)?\s*\d{1,6}\s*-?\s*[A-Z]?\b", "", rest[0]).strip()
        more = [x.strip() for x in [extra] + rest[1:] if x.strip()]
        complemento[0:0] = more
    elif trailing_number and not out["sem_numero"] and len(tokens) >= 3:
        # No comma: a trailing number is the house number ("AV PAULISTA 1578"),
        # unless it is part of the name ("RUA 57", "RUA 25 DE MARCO").
        if tokens[-2] == "KM" and tokens[-1].isdigit():
            numero, mod, tokens = int(tokens[-1]), "KM", tokens[:-2]
        else:
            m = _NUM_TOKEN.match(tokens[-1])
            if m and tokens[-2] not in {"DE", "DA", "DO"}:
                body = tokens[:-1]
                if body and body[-1] in NUMERO_MARKERS:
                    body = body[:-1]
                if len(body) >= 2 or (len(body) == 1 and body[0] not in TIPO_ALIASES):
                    numero, mod, tokens = int(m.group(1)), m.group(2), body

    tipo, titulo, nome_tokens = _split_tipo_titulo_nome(tokens)
    out.update(tipo=tipo, titulo=titulo, nome=" ".join(nome_tokens), numero=numero)
    if titulo:
        out["alt_splits"] = [(t, " ".join(n)) for t, n in _match_titulos(_strip_tipo(tokens))[1:]]
    if mod and not out["modificador"]:
        out["modificador"] = mod
    if complemento:
        out["complemento"] = " - ".join(c for c in complemento if c) or None
    return out


def _parse_free_address(text: str) -> dict:
    """One-line address: 'Rua Funchal, 418 - Vila Olímpia, São Paulo - SP, 04551-060'."""
    raw = norm_text(str(text))
    out: dict = {}
    m = _CEP_IN_TEXT.search(raw)  # before _clean, which drops the dot in 01.310-100
    if m:
        out["cep"] = parse_cep("".join(m.groups()))
        raw = raw[: m.start()] + raw[m.end():]
    s = re.sub(r"\bCEP\b:?", " ", _clean(raw))
    s = re.sub(r"\s+", " ", s).strip(" ,-")
    m = re.search(r"(?:[,/-]|\s)\s*([A-Z]{2})\s*$", s)
    if m and m.group(1) in UF_SIGLAS:
        out["uf"] = m.group(1)
        s = s[: m.start()].strip(" ,-/")
    parts = [p.strip() for p in re.split(r",| - ", s) if p.strip()]
    if not parts:
        return out
    street = parts.pop(0)
    if parts and re.match(r"^(?:N|NO|NR|NUM|NUMERO)?\s*\d{1,6}\s*-?\s*[A-Z]?$|^S\s*/?\s*N$", parts[0]):
        street = f"{street}, {parts.pop(0)}"
    out["logradouro"] = street
    if parts:
        out["municipio"] = parts.pop(-1)
    if parts:
        out["bairro"] = parts[-1]
    return out


# --- entry point ------------------------------------------------------------

def normalize(fields: dict) -> NormalizedAddress:
    """Normalize one input row. Unknown keys are ignored; empty values are skipped."""
    f = {k: v for k, v in (fields or {}).items() if v is not None and str(v).strip() != ""}
    if "endereco" in f:
        for k, v in _parse_free_address(f["endereco"]).items():
            f.setdefault(k, v)  # explicit columns win over the free text

    addr = NormalizedAddress()
    st = parse_street_line(f.get("logradouro", ""), trailing_number="numero" not in f)
    addr.tipo, addr.titulo, addr.nome = st["tipo"], st["titulo"], st["nome"]
    addr.numero, addr.modificador, addr.sem_numero = st["numero"], st["modificador"], st["sem_numero"]
    addr.complemento = st["complemento"]
    addr.alt_splits = st["alt_splits"]

    if "numero" in f:  # an explicit number column wins over one found in the street text
        n, mod, sn = parse_numero(f["numero"])
        if n is not None or sn:
            addr.numero, addr.modificador, addr.sem_numero = n, mod, sn
        else:
            addr.warnings.append("numero_ilegivel")
    if f.get("complemento"):
        extra = _clean(f["complemento"])
        addr.complemento = " - ".join(x for x in (addr.complemento, extra) if x) or None

    addr.bairro = _clean(f.get("bairro")) or None
    municipio = _clean(f.get("municipio"))
    m = re.fullmatch(r"(.+?)\s*[/-]\s*([A-Z]{2})", municipio)  # 'SAO PAULO/SP', 'SANTOS - SP'
    if m and m.group(2) in UF_SIGLAS:
        municipio = m.group(1)
        f.setdefault("uf", m.group(2))
    addr.municipio = municipio or None

    if "uf" in f:
        addr.uf = parse_uf(f["uf"])
        if addr.uf is None:
            addr.warnings.append("uf_invalida")
    if "cep" in f:
        addr.cep = parse_cep(f["cep"])
        if addr.cep is None:
            addr.warnings.append("cep_invalido")

    if not addr.nome:
        addr.warnings.append("sem_logradouro")
    elif addr.tipo is None:
        addr.warnings.append("tipo_ausente")
    if addr.numero is None and not addr.sem_numero and addr.nome:
        addr.warnings.append("sem_numero_informado")
    if not addr.municipio and not addr.cep:
        addr.warnings.append("sem_municipio_nem_cep")
    return addr
