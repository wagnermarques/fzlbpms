"""Round-trip check of the address normalizer against real CNEFE data.

Takes a random sample of loaded CNEFE addresses, writes each one the messy
way people type them in spreadsheets (abbreviated types/titles, title case,
CEP without the leading zero, "nº", number in the street or in its own
column), normalizes it, and checks that it maps back to the same CNEFE record
(CEP + logradouro candidate + number). Used in Task 6; rerun after changing
app/geocode/normalize.py.

    docker exec -i -u gis fzl-gis python - [seed] [sample_pct] [limit] \
        < containers/fzl-gis/tools/normalize_roundtrip.py
    # e.g. ... python - 5 0.05 5000  -> 5,000 rows, seed 5
"""
import sys
import random, collections, psycopg
from app.config import load_settings
from app.geocode.normalize import normalize
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 2026
PCT = float(sys.argv[2]) if len(sys.argv) > 2 else 0.03
LIMIT = int(sys.argv[3]) if len(sys.argv) > 3 else 3000
random.seed(SEED)
ABBR_T = {"RUA": ["R.", "Rua", "R"], "AVENIDA": ["Av.", "Av", "Avenida"], "ALAMEDA": ["Al.", "Alameda"],
          "TRAVESSA": ["Tv.", "Trav.", "Travessa"], "PRACA": ["Pça", "Praça", "Pç."], "ESTRADA": ["Estr.", "Estrada"]}
ABBR_TIT = {"DOUTOR": ["Dr.", "Doutor"], "PROFESSOR": ["Prof.", "Professor"], "PADRE": ["Pe.", "Padre"],
            "SANTO": ["Sto.", "Santo"], "SANTA": ["Sta.", "Santa"], "CORONEL": ["Cel.", "Coronel"],
            "GENERAL": ["Gal.", "General"], "SAO": ["São", "S."], "ENGENHEIRO": ["Eng.", "Engenheiro"], "PROFESSOR DOUTOR": ["Prof. Dr.", "Professor Doutor"], "TENENTE CORONEL": ["Ten. Cel.", "Tenente Coronel"], "NOSSA SENHORA": ["N. Sra.", "Nossa Senhora"], "PROFESSORA": ["Profa.", "Professora"]}
def messy(word_map, w):
    return random.choice(word_map.get(w, [w.title()]))
cfg = load_settings()
with psycopg.connect(**cfg.conninfo()) as conn:
    rows = conn.execute("""SELECT e.id, e.tipo_logradouro, e.titulo_logradouro, e.nome_logradouro, e.numero, e.cep, m.nome
        FROM cnefe_endereco e TABLESAMPLE BERNOULLI (%s) REPEATABLE (%s) JOIN ibge_municipio m USING (cod_municipio)
        WHERE e.numero > 0 AND e.nome_logradouro IS NOT NULL AND e.tipo_logradouro IS NOT NULL LIMIT %s""", (PCT, SEED, LIMIT)).fetchall()
    stats = collections.Counter(); fails = []
    for rid, tipo, tit, nome, num, cep, mun in rows:
        street = " ".join(x for x in [messy(ABBR_T, tipo), messy(ABBR_TIT, tit) if tit else None, nome.title()] if x)
        style = random.choice(["comma", "space", "no", "column"])
        cep_in = random.choice([cep, f"{cep[:5]}-{cep[5:]}", str(int(cep))])
        f = {"municipio": mun, "uf": random.choice(["SP", "São Paulo"]), "cep": cep_in}
        if style == "comma": f["logradouro"] = f"{street}, {num}"
        elif style == "space": f["logradouro"] = f"{street} {num}"
        elif style == "no": f["logradouro"] = f"{street} nº {num}"
        else: f["logradouro"], f["numero"] = street, str(num)
        a = normalize(f)
        hit = None
        for cand in a.logradouro_candidates:
            r = conn.execute("SELECT id FROM cnefe_endereco WHERE cep=%s AND logradouro_norm=%s AND numero=%s", (a.cep, cand, a.numero)).fetchall()
            if any(x[0] == rid for x in r): hit = cand; break
        key = "hit_first_candidate" if hit == (a.logradouro_candidates[0] if a.logradouro_candidates else None) else ("hit_second_candidate" if hit else "miss")
        stats[key] += 1; stats["with_title"] += bool(tit)
        if not hit and len(fails) < 25: fails.append((f.get("logradouro"), f.get("numero"), tipo, tit, nome, a.as_dict()["logradouro_norm"], a.numero, a.cep))
    print(len(rows), dict(stats)); print("hit rate %.2f%%" % (100 * (len(rows) - stats["miss"]) / len(rows)))
    for x in fails: print("MISS", x)
