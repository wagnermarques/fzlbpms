"""End-to-end smoke test of a running fzl-gis (Task 9).

    python -m app.smoke [--base-url URL] [--strict] [--keep-run] [--csv FILE]

Runs inside the container (bin/gis-smoke-test.sh) against the real service,
database and external APIs, with the sample file samples/enderecos-sp-exemplo.csv:

  1. health: database reachable, migrations applied
  2. tabular: CSV -> xlsx -> CSV keeps every value
  3. run + batch (compare mode) with expectations per row; CNEFE checks are
     hard (local data), external providers are soft: `unavailable` only
     warns, since BrasilAPI and Nominatim go down without notice
  4. run summary counts every row
  5. the same batch again: external answers from the cache, much faster
  6. cascade mode stops at CNEFE when it answers at street-number level
The smoke run is deleted at the end (unless --keep-run), so it does not mix
with real files in the comparison.

Exit code: 0 all hard checks passed, 1 a hard check failed (or a warning
with --strict), 2 the service is unreachable.
"""
from __future__ import annotations

import argparse
import csv
import io
import sys
import time
from pathlib import Path

import httpx

from app.geocode.geo import haversine_m
from app.tabular import decode_text, sniff_delimiter

SAMPLE = Path(__file__).resolve().parent.parent / "samples" / "enderecos-sp-exemplo.csv"
COLUMNS = ("logradouro", "numero", "complemento", "bairro", "municipio", "uf", "cep")
SP_BBOX = (-25.4, -19.7, -53.2, -44.1)  # lat_min, lat_max, lon_min, lon_max

# id -> expectations for CNEFE (hard) and the row as a whole.
#   precision: CNEFE precision expected; near: (lat, lon, metres) known point
#   matched: text in CNEFE's matched address; step: text in CNEFE's step
#   reason: CNEFE not_found reason; filled: ViaCEP fields filled
EXPECT = {
    1: {"precision": "numero", "near": (-23.594229, -46.689873, 30), "matched": "RUA FUNCHAL, 418"},
    2: {"precision": "numero", "matched": "AVENIDA PAULISTA, 1578"},
    3: {"precision": "numero", "near": (-23.554397, -46.6706, 30), "matched": "AVENIDA DOUTOR ARNALDO, 455",
        "step": "tipo_diferente"},
    4: {"precision": "numero", "matched": "RUA AUGUSTA, 2690"},
    5: {"precision": "numero", "matched": "RUA FUNCHAL, 418", "step": "aproximado"},
    6: {"precision": "numero_aproximado", "matched": "AVENIDA PAULISTA, ~1561"},
    7: {"precision": "numero", "near": (-23.594229, -46.689873, 30), "filled": {"logradouro", "municipio"}},
    8: {"precision": "logradouro", "matched": "PRACA DA SE"},
    9: {"precision": "numero", "matched": "RUA CARLOS GOMES, 241"},
    10: {"precision": "numero", "matched": "ANNA COSTA, 340"},
    11: {"status": "not_found", "reason": "uf_nao_carregada"},
    12: {"status": "not_found", "reason": "endereco_insuficiente", "best": None},
}


class Report:
    def __init__(self, strict: bool):
        self.strict, self.fails, self.warns = strict, 0, 0

    def ok(self, msg):
        print(f"  ok    {msg}")

    def fail(self, msg):
        self.fails += 1
        print(f"  FAIL  {msg}")

    def warn(self, msg):
        self.warns += 1
        print(f"  warn  {msg}")

    def check(self, cond, msg, detail=""):
        (self.ok if cond else self.fail)(msg if cond else f"{msg} -- {detail}")
        return cond

    @property
    def exit_code(self) -> int:
        return 1 if self.fails or (self.strict and self.warns) else 0


def read_rows(path: Path) -> list[dict]:
    text = decode_text(path.read_bytes())
    return list(csv.DictReader(io.StringIO(text, newline=""), delimiter=sniff_delimiter(text)))


def to_batch_rows(rows: list[dict]) -> list[dict]:
    return [{"ref": int(r["id"]), **{k: r[k] for k in COLUMNS if r.get(k)}} for r in rows]


def check_row(rep: Report, row: dict, exp: dict) -> None:
    ref, c = row["ref"], row["results"]["cnefe"]
    raw = c.get("raw") or {}
    tag = f"#{ref:<2}"
    if "status" in exp:
        rep.check(c["status"] == exp["status"] and raw.get("reason") == exp["reason"],
                  f"{tag} cnefe {exp['status']} ({exp['reason']})", f"got {c['status']} {raw.get('reason')}")
    else:
        good = c["status"] == "ok" and c["precision"] == exp["precision"]
        rep.check(good, f"{tag} cnefe {exp['precision']}: {c.get('matched_address')}",
                  f"got {c['status']} {c['precision']} {raw.get('reason', '')}")
        if good:
            lat, lon = c["lat"], c["lon"]
            rep.check(SP_BBOX[0] < lat < SP_BBOX[1] and SP_BBOX[2] < lon < SP_BBOX[3],
                      f"{tag} point inside SP", f"{lat},{lon}")
            if "near" in exp:
                d = haversine_m(lat, lon, exp["near"][0], exp["near"][1])
                rep.check(d <= exp["near"][2], f"{tag} within {exp['near'][2]} m of the known point ({d:.0f} m)",
                          f"{d:.0f} m away")
            if "matched" in exp:
                rep.check(exp["matched"] in (c.get("matched_address") or ""), f"{tag} matched '{exp['matched']}'",
                          c.get("matched_address"))
            if "step" in exp:
                rep.check(exp["step"] in raw.get("step", ""), f"{tag} via step '{raw.get('step')}'",
                          f"expected '{exp['step']}'")
    if "filled" in exp:
        filled = set((row.get("enrichment") or {}).get("filled") or [])
        rep.check(exp["filled"] <= filled, f"{tag} ViaCEP filled {sorted(filled)}", f"expected {sorted(exp['filled'])}")
    if "best" in exp:
        rep.check(row["best"] == exp["best"], f"{tag} no best", str(row["best"]))
    elif c["status"] == "ok":
        rep.check(row["best"] is not None, f"{tag} best = {row['best'] and row['best']['provider']}", "missing")
    for p in ("brasilapi", "nominatim"):
        r = row["results"].get(p) or {}
        if r.get("status") in ("unavailable", "disabled"):
            rep.warn(f"{tag} {p} {r['status']}")
        elif r.get("status") == "error":
            rep.fail(f"{tag} {p} error: {r.get('raw')}")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--base-url", default="http://127.0.0.1:8000/gis/api")
    ap.add_argument("--csv", type=Path, default=SAMPLE)
    ap.add_argument("--strict", action="store_true", help="warnings (external services down) also fail")
    ap.add_argument("--keep-run", action="store_true", help="keep the smoke run in the database")
    args = ap.parse_args(argv)
    rep = Report(args.strict)
    http = httpx.Client(base_url=args.base_url, timeout=httpx.Timeout(240, connect=5))

    print("1. health")
    try:
        h = http.get("/health")
    except httpx.HTTPError as exc:
        print(f"  FAIL  service unreachable at {args.base_url}: {exc.__class__.__name__}")
        return 2
    hb = h.json()
    rep.check(h.status_code == 200 and hb["db"]["ok"], "database ok", hb)
    rep.check(len(hb["db"].get("migrations", [])) >= 4, f"migrations {hb['db'].get('migrations')}")
    for p, on in hb["providers"].items():
        if not on:
            rep.warn(f"provider {p} disabled in .env")

    print("2. tabular round trip (CSV -> xlsx -> CSV)")
    raw_csv = args.csv.read_bytes()
    x = http.post("/tabular/csv-to-xlsx", content=raw_csv)
    back = http.post("/tabular/xlsx-to-csv", content=x.content, params={"delimiter": ";"}) if x.status_code == 200 else x
    orig = [r for r in csv.reader(io.StringIO(decode_text(raw_csv)), delimiter=";")]
    again = [r for r in csv.reader(io.StringIO(back.text), delimiter=";")] if back.status_code == 200 else []
    rep.check(orig == again, f"{len(orig) - 1} rows identical after the round trip",
              f"HTTP {x.status_code}/{back.status_code}, first difference: "
              f"{next(((a, b) for a, b in zip(orig, again) if a != b), None)}")

    rows = read_rows(args.csv)
    batch_rows = to_batch_rows(rows)
    print(f"3. run + batch, compare mode ({len(batch_rows)} rows from {args.csv.name})")
    run_id = http.post("/runs", json={"source_name": f"smoke-test:{args.csv.name}", "mode": "compare",
                                      "row_count": len(batch_rows)}).json()["run_id"]
    t0 = time.monotonic()
    resp = http.post("/geocode/batch", json={"run_id": run_id, "rows": batch_rows, "include_raw": True})
    t_cold = time.monotonic() - t0
    if not rep.check(resp.status_code == 200, f"batch answered in {t_cold:.1f}s", resp.text[:300]):
        return rep.exit_code
    out = resp.json()["rows"]
    rep.check([r["ref"] for r in out] == [r["ref"] for r in batch_rows], "rows in input order")
    for row in out:
        if row["ref"] in EXPECT:
            check_row(rep, row, EXPECT[row["ref"]])
    print("  distances cnefe-nominatim (m):",
          {r["ref"]: r["distances_m"].get("cnefe-nominatim") for r in out if "cnefe-nominatim" in r["distances_m"]})
    flagged = {r["ref"]: r["best"]["divergente"] for r in out if r["best"] and r["best"]["divergente"]}
    print("  rows flagged divergente:", flagged or "none")

    print("4. run summary")
    s = http.post(f"/runs/{run_id}/finish").json()
    rep.check(s["rows_saved"] == len(batch_rows) and s["finished_at"], f"{s['rows_saved']} rows saved, run finished", s)
    cn = s["providers"].get("cnefe", {}).get("status", {})
    print(f"  cnefe {cn}; nominatim {s['providers'].get('nominatim', {}).get('status')}; "
          f"brasilapi {s['providers'].get('brasilapi', {}).get('status')}")

    print("4b. comparison view agrees with the API (migration 004)")
    c = http.get("/comparison", params={"run_id": run_id, "rows": "true"})
    if rep.check(c.status_code == 200, "GET /comparison", c.text[:300]):
        sql = {r["row_ref"]: (r["best_provider"], r["best_precision"]) for r in c.json()["rows"]}
        api = {r["ref"]: ((r["best"] or {}).get("provider"), (r["best"] or {}).get("precision")) for r in out}
        diff = {k: (v, sql.get(k)) for k, v in api.items() if sql.get(k) != v}
        rep.check(len(sql) == len(batch_rows) and not diff,
                  f"best pick identical in SQL and API for {len(sql)} rows", diff)
        print("  pairs:", {p["pair"]: (p["rows_both_ok"], p["median_m"]) for p in c.json()["pairs"]})

    print("5. same batch again (cache)")
    t0 = time.monotonic()
    again = http.post("/geocode/batch", json={"rows": batch_rows, "include_raw": True}).json()["rows"]
    t_warm = time.monotonic() - t0
    # every final (non-transient) external answer must come from the cache;
    # rows with no usable address never reached a provider
    ext = [r["results"][p] for r in again for p in ("brasilapi", "nominatim")
           if r["results"][p]["status"] in ("ok", "not_found", "no_coordinates")
           and (r["results"][p].get("raw") or {}).get("reason") != "endereco_insuficiente"]
    cached = [x for x in ext if x["from_cache"]]
    rep.check(len(cached) == len(ext), f"{len(cached)}/{len(ext)} external answers from the cache",
              "some were fetched again")
    rep.check(t_warm < 5, f"second pass {t_warm:.1f}s (first {t_cold:.1f}s)", "too slow for a cached run")

    print("6. cascade mode")
    one = http.post("/geocode", json={"address": {k: v for k, v in batch_rows[0].items() if k != "ref"}, "mode": "cascade"}).json()
    rep.check(list(one["results"]) == ["cnefe"] and one["best"]["provider"] == "cnefe",
              "stops at CNEFE for an exact address", list(one["results"]))

    if not args.keep_run:
        from app.db import close_pool, get_pool
        with get_pool().connection() as conn:
            conn.execute("DELETE FROM geocode_run WHERE id = %s", (run_id,))
        close_pool()
        print(f"  smoke run {run_id} deleted")
    else:
        print(f"  smoke run kept: {run_id}")

    print(f"\nresult: {rep.fails} failed, {rep.warns} warnings -> {'PASS' if rep.exit_code == 0 else 'FAIL'}")
    return rep.exit_code


if __name__ == "__main__":
    sys.exit(main())
