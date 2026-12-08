# Feature: fzl-gis — Geocoding service + Camel file pipeline (CNEFE × BrasilAPI CEP × Nominatim)

- **Status**: Completed (Tasks 1–12; 2026-12-07)
- **Date**: 2026-12-06
- **Author/Agent**: wagnermarques / Claude Code
- **Target Components**:
  - new container `containers/fzl-gis` (Python 3, Alpine)
  - `fzl-postgresql` (new `fzlgis` database, PostGIS)
  - new Karaf bundle `src-projects/karaf_bundles/blueprint-osgi-camel-bundles/geocodificacao`
  - `docker-compose.yml`, `run-stack.toml`, `.env.template`
  - Orbeon upload form (last task)
- **Document Path**: `docs/features/gis-geocoding.md`

## 1. Goal & Overview

### 1.1 Objective
Georeference addresses from Excel/CSV files and get latitude and longitude from
**all three** free sources, so their results can be **compared** and the best
source chosen later on real data:

| Source | What it is | Expected precision |
|---|---|---|
| **CNEFE / IBGE (Censo 2022)** | Census address register with coordinates, loaded into `fzl-postgresql` (state SP first) | building → street → postal code (CEP) |
| **BrasilAPI CEP v2** | Free postal-code (CEP) lookup API | postal code (CEP), when coordinates are present |
| **Nominatim public API** | OpenStreetMap geocoder, ≤ 1 request/s | building or street, varies |

Responsibilities are split like this:
- **`fzl-gis`** (new Alpine container) owns the GIS logic: address normalization, the three providers, a cache, a results history for comparisons, and a JSON API. Future GIS features also go here.
- **Karaf/Camel** (new bundle `geocodificacao`) owns the files and ETL: picks up uploaded CSV/XLSX, cleans and maps columns, splits into chunks, calls `fzl-gis`, and writes the enriched file back out.

```
 Orbeon form (upload) ─► Camel REST ─► inbox dir
                                        │
              Karaf bundle "geocodificacao" (Camel)
              file: inbox → parse CSV/XLSX → map columns → split in chunks
                                        │  HTTP (fzl-network, internal only)
                                        ▼
              fzl-gis  POST /gis/api/geocode/batch?mode=compare
              ├─ normalize address
              ├─ CNEFE (SQL in fzlgis)  ├─ BrasilAPI CEP v2  ├─ Nominatim (1 req/s)
              ├─ cache per (address, provider)
              └─ store results  ───────────►  fzl-postgresql / db fzlgis (PostGIS)
                                        │
              Camel aggregates ─► outbox dir: <file>.geocoded.(csv|xlsx)
```

### 1.2 Motivation & Value
- The stack cannot turn addresses into coordinates yet. It only stores device positions (`contatemeantes`).
- No single free source is best everywhere in Brazil. Running all three on the same data lets us **measure** accuracy (distance between sources, coverage, precision level) before picking a default order.
- Camel already handles ETL in this project (CSV routes, mounted `karaf_input_dir` and `karaf_output_dir`). Python handles GIS better (PostGIS access, geo libraries). Each part does what it's good at.

### 1.3 Scope & Acceptance Criteria
**`fzl-gis`**
- [x] Image builds on Alpine; runs with `./bin/run-stack.sh <domain> gis`; internal only (`http://fzl-gis:8000` on `fzl-network`, optional host port for dev). No nginx route is needed.
- [x] On start it creates (idempotently) the `fzlgis` database and role in `fzl-postgresql`, with `pg_trgm` and `unaccent` enabled (and `postgis` when the server provides it, see §1.5 #9).
  - Distances use plain-SQL haversine (`gis_distance_m`), written while PostGIS was unusable (§1.5 #9). Since 2026-12-07 PostGIS 3.5 is enabled in `fzlgis` and can be used by future migrations.
- [x] `fzl-gis cnefe load --uf SP` loads CNEFE for SP. Re-running it replaces that state's rows without duplicates.
- [x] `POST /gis/api/geocode` (one address) and `POST /gis/api/geocode/batch` (≤ 50 addresses) both accept `mode=compare` (default: all three providers) and `mode=cascade` (stop at the first hit, kept for later use).
- [x] The compare response gives, per provider: `lat`, `lon`, `precision`, `score`, `matched_address`, `status`. It also gives the pairwise distances in metres and a suggested `best` result (ranked by precision).
- [x] Every provider result is stored in `fzlgis` (`geocode_result`, grouped by `geocode_run`), and a `v_geocode_comparison` SQL view supports the later analysis.
- [x] A per-provider cache means an address is never sent to the same external API twice. Nominatim stays ≤ 1 req/s with a generic User-Agent (`fzlbpms-gis/<version>`, no personal data).

**Karaf bundle `geocodificacao`**
- [x] Watches `/opt/karaf/input_data/geocodificacao/inbox` for `.csv` and `.xlsx`.
- [ ] Maps columns automatically by common Portuguese headers (logradouro/endereço, número, bairro, município/cidade, UF, CEP); a mapping file can override this.
  - Partly done: headers are recognised by name (accents and case ignored, many aliases); the **override mapping file was not built**. Nobody needed it yet; rename the header in the file instead.
- [x] Writes `/opt/karaf/output_data/geocodificacao/<name>.geocoded.<ext>` with the original columns plus `cnefe_*`, `brasilapi_*`, `nominatim_*`, `dist_*_m`, `best_*` columns.
  - Done with different names: the best answer is `gis_*` (`gis_lat`, `gis_lon`, `gis_fonte`, …) and the file goes to `outbox/`.
- [x] Moves processed input to `.done/`, and failed input to `.error/` along with an error report.

**Upload**
- [x] An Orbeon form uploads a CSV/XLSX, and the file lands in the inbox. Per §1.5 #3, this is the entry point for users.

**Out of scope (future work in `fzl-gis`)**: reverse geocoding, maps/UI, self-hosted Nominatim, states other than SP, and automatically choosing the provider order (that decision comes *from* the comparison data).

### 1.4 Matching details
**CNEFE ladder** (inside the CNEFE provider; the best hit is returned along with its precision):
1. postal code + street name + number → `numero`
2. municipality + street name (trigram similarity ≥ threshold) + number → `numero`
3. postal code + street name → `logradouro` (centre of that street's points within the postal code)
4. postal code only → `cep` (centre of the CNEFE points in that postal code)

**Nominatim**: a structured query (`street`, `city`, `state`, `postalcode`) with `countrycodes=br`. It falls back to a free-text `q=` search only when there's no usable structure.

**BrasilAPI CEP v2**: queried by postal code only. When the response has no coordinates, the status is `no_coordinates`; that's a valid comparison outcome, not an error.

**Nominatim cost in compare mode**: every *new* address calls Nominatim, so about 1 hour per 3,600 new addresses. The cache makes re-runs nearly free. Camel sends chunks one after another, and `fzl-gis` enforces the global rate limit.

### 1.5 Decisions (2026-12-06)
1. **Language of `fzl-gis`**: Python 3.
2. **First state**: SP.
3. **File handling**: a Karaf/Camel bundle processes the uploaded CSV/Excel (filesystem inbox/outbox plus ETL) and calls the `fzl-gis` endpoints. `fzl-gis` exposes a JSON API only.
4. **Data policy**: only open data will be geocoded. Sending these addresses to BrasilAPI and OpenStreetMap is therefore acceptable, and both providers are **on by default** (each can still be turned off with an env var).
5. **Strategy**: run **all three methods** and keep every result for later comparison (`mode=compare` is the default; `cascade` stays available).
6. **Excel** (approved 2026-12-06, from Task 1): Karaf/Camel handles **CSV only**. `fzl-gis` offers `POST /gis/api/tabular/xlsx-to-csv` and `POST /gis/api/tabular/csv-to-xlsx` (Python `openpyxl`). No Apache POI in Karaf.
7. **ViaCEP enrichment** (approved 2026-12-06): an optional step *before* geocoding that fills the official street/neighbourhood/city/IBGE code from the postal code. It is **not** a fourth coordinate source.
8. **BrasilAPI CEP v2** stays the second method; its outages are recorded as statuses (`unavailable`, `no_coordinates`, `not_found`), not errors.
9. **No hard PostGIS dependency for now** (2026-12-06): Task 3 found that PostGIS doesn't load in `fzl-postgresql` (see Task 3). The schema stores `lat`/`lon` as `double precision`; distances (haversine) and centres (averages) are computed without PostGIS. Startup enables PostGIS automatically when it's available, so a later migration can add `geometry` columns.
   - **Update 2026-12-07 (fixed):** `fzl-postgresql` now builds `FROM postgis/postgis:16-3.5-alpine` (same PG16 major, data volume kept; 16.14 → 16.15). `fzl-gis` enabled PostGIS 3.5.7 at its next start (`postgis=on`, health `"postgis": true`). Haversine stays: it is tested and needs nothing more.

## 2. Task Breakdown & Justifications

### Task 1: Spike — CNEFE SP layout and size, external API responses, Excel in Karaf
- **Status**: [x] Completed (2026-12-06)
- **Justification**: Three things the design depends on are unconfirmed. (a) The exact CNEFE 2022 CSV columns and the SP file size; the table schema, indexes and disk planning depend on them, and SP is one of the largest states. (b) The real BrasilAPI CEP v2 and Nominatim responses, including how often coordinates are missing. (c) Whether Apache POI (needed for `.xlsx`) installs cleanly in this Karaf (Camel 3.21) as an OSGi bundle. If it doesn't, the fallback is a `fzl-gis` endpoint that turns xlsx into rows, decided here before Task 10.
- **Affected Files/Components**: findings recorded in this document. Throwaway scripts in the session scratchpad; SP zip cached at `~/.cache/fzl-gis/35_SP.zip` (outside the repo) for Task 5.
- **What Was Done** (2026-12-06):

  **(a) CNEFE 2022: source, layout, volume**
  - Source (IBGE FTP, open data): `https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/35_SP.zip` (1,082,015,432 bytes, published 2024-05-20). Data dictionary: `.../Arquivos_CNEFE/CSV/Dicionario_CNEFE_Censo_2022.xls`. One zip per state; there is also a per-municipality folder (`CSV/Municipio/`), which allows smaller, targeted loads later.
  - Format: **`;`-separated, CRLF, ASCII upper-case without accents** (read as latin-1, which is safe), one header row. Columns:
    `COD_UNICO_ENDERECO; COD_UF; COD_MUNICIPIO; COD_DISTRITO; COD_SUBDISTRITO; COD_SETOR; NUM_QUADRA; NUM_FACE; CEP; DSC_LOCALIDADE; NOM_TIPO_SEGLOGR; NOM_TITULO_SEGLOGR; NOM_SEGLOGR; NUM_ENDERECO; DSC_MODIFICADOR; NOM_COMP_ELEM1..5; VAL_COMP_ELEM1..5; LATITUDE; LONGITUDE; NV_GEO_COORD; COD_ESPECIE; DSC_ESTABELECIMENTO; COD_INDICADOR_ESTAB_ENDERECO; COD_INDICADOR_CONST_ENDERECO; COD_INDICADOR_FINALIDADE_CONST; COD_TIPO_ESPECIE`
  - Design consequences:
    1. **No municipality name**, only the 7-digit IBGE `COD_MUNICIPIO` → the loader also needs the IBGE municipality list (code → name, from the IBGE localidades API or a static file) so it can match the user's "cidade" column.
    2. **One row per *espécie* (dwelling/establishment), not per address**: an apartment building repeats the same address many times. The geocoding table must be **grouped by (município, CEP, tipo, título, logradouro, número, modificador)**, keeping one representative point. Roraima sample: 260,515 rows → 129,016 distinct addresses (2.0×); SP: 22.95M rows → 13.34M distinct addresses (1.72×).
    3. `NV_GEO_COORD` gives the coordinate quality: 1 = original Census point, 2 = adjusted (apartments at the same number), 3 = estimated, 4 = block face, 5 = locality, 6 = census sector. This maps directly to our `precision`/`score`: 1–3 → `numero`, 4 → `logradouro`, 5–6 → `localidade`. Roraima: 93.6% level 1, 6.1% level 2.
    4. `NUM_ENDERECO = 0` + `DSC_MODIFICADOR = 'SN'` is "sem número" (33% of rows in RR) → those rows only help street-level and postal-code-level matches.
    5. Street = `NOM_TIPO_SEGLOGR` (RUA, AVENIDA, …) + `NOM_TITULO_SEGLOGR` (DOUTOR, PADRE, …; often empty) + `NOM_SEGLOGR`. The normalizer must remove the title or match it optionally ("R. Dr. Arnaldo" vs "RUA DOUTOR ARNALDO" vs "RUA ARNALDO").
    6. `DSC_LOCALIDADE` is the neighbourhood/locality (useful as a tie-breaker). The `COD_SETOR` / `NUM_QUADRA` / `NUM_FACE` codes allow joins with census-sector data later (future GIS feature).
  - IBGE also publishes `Agregados_por_CEP` (8.9 MB, national): **counts only, no coordinates**, so it can't be a postal-code coordinate source. Postal-code centres are computed from CNEFE points (ladder step 4).
  - **SP measured** (full file streamed from the zip, 2026-12-06): `35_SP.csv` = **3,829,859,937 bytes (3.83 GB)**; **22,953,725 rows → 13,336,599 distinct addresses** (1.72×); **645 municipalities**. `NV_GEO_COORD`: 1 = 20,317,716 (88.5%), 2 = 2,272,608 (9.9%), 3 = 253,221, 4 = 107,395, 5 = 687, 6 = 2,098 → **99.5% building-level points**. "Sem número" 7.7%; postal code always present; street "SEM DENOMINACAO"/empty 0.7%. Top street types: RUA 17.5M, AVENIDA 2.8M, ESTRADA 0.9M, TRAVESSA, ALAMEDA, VIELA, RODOVIA, PRACA. Top modifiers: SN, A, B, KM, FUNDOS.
  - Disk planning (estimate, to be confirmed in Task 5): about 13.3M grouped rows plus postal-code and trigram indexes → **roughly 4–6 GB in `fzlgis`**, plus a temporary staging table during load. The 1.08 GB zip is streamed (`unzip -p` → `COPY`), so the 3.83 GB CSV never needs to be extracted to disk. The host has about 400 GB free on `/home`.

  **(b) BrasilAPI CEP v2: unreliable right now**
  - Tested 5 valid São Paulo postal codes (`01310100`, `01001000`, `13083970`, `04551060`, `09715000`) on 2026-12-06. **Only 1 of 5 answered** (`04551060`, served by its `open-cep` upstream, with coordinates). The other 4 returned `CepPromiseError` "Todos os serviços de CEP retornaram erro", and v1 also failed on a retry.
  - Root cause, checked directly: BrasilAPI's coordinates come **only from OpenCEP**, and `opencep.com` currently answers `UserProjectAccountProblem — delinquent billing account` (its hosting is suspended). BrasilAPI also fails to connect to ViaCEP, although **ViaCEP works fine when called directly** (it returns street, neighbourhood, city and IBGE code, but **no coordinates**).
  - Response shape when it works: `location.coordinates.latitude/longitude` are **strings**; `location.coordinates` can be `{}` (no coordinates). The provider must treat `service_error`, missing coordinates, and HTTP 404 as distinct statuses (`unavailable`, `no_coordinates`, `not_found`).
  - Consequence: provider 2 will often return `unavailable`/`no_coordinates` until OpenCEP is back. This is a real result for the comparison, not an error. See the recommendation below.

  **(c) Nominatim public API: works well**
  - 5 queries at ≤ 1 req/s, User-Agent `fzlbpms-gis/0.1 (spike)`. Structured `street=<n> <logradouro>&city&state&postalcode&countrycodes=br` returned **house-number hits** (`place_rank` 30) for Av. Paulista 1578 and Rua Funchal 418, and it handled the abbreviation "R. Funchal". Free text (`q=Praça da Sé…`) → rank 24 (park). Postal code only → rank 21 (`type=postcode`), about 70 m from the BrasilAPI point for the same postal code.
  - `lat`/`lon` are strings. Precision mapping: `place_rank` 30 → `numero`; 26–27 → `logradouro`; 21–25 → `cep`/`bairro`; ≤ 16 → `municipio`.

  **(d) Excel (.xlsx) in Karaf**
  - Karaf 4.4.7, Camel 3.21.0 (boot features: `camel-blueprint`, `camel-http`, `camel-jetty`, `camel-jsonpath`, `camel-exec`). **No bundle uses camel-csv or POI today.**
  - The OSGi POI bundle exists (`org.apache.servicemix.bundles:org.apache.servicemix.bundles.poi`, latest `5.3.0_1`), but it brings about 8 more runtime bundles (commons-compress, commons-collections4, commons-io, commons-math3, xmlbeans, SparseBitSet, curvesapi, log4j-api). It was **not installed** into the running Karaf (that would change a live, shared runtime for a spike).
  - **Recommendation (changes the plan, needs approval):** keep Karaf CSV-only (`camel-csv`, a small feature from the Camel repo that's already configured). Add two helper endpoints to `fzl-gis` for `.xlsx` ↔ CSV conversion (Python `openpyxl`). Camel then calls `xlsx → csv` before parsing and `csv → xlsx` for the output, which keeps Excel handling in one place and Karaf light.

  **Recommendations from the spike**
  1. Keep the three methods requested: **CNEFE, BrasilAPI CEP v2, Nominatim**, with BrasilAPI's outages recorded as statuses.
  2. Add an **optional ViaCEP *enrichment* step (no coordinates)**: when a row has only a postal code, or a messy street, ViaCEP's official street/neighbourhood/city/IBGE code improves CNEFE and Nominatim matching. It's not a fourth coordinate source.
  3. `.xlsx` conversion in `fzl-gis` instead of POI in Karaf (see d).
  4. Grouping CNEFE by address at load time (a2) is mandatory.

### Task 2: `fzl-gis` Alpine image skeleton
- **Status**: [x] Completed (2026-12-06)
- **Justification**: Every later Python task needs the base: Python 3, FastAPI + uvicorn, psycopg 3, httpx, a non-root user, `GET /gis/api/health`, and `pull_policy: build` like the other local images. Using Alpine `py3-*` packages where possible avoids compiling wheels on musl.
- **Affected Files/Components**: `containers/fzl-gis/Dockerfile`, `requirements.txt`, `app/main.py`
- **What Was Done** (2026-12-06):
  - Created `containers/fzl-gis/`: `Dockerfile` (base `python:3.13-alpine`; stages `base` → `test` (runs pytest during the build) → `runtime` (default); non-root user `gis`; `HEALTHCHECK` on `/gis/api/health`; `apk add postgresql-client unzip`), `requirements.txt` (fastapi, uvicorn, httpx, psycopg[binary], openpyxl, python-multipart, all major-version ranges), `requirements-dev.txt` (pytest), `.dockerignore`, `docker-entrypoint.sh`.
  - App: `app/__init__.py` (version 0.1.0), `app/config.py` (env settings; DB/role names checked against `^[a-z_][a-z0-9_]{0,62}$` because they go into DDL; provider on/off flags; generic Nominatim User-Agent `fzlbpms-gis/<version>`), `app/main.py` (FastAPI; `GET /gis/api/health` → 200 with DB/PostGIS/migrations/providers, or 503 `degraded`; OpenAPI docs at `/gis/api/docs`).
  - Resolved versions in the image: fastapi 0.165.2, uvicorn 0.55.0, httpx 0.29.0, psycopg 3.3.9 (binary), openpyxl 3.1.5, pytest 9.2.0. All installed from wheels; nothing compiled on musl.
  - Verified: `docker build --target test containers/fzl-gis` → **19 passed**. `docker compose build fzl-gis` → image `fzl-gis:0.0.1` built.

### Task 3: `fzlgis` database provisioning and schema
- **Status**: [x] Completed (2026-12-06)
- **Justification**: The service must reuse the running `fzl-postgresql` with no manual steps, on a fresh clone or after a restart. Copying the `fzl-orbeon` entrypoint pattern (wait → create DB/role if missing → apply migrations) keeps it idempotent and consistent with the repo. A dedicated database and role keep tens of millions of CNEFE rows away from `fzldb` and Moodle, like `contatemeantes`. The schema includes `cnefe_endereco`, `geocode_cache` (address_key + provider), `geocode_run`, and `geocode_result`, because comparison is a first-class goal (§1.5 #5).
- **Affected Files/Components**: `containers/fzl-gis/docker-entrypoint.sh`, `containers/fzl-gis/app/migrations/*.sql`
- **What Was Done** (2026-12-06):
  - `app/provision.py`, run by the entrypoint on every start: wait for Postgres → `CREATE ROLE` or `ALTER ROLE … PASSWORD` (keeps the role in step with `.env`) → `CREATE DATABASE fzlgis OWNER fzlgis` if missing → `CREATE EXTENSION IF NOT EXISTS pg_trgm, unaccent` (required) and `postgis` (optional, skipped with a warning when unavailable) → apply `app/migrations/NNN_*.sql` as the service role, one transaction each, recorded in `schema_migrations`. Identifiers via `psycopg.sql.Identifier`, password via `sql.Literal`.
  - `app/migrations/001_init.sql`: `ibge_municipio`, `cnefe_endereco` (grouped addresses, `lat`/`lon` double precision, `nv_geo_coord`, `n_registros`), `cnefe_carga`, `geocode_cache` (PK address_key+provider), `geocode_run` (uuid), `geocode_result` (unique run+row+provider), with CHECK constraints for provider/status/mode. CNEFE lookup indexes are left to the loader (Task 5) so the bulk load stays fast.
  - **Finding: PostGIS does not load in `fzl-postgresql`.** The server is PostgreSQL 16.14 (`postgres:16-alpine`), but `apk add postgis` installs postgis-3.6.3 built for Alpine's **postgresql18** package, so `pg_available_extensions` doesn't list `postgis` (`pg_trgm` 1.6 and `unaccent` 1.1 are fine). Hence §1.5 #9. A possible fix is basing the image on `postgis/postgis:16-*-alpine` (same PG major, so the data volume stays compatible); it needs a separate decision because it recreates the shared database container.
  - **Blocker found on the first live start: the admin password in `.env` is rejected.** `fzl-gis` logged `password authentication failed for user "postgres"`. `FZL_POSTGRES_PASSWORD` in `.env` (still the template placeholder) is the same in `fzl-postgresql`, `fzl-orbeon` and `fzl-gis` (compared by hash), so the data volume must have been initialized with another password (`POSTGRES_PASSWORD` only applies on first init). **Pre-existing:** Postgres logged **85,172 failed `postgres` logins in the 48 h before** this test, the first at 2026-12-04 17:40 UTC (pg_hba line `host all all all scram-sha-256`; local socket and 127.0.0.1 are `trust`). `fzl-gis` was stopped right away to avoid adding to it.
  - Hardening from that: `wait_for_postgres()` now **fails fast with a clear message on an authentication error** instead of retrying for 120 s (new test `test_wrong_admin_password_fails_fast`).
  - **Fix (approved by the user, 2026-12-06):** reset the `postgres` role's password to the `.env` value through the container's trusted local socket (`docker exec fzl-postgresql psql … ALTER ROLE :"u" PASSWORD :'pw'`, values taken from the container's own env, so no secret appears in commands or logs). Before that, every running container's DB password env was checked by hash and they all match `.env`. A network login from `fzl-network` then worked. The failed-login stream stopped: the last failure was at 16:06:22 UTC, right at the reset, and none since. `log_connections` was switched on for about 10 s to identify clients, then `ALTER SYSTEM RESET` (back to `off`, verified).
  - Live verification: `fzl-gis` start → `role fzlgis created`, `database fzlgis created`, `postgis … skipped`, `migration applied: 001_init.sql`, container **healthy**. `GET http://127.0.0.1:8895/gis/api/health` → `200 {"status":"ok","db":{"ok":true,"postgis":false,"migrations":["001_init.sql"]}, …}`. **Restart (idempotency)** → `role fzlgis password synced`, `new migrations: none`. All 7 tables are owned by `fzlgis`. From Karaf: `curl http://fzl-gis:8000/gis/api/health` → **200**.
  - Follow-up: `.env` still uses the template placeholder as the Postgres admin password. Replacing it with a strong value is a separate change, because it touches every service.

### Task 4: Compose, stack and env wiring
- **Status**: [x] Completed (2026-12-06)
- **Justification**: Without a compose service and a `run-stack.toml` stack the container can't be started the project's way. Without `.env.template` entries, a fresh clone fails the `${VAR:?}` checks. Karaf needs `FZL_GIS_BASE_URL` to find the service. There's no nginx route because `fzl-gis` is internal only (§1.5 #3), which leaves less exposed.
- **Affected Files/Components**: `docker-compose.yml` (service `fzl-gis`, `depends_on: fzl-postgresql: service_healthy`, a `cnefe` data mount; `FZL_GIS_BASE_URL` added to `fzl-karaf-camel-integration`), `run-stack.toml` (`[stacks.gis]` = `fzl-postgresql` + `fzl-gis`), `.env.template` (`FZL_GIS_DB_NAME`, `FZL_GIS_DB_USER`, `FZL_GIS_DB_PASS`, `FZL_GIS_PORT`, `FZL_GIS_BRASILAPI_ENABLED`, `FZL_GIS_NOMINATIM_ENABLED`, `FZL_GIS_NOMINATIM_USER_AGENT`)
- **What Was Done** (2026-12-06):
  - `docker-compose.yml`: new service `fzl-gis` (build `./containers/fzl-gis`, image `fzl-gis:0.0.1`, `pull_policy: build`, port **`127.0.0.1:${FZL_GIS_PORT:-8895}:8000`**, so it's reachable only from this machine, env for the DB/admin/providers, volume `./containers/fzl-gis/data:/data/cnefe`, `depends_on fzl-postgresql: service_healthy`, `fzl-network`, `restart: unless-stopped`). Added `FZL_GIS_BASE_URL` (default `http://fzl-gis:8000/gis/api`) to `fzl-karaf-camel-integration`; it takes effect the next time Karaf is recreated.
  - **Deviation:** `FZL_GIS_DB_PASS` uses `${FZL_GIS_DB_PASS:-}` instead of `:?`, because a required variable would break *every* `docker compose` command for existing `.env` files that lack it. Instead, `bin/run-stack.sh` generates a random value (`secrets.token_hex(24)`) into `.env` when a stack containing `fzl-gis` starts and the value is empty or `changeme` (dry-run only prints a note), and the entrypoint refuses an empty or `changeme` value.
  - `run-stack.toml`: `[stacks.gis]` = `fzl-postgresql` + `fzl-gis` (opt-in; not in `fzlbpms`/`all` yet). `.env.template`: `FZL_GIS_*` block. `.gitignore`: `containers/fzl-gis/data/`.
  - Verified: `bash -n bin/run-stack.sh` OK; `docker compose config --quiet` OK; `run-stack.sh --list` shows `gis`; `run-stack.sh fzlbpms.local --dry-run gis` → `docker compose up -d --build fzl-postgresql fzl-gis`; `docker compose --dry-run up -d --build fzl-postgresql fzl-gis` showed **`fzl-postgresql` stays Running (not recreated)**. Real `./bin/run-stack.sh fzlbpms.local gis`: `fzl-gis` created and started, and `.env` changed by exactly one added line (`FZL_GIS_DB_PASS=<generated>`; backup compared). Provisioning then stopped at the admin login (Task 3 blocker).

### Task 5: CNEFE loader CLI (`fzl-gis cnefe load --uf SP`)
- **Status**: [x] Completed (2026-12-06)
- **Justification**: CNEFE has the best expected accuracy, so it must hold data before the comparison means anything. It loads one state at a time (SP now) so disk use grows only with need. `COPY` into staging, then swapping the UF's rows in one transaction, makes reloads fast and safe. Normalized street and municipality columns, plus trigram and postal-code indexes, are built at load time so queries stay fast.
- **Affected Files/Components**: `app/cnefe/loader.py`, `app/cli.py`, `bin/gis-cnefe-load.sh`
- **What Was Done** (2026-12-06):
  - Files: `app/cnefe/loader.py`, `app/cli.py` (`python -m app.cli cnefe load --uf XX [--file] [--keep-stage]`, `cnefe status`), `app/textnorm.py` (accent-free upper-case normalization shared with Task 6), `app/ufs.py` (27 UF codes), migrations `002_cnefe_nome_norm.sql` (street name without type/title, for fuzzy matching) and `003_cnefe_cep.sql` (per-CEP summary), `bin/gis-cnefe-load.sh <UF>|status`, `tests/test_cnefe_loader.py`.
  - Pipeline: (1) zip from `/data/cnefe` (= `containers/fzl-gis/data/`), downloaded from IBGE if missing (to `.part`, size checked against Content-Length, then renamed); (2) the UF's municipalities from the IBGE localidades API, upserted into `ibge_municipio`; (3) `unzip -p` streamed into an **UNLOGGED** staging table via `COPY … (FORMAT csv, DELIMITER ';', ENCODING 'LATIN1')` after a header check (the files really say `COD_TIPO_ESPECI`; the dictionary's `COD_TIPO_ESPECIE` is also accepted); (4) **one transaction**: delete the UF, `INSERT … GROUP BY município, CEP, tipo, título, nome, número, modificador` keeping the point of the best `NV_GEO_COORD` row, rebuild `cnefe_cep`, create indexes if missing, record `cnefe_carga`; (5) drop staging, `VACUUM (ANALYZE)`. The loader raises `work_mem` (512 MB) and `maintenance_work_mem` (1 GB) for its own session only.
  - Indexes: `(cep, logradouro_norm, numero)`, `(cod_municipio, logradouro_norm, numero)`, GIN trigram on `nome_norm`, `(cod_uf)`.
  - **Image change:** the entrypoint now starts as root only to `chown` the bind-mounted `/data/cnefe` (Docker had created it root-owned, so `gis` couldn't write), then re-execs as `gis` with `su-exec`. Verified uvicorn runs as `gis`.
  - Trial with RR (downloaded by the loader itself): 260,515 → **129,016** addresses (matches Task 1), 15/15 municipalities, 3 s. Reload gave the same count (no duplicates) and reused the zip. RR was then removed (rows, `cnefe_carga`, municipalities, zip), because only SP was decided (§1.5 #2).
  - **SP load:** SP zip copied from the Task 1 cache. **22,953,725 raw rows → 13,336,599 addresses** (exactly the Task 1 count), **645/645 municipalities** with an IBGE name, **275,658 CEPs**, in **~5 min** (COPY 35 s, grouping about 4.5 min). A full reload (with the CEP summary) took 5 min 25 s and gave identical counts.
  - Spot checks: `RUA FUNCHAL 418` / CEP 04551060 → (-23.594229, -46.689873), level 1, 7.8 ms. `AVENIDA PAULISTA 1578` in São Paulo → (-23.562049, -46.655654), level 1, 0.9 ms. These are about 90 m and 68 m from the Nominatim points seen in Task 1. Trigram search `nome_norm % 'DR ARNALDO'` within São Paulo → `ARNALDO` (sim 1.0) in 319 ms.
  - **Finding: generic CEPs.** CEP 01001000 (Praça da Sé) holds **204 streets spread across the city** (std. dev. 16.6 km), used by IBGE as a fallback postal code. In SP, the per-CEP spread has a median of **65 m** and p95 of **472 m**, but **4,819 CEPs (1.7%) spread > 2 km, holding 1,934,373 addresses (14.5%)**: mostly city-wide `…000` and rural `…899` codes, plus a few single-street CEPs with stray points (up to about 212 km). Hence `cnefe_cep` (migration 003): median centre (robust to stray points), `spread_m`, `generico = spread_m > 2000`. Task 7 must not return a generic CEP's centre as a CEP-precision match.
  - **Size:** after the first load, `cnefe_endereco` + indexes = 4,989 MB; a reload grew it to 8,105 MB (dead tuples from the DELETE). Fix: the loader now ends with plain `VACUUM (ANALYZE)` (doesn't block readers; makes the space reusable, so repeated reloads stay at about 2× at most). One-time `VACUUM FULL` reclaimed it to **4,139 MB** (`cnefe_cep` 32 MB, whole `fzlgis` DB **4,180 MB**). The VACUUM path was checked live in autocommit mode.
  - Tests: **31 passed** (`docker build --target test`).

### Task 6: Address normalizer
- **Status**: [x] Completed (2026-12-06)
- **Justification**: Spreadsheet addresses are messy ("R.", "Av", "S/N", missing accents, postal code with or without a dash). All three providers, the cache key, and a fair comparison depend on one consistent normalization. Having it in one tested module prevents silent mismatches.
- **Affected Files/Components**: `app/geocode/normalize.py`, `tests/test_normalize.py`
- **What Was Done** (2026-12-06):
  - Files: `app/geocode/normalize.py` (`normalize(fields) -> NormalizedAddress`; helpers `parse_cep`, `parse_uf`, `parse_numero`, `parse_street_line`), `app/geocode/data/titulos_cnefe.txt` (generated title vocabulary), `tests/test_normalize.py`, `tools/normalize_roundtrip.py` (regression check against real CNEFE data).
  - Input: any of `endereco` (one free-text line), `logradouro`, `numero`, `complemento`, `bairro`, `municipio`, `uf`, `cep`; explicit columns win over what is parsed from free text. Output: `tipo`, `titulo`, `nome`, `numero`, `modificador`, `sem_numero`, `complemento`, `bairro`, `municipio`, `uf`, `cep`, `warnings` (`cep_invalido`, `uf_invalida`, `tipo_ausente`, `sem_numero_informado`, `sem_logradouro`, `sem_municipio_nem_cep`, `numero_ilegivel`), plus `logradouro_norm` (CNEFE form: type + name, no title), **`logradouro_candidates` / `nome_candidates`** (every title reading, without and with the title), `street_text` (for Nominatim) and **`address_key`** (sha256 of the canonical address + `NORMALIZER_VERSION`; same address → same key whatever the spelling).
  - Rules were taken from the SP data, not guessed. A survey of `cnefe_endereco` showed 45+ street types (some multi-word), and that titles are a separate column in 14% of addresses but sometimes stay inside the name (`SAO …` ~10.8k times, `DR` 688). CNEFE has **404 distinct titles, 76 multi-word** (e.g. `PRIMEIRO TENENTE AVIADOR`, `PROFESSOR DOUTOR`, `SARGENTO DA AERONAUTICA`). The 318 with ≥ 20 addresses (99.96% of titled addresses) are shipped in `titulos_cnefe.txt` and matched longest-first, after expanding abbreviations (`Prof. Dr.`, `1º Ten. Av.`, `Ten. Cel.`, `Sgt. PM`, `N. Sra.`). Shorter splits are kept as alternatives, because CNEFE stores `TENENTE CORONEL X` both ways.
  - Spreadsheet quirks handled: postal code without its leading zero (Excel), or stored as float `1310100.0`; `01.310-100`; numbers `1.578`, `418.0`, `418A`, `418-B`, `Nº 12`, `S/N`, `s/nº`, `sem número`, `0`, `Km 25`; `Cidade/SP`, `Cidade - SP`; state names (`São Paulo` → SP); complements (`apto`, `sala`, `bloco`, … after the number; ` - bairro`).
  - **Round-trip validation against real data** (`tools/normalize_roundtrip.py`): random CNEFE SP addresses written messily (abbreviated types/titles, title case, 3 postal-code formats, number with comma / space / `nº` / own column), normalized, and checked that they map back to the same record via `cep + logradouro_candidate + numero`. Progress as rules were fixed from the misses: **97.40% → 98.05%** (names ending in a number kept when a number column exists) **→ 99.90%** (CNEFE title vocabulary instead of a hand list; row-level sampling) **→ 99.93–99.96%** (CNEFE multi-word types; shorter title splits; complement word right after the title) **→ 100.00% / 99.98% / 100.00%** (complement words only after a house number, because `SALA` is also a surname; a lone `N` is not `NOSSA`) **→ 100.00%** with the remaining rural types (`BAIRRO`, …). Final runs: 3,000 rows (seed 2026) 100%, 5,000 rows (seed 77) 100%, 5,000 rows never used for tuning (seed 5) **100%**.
  - Limits, stated plainly: the round-trip covers formatting variations, not misspellings ("Funchau") or wrong postal codes. Those are for the fuzzy (trigram) and municipality steps of the CNEFE provider in Task 7. Genuinely ambiguous inputs remain (e.g. `Rua X Casa 2` without a number is read as name `X CASA`, number 2).
  - Tests: **117 passed** (86 normalizer, `docker build --target test`).

### Task 7: The three providers, cache and result storage
- **Status**: [x] Completed (2026-12-06)
- **Justification**: This is the core of the feature. Each provider implements one interface (`geocode(addr) -> Result` with lat, lon, precision, score, matched_address, status, raw). That way compare and cascade modes and future providers (e.g. a self-hosted Nominatim) need no caller changes. The per-provider cache respects the external services' usage policies. Keeping the raw response lets us re-check matches later without calling the APIs again.
- **Affected Files/Components**: `app/geocode/providers/{cnefe,brasilapi,nominatim}.py`, `app/geocode/cache.py`, `app/geocode/ratelimit.py`, `tests/test_providers.py` (mocked HTTP)
- **What Was Done** (2026-12-06):
  - Files: `app/geocode/types.py` (`GeoResult`, statuses, precision order `numero > numero_aproximado > logradouro > cep > bairro > municipio`), `app/db.py` (psycopg connection pool; `psycopg-pool` added to requirements), `app/geocode/ratelimit.py` (thread-safe minimum-interval limiter), `app/geocode/geo.py` (haversine, median point, spread), `app/geocode/providers/{cnefe,brasilapi,nominatim,http}.py`, `app/geocode/viacep.py` (lookup, cached lookup, `enrich`), `app/geocode/cache.py` (`CachedProvider`), `app/geocode/store.py` (runs + per-provider results), `tests/test_providers.py` (29 tests with mocked HTTP and in-memory CNEFE rows).
  - **CNEFE ladder** as implemented: (1) CEP + street candidates + number → 1.00; (2) municipality + street + number → 0.95; **(2b) municipality + same name with another street type → 0.85**; (3) municipality + fuzzy name (pg_trgm ≥ 0.6) → 0.9 × similarity; inside the street: exact number (precision from `NV_GEO_COORD`, modifier preferred) → else **interpolation between the nearest same-side numbers** (≤ 1.5 km apart; else nearest number within 100) → `numero_aproximado` → else the street's median point (`logradouro`, refused if the street spreads > 3 km, i.e. homonyms); (4) CEP centre from `cnefe_cep` unless generic. Homonyms are narrowed by the row's bairro; the same number > 1 km apart is flagged `ambiguo` (score ≤ 0.4). Municipality names are resolved in memory (exact, then difflib ≥ 0.85, filtered by UF); a UF that is not loaded → `not_found` / `uf_nao_carregada`.
  - **BrasilAPI**: statuses `ok` / `no_coordinates` / `not_found` (404, or no CEP) / `unavailable` (`service_error`, 429, 5xx, network) / `error`; about 3 req/s.
  - **Nominatim**: structured query (`street="<n> <street>"`, city, state name, `countrycodes=br`), then a postal-code query; process-wide limiter **1.1 s** (`NOMINATIM_LIMITER`); precision from `place_rank`, downgraded to `logradouro` when the returned house number differs; generic User-Agent.
  - **ViaCEP enrichment**: fills only missing street/bairro/city/UF; never replaces the user's street; cached by CEP.
  - **Cache**: `geocode_cache` for brasilapi, nominatim and viacep (CNEFE not cached: local, and would go stale after a reload); `unavailable` / `error` / `disabled` are never cached.
  - **Live finding: BrasilAPI coordinates are now the *city's* reference point.** Every São Paulo CEP tested (04551060, 01246903, 04538133) returned (-23.5475, -46.63611), Campinas (-22.90556, -47.06083), Santos (-23.96083, -46.33361); 01310200 → `service_error`. In Task 1 the same CEP 04551060 had returned a genuine nearby point (-23.5941962, 7 decimals). These city points have ≤ 5 decimals, so such answers are now labelled precision **`municipio`** (score 0.2, `raw.provavel_centro_municipio`). The two entries cached before the fix were deleted.
  - **Live test** (9 public addresses, real data and APIs; `live_providers.py` in the session scratchpad):
    | # | Input | CNEFE | Nominatim (distance to CNEFE) | BrasilAPI |
    |---|---|---|---|---|
    | 1 | Rua Funchal, 418, 04551-060 | numero, 1.0 | numero (93 m) | municipio (7.6 km) |
    | 2 | Av. Paulista, 1578, São Paulo/SP | numero, 0.95 | numero (69 m) | no CEP |
    | 3 | **R.** Dr. Arnaldo, 455 (really an *Avenida*) | numero, 0.85 via 2b: AVENIDA DOUTOR ARNALDO 455 = Faculdade de Medicina USP (-23.554397, -46.6706) | logradouro, **wrong street 15.8 km away** | no CEP |
    | 4 | Praça da Sé, s/n, 01001-000 (generic CEP) | logradouro (street centre) | logradouro (57 m) | not_found |
    | 5 | Rua **Funchau** 418 (typo) | numero via fuzzy, sim 0.6 → score 0.54 | not_found | no CEP |
    | 6 | Rua Carlos Gomes, 241, Campinas, 13083-970 | numero, 1.0 | logradouro (122 m) | municipio (10.3 km) |
    | 7 | only CEP 04551-060 + número 418 | numero, 1.0 (ViaCEP filled street/bairro/city/UF) | numero (93 m) | municipio |
    | 8 | Av. Paulista, 1561 (not in CNEFE) | numero_aproximado, between 1499 and 1745 | logradouro (873 m) | no CEP |
    | 9 | Rua XV de Novembro, 100, Curitiba/PR | not_found (`uf_nao_carregada`) | logradouro | no CEP |
    First run ~10 s (Nominatim at 1.1 s spacing); the rerun took **0.6 s** for all nine (every external answer from the cache).
  - Fixes found by the live test: `set_limit()` needs `real` → switched to `set_config('pg_trgm.similarity_threshold', …)`; added step 2b (row #3); the matched label puts the title back (`AVENIDA DOUTOR ARNALDO`). The exact-name lookup uses the trigram GIN index (EXPLAIN: 40 ms in São Paulo).
  - Storage checked live: run created; three provider rows saved (viacep excluded); re-sending the row replaced it without duplicates; `finished_at` set; deleting the run cascaded its results (test run removed).
  - Tests: **146 passed**.

### Task 8: JSON API — single and batch, compare and cascade
- **Status**: [x] Completed (2026-12-06)
- **Justification**: This is the contract Camel uses. Batches of ≤ 50 keep each HTTP call short enough for Camel's timeouts even when Nominatim is needed (about 50 s worst case), and don't need a job queue in `fzl-gis`. Camel's splitter takes care of large files. Pairwise distances (PostGIS geography / haversine) and a `best` pick are computed on the server so every client gets the same numbers. A `run_id` groups the rows of one file for analysis.
- **Affected Files/Components**: `app/api/geocode.py`, `app/api/tabular.py`, `app/geocode/compare.py`, `app/geocode/service.py`, `app/tabular.py`, `app/main.py`, `tests/test_api.py`
- **What Was Done** (2026-12-06):
  - **Endpoints** (all under `/gis/api`, OpenAPI at `/gis/api/docs`):
    | Method | Path | Purpose |
    |---|---|---|
    | POST | `/runs` `{source_name, mode, row_count}` | open a run (one file) → `{run_id}` |
    | POST | `/geocode` `{address, mode, providers?, min_precision?, include_raw?, run_id?, ref?}` | one address; stored when `run_id` + `ref` are given |
    | POST | `/geocode/batch` `{run_id?, mode, rows: [{ref, ...address}]}` | ≤ 50 rows (422 above), unique `ref`s, answer in input order |
    | POST | `/runs/{id}/finish` | sets `finished_at`, returns the summary |
    | GET | `/runs/{id}` | counts per provider / status / precision |
    | POST | `/tabular/xlsx-to-csv?sheet=&delimiter=` | raw `.xlsx` body → UTF-8 CSV |
    | POST | `/tabular/csv-to-xlsx?delimiter=` | raw CSV body (UTF-8 or cp1252, delimiter sniffed) → `.xlsx` |
  - Address fields: `endereco` (free text), `logradouro`, `numero`, `complemento`, `bairro`, `municipio`, `uf`, `cep`, all optional; numbers accepted (`cep: 4551060` → `04551060`); unknown columns ignored.
  - Each row answer: `address_key`, `normalized`, `enrichment` (ViaCEP status, filled fields, from_cache), `results` keyed by provider, `distances_m` (pairwise haversine), `best` with `confirmado_por` (other providers ≤ 300 m away) and `divergente` (a CEP-or-better answer > 1 km away: rows worth a human look).
  - **best** rule (`compare.py`): finest precision, then score, then cnefe > nominatim > brasilapi.
  - **cascade**: CNEFE → BrasilAPI → Nominatim, stops at the first `ok` with precision ≥ `min_precision` (default `logradouro`); providers not reached are left out of the answer and the storage. BrasilAPI's city-level answers never stop the cascade.
  - `service.py` (deviation: one module instead of `compare.py` + `cascade.py`): normalize → ViaCEP enrichment when there's a CEP and street/city/bairro is missing → providers; a provider exception becomes status `error` without failing the batch; an address with neither street nor CEP calls nobody (`endereco_insuficiente`). Batch rows run on 4 threads; the shared limiter keeps Nominatim at 1 request / 1.1 s.
  - Tabular: integral floats lose `.0`, dates → ISO-8601, trailing empty rows/columns dropped; in CSV → xlsx, plain integers stay text (CEPs keep the leading zero), decimals become numbers (lat/lon), and cells starting with `=` are written as text, never as formulas. 20 MB limit (413).
  - Pool closed on shutdown (FastAPI lifespan).
  - Tests: `tests/test_api.py` (11, fake providers and in-memory store), plus a threaded limiter test → **158 passed**.
  - **Live checks**:
    - 6-row batch stored under a run, **1.9 s**:
      | ref | input | best | notes |
      |---|---|---|---|
      | 2 | Rua Funchal, 418 + CEP | cnefe numero | confirmed by nominatim (93 m) |
      | 3 | free text "Av. Paulista, 1578 - Bela Vista, São Paulo - SP" | cnefe numero | confirmed (69 m) |
      | 4 | R. Dr. Arnaldo, numero 455 | cnefe numero | `divergente: [nominatim]` (15.8 km, wrong street) |
      | 5 | Rua Augusta, 2690 | cnefe numero | confirmed (11 m) |
      | 6 | Avenida **Ana** Costa, 340, Santos | nominatim numero 0.9 | CNEFE found AVENIDA **ANNA** COSTA only by fuzzy match (0.675); confirmed within 107 m |
      | 7 | only "Campinas" | none | `endereco_insuficiente` |
      The run summary counted 6 rows: CNEFE 5 ok (all `numero`), Nominatim 5 ok, BrasilAPI 1 ok (`municipio`).
    - 8 uncached Nominatim rows in one batch: 8.0 s (7 gaps × 1.1 s = 7.7 s minimum), so the limit holds under parallel rows.
    - xlsx → CSV: a CEP stored as a number comes out as `4551060` and `1578.0` as `1578`; CSV → xlsx: `04551060` stays text, lat/lon numeric.
    - From the Karaf container: `POST http://fzl-gis:8000/gis/api/geocode` (cascade, CEP + number only) → CNEFE `numero`, ViaCEP filled street/bairro/city/UF. **Note for Task 10:** the running Karaf container predates `FZL_GIS_BASE_URL` (created 2026-12-04) and gets it on its next recreate. The default value already ends in `/gis/api`, so routes append only `/geocode`, `/runs`, etc.
  - Worst-case time for a batch: 50 rows × up to 2 Nominatim queries × 1.1 s ≈ 110 s when nothing is cached, so Camel's socket timeout should be **≥ 180 s** (Task 10).

### Task 9: `fzl-gis` tests and smoke test
- **Status**: [x] Completed (2026-12-07)
- **Justification**: The global rules require verification before completion. Unit tests cover normalization, the providers and compare/cascade. The smoke test sends a sample of known SP addresses to the running container with CNEFE SP loaded, which proves the database, all three providers and result storage work end to end before Camel is involved.
- **Affected Files/Components**: `containers/fzl-gis/app/smoke.py`, `containers/fzl-gis/samples/enderecos-sp-exemplo.csv`, `containers/fzl-gis/tests/test_smoke_sample.py`, `containers/fzl-gis/Dockerfile` (`COPY samples`), `bin/gis-smoke-test.sh`
- **What Was Done** (2026-12-07):
  - `samples/enderecos-sp-exemplo.csv`: 12 rows of public places, `;`-separated like a Brazilian Excel export, with extra columns (`id`, `local`) that a real upload would also have. It covers an exact address, the wrong street type, a typo, a number missing from CNEFE, CEP + number only, a generic CEP, Campinas, Santos (Ana/Anna), another state, and an address with too little information. It is also the sample input for Task 10.
  - `app/smoke.py` (`python -m app.smoke [--strict] [--keep-run] [--csv FILE] [--base-url URL]`), run in the container by `bin/gis-smoke-test.sh`. Steps: (1) health and migrations; (2) CSV → xlsx → CSV round trip identical; (3) a run plus a compare batch with **per-row expectations for CNEFE** (precision, known point within 30 m, matched street, ladder step, ViaCEP-filled fields, not_found reasons, best present or absent); (4) the run summary counts every row; (5) the same batch again: every final external answer comes from the cache, < 5 s; (6) cascade stops at CNEFE. The smoke run is deleted afterwards, so it doesn't mix with real files in the comparison (`--keep-run` keeps it).
  - CNEFE checks are hard because the data is local and deterministic. External providers are soft: `unavailable`/`disabled` only warn (`--strict` makes them fail), and `error` fails. Exit codes: 0 pass, 1 a check failed, 2 the service is unreachable.
  - `tests/test_smoke_sample.py`: the sample file and the expectations stay in step (one expectation per id, fits one batch, key rows normalize as designed). **160 tests passed.**
  - Runs:
    - Warm (cache filled by earlier tests): PASS, 0 failed, 0 warnings, batch 0.2 s.
    - **Cold**: deleted the 31 cache rows, all left by Tasks 7–8 tests. Result: PASS, batch **11.3 s** for 12 rows (Nominatim at 1.1 s spacing), second pass **0.1 s** with 22/22 external answers cached. Row 3 (`R. Dr. Arnaldo`) is flagged `divergente: [nominatim]`, as in Task 8.
    - `--base-url http://127.0.0.1:9/...` → exit 2.
  - Observation: Nominatim's street-level points vary between fresh queries. Praça da Sé was 57 m from CNEFE in Task 7 and 196 m now; Paulista 1561 went from 873 m to 809 m (a different OSM object on the same street). This is why the smoke test asserts only CNEFE coordinates, and why `geocode_result` keeps the answer each run actually got.

### Task 10: Karaf bundle `geocodificacao` (file ETL → fzl-gis → enriched file)
- **Status**: [x] Completed (2026-12-07)
- **Justification**: Per §1.5 #3, Camel owns the files and ETL. The route: `file:` inbox (readLock=changed, move to `.done`, moveFailed to `.error`) → parse CSV (camel-csv; `.xlsx` first converted by `POST /gis/api/tabular/xlsx-to-csv`, §1.5 #6) → map columns (headers or a mapping file) → clean values (trim, postal code digits only, UF upper-case) → split into chunks of 50 → `http:` POST to `fzl-gis` (one at a time, so the Nominatim rate limit holds, with a socket timeout ≥ 180 s, see Task 8) → aggregate → write `.geocoded.csv/.xlsx` to the outbox. It follows the same pom and Blueprint conventions as `contatemeantes`, and config comes from env (`FZL_GIS_BASE_URL`).
- **Affected Files/Components**: `src-projects/karaf_bundles/blueprint-osgi-camel-bundles/geocodificacao/` (pom.xml, README.org, `OSGI-INF/blueprint/geocodificacao.xml`, `Csv`, `ColumnMapper`, `GeocodeJob`, `ParseInputProcessor`, `BuildBatchesProcessor`, `MergeBatchProcessor`, `WriteOutputProcessor`, `Json`, `GeocodificacaoTest`), `bin/gis-geocode-file.sh`, `.gitignore`, `containers/fzl-gis/app/geocode/providers/cnefe.py` (rounding)
- **What Was Done** (2026-12-07):
  - **Route** `geocodificacao-inbox` (context `geocodificacaoContext`): `file:` inbox (`include=(?i).*\.(csv|xlsx)`, `readLock=changed`, `readLockMinAge=2000`, move to `.done/<timestamp>-<name>`, moveFailed to `.error/…`). `.xlsx` → `POST /tabular/xlsx-to-csv`. Then: parse and map columns → `POST /runs` → batches of 50 in a **sequential** `split` (`stopOnException`) → `POST /geocode/batch` (socket timeout 240 s) → `POST /runs/{id}/finish` → write output (CSV, or `POST /tabular/csv-to-xlsx` for xlsx input) and `<name>.geocoded.resumo.json` to the outbox.
  - Errors: an `IOException` (fzl-gis down, DNS, timeout) is retried 4 times with exponential back-off (15/30/60/120 s), which is safe because re-sending a batch replaces its results. Any other exception, and exhausted retries, go to route `geocodificacao-error-report`, which writes `<name>.erro.txt` to the outbox; the input moves to `.error/`.
  - **Deviation 1: no `camel-csv`.** It isn't one of Karaf's boot features, and adding it would mean editing `org.apache.karaf.features.cfg` and rebuilding the Karaf image. Instead, `Csv.java` (an RFC 4180 reader/writer; detects the delimiter; reads UTF-8 with or without BOM and falls back to Windows-1252) keeps Karaf unchanged. JSON responses are parsed with JsonPath 2.8.0 / json-smart 2.4.7, already installed by the `camel-jsonpath` feature; `json-smart` is a test-only dependency. No compile dependency on `camel-http`, which is used only by URI. Bundle imports: `com.jayway.jsonpath [2.8,3)` and `org.apache.camel [3.21,4)`; jar 23 KB.
  - **Deviation 2: header names only, no mapping file.** Column aliases are matched ignoring accents, case and punctuation (`Endereço`, `Nº`, `Cidade`, `Estado`, `CEP`…). A file without a street/free-text/CEP column fails with a message listing the accepted names. A mapping file can be added if a real file needs it.
  - **Deviation 3: values are only trimmed in Camel.** CEP digits, UF and abbreviations are cleaned by fzl-gis's normalizer, so the cleaning rules stay in one place.
  - **Mode by file name**: `<name>.cascade.csv|xlsx` → cascade, anything else → compare. Outputs keep `.cascade` in the name, so both modes can run on the same file without overwriting each other (bug found in the live test and fixed).
  - **Output**: original header and rows unchanged, plus 32 columns: `gis_linha` (Excel row number, which is also the `ref` stored in `geocode_result`), `gis_status` (`ok` / `nao_encontrado` / `endereco_insuficiente` / `erro_servico`), best `gis_lat/lon/fonte/precisao/score/endereco_encontrado/confirmado_por/divergente`, then `status/lat/lon/precisao/score/endereco` per source (`nao_consultado` when cascade stopped before it), the three pairwise distances, and `gis_run_id`. CSV output is UTF-8 with BOM in the input's delimiter. XLSX output has coordinates as numbers.
  - `URL` and folders come from env with defaults (`{{env:FZL_GIS_BASE_URL:http://fzl-gis:8000/gis/api}}`, `GEOCOD_INBOX`, `GEOCOD_OUTBOX`), so **Karaf did not need a restart or recreate**.
  - `bin/gis-geocode-file.sh <file> [outdir]`: streams the file into the inbox as Karaf's user (dot-name, then rename), waits for the summary or `.erro.txt`, and copies the results back. The inbox and outbox belong to uid 999, so the host user can't write there directly.
  - `.gitignore`: `src-projects/karaf_{input,output}_dir/geocodificacao/`, because uploads may contain personal data.
  - fzl-gis: interpolated CNEFE points rounded to 7 decimals (they had 15).
  - Tests: `mvn test` → **10 passed** (CSV quotes and line breaks, encodings, delimiter detection, header aliases, blank rows, mode, batch JSON, merge and output columns, status values, number formatting). fzl-gis: 160 passed.
  - **Live** (bundle hot-deployed via `karaf_deploy_dir`: `Started geocodificacao-inbox` in 98 ms):
    - `enderecos-sp-exemplo.csv` (12 rows, `;`): output in **4 s**. 41 columns, original columns identical, BOM present. Same results as the smoke test (row 3 `divergente: nominatim`, row 11 from Nominatim, outside SP). The summary JSON counted 12 rows. Input moved to `.done/`.
    - `clientes.xlsx` (headers `Código, Endereço, Nº, Cidade, Estado, CEP`; one CEP stored as the number 4551060): 3 s, XLSX output, `gis_lat` numeric, original values unchanged.
    - `clientes.cascade.xlsx`: CNEFE answered rows 1–3 and the others were `nao_consultado`; the unknown street on row 4 went through all three sources.
    - `sem-endereco.csv` (`nome;telefone`): `.erro.txt` with the message, input in `.error/`, helper exit 1.
    - **Resilience**: fzl-gis stopped, file sent, fzl-gis started 25 s later. The first call failed at 00:18:19, the retry succeeded, and the output was written at 00:18:38 with no manual step.
  - Clean-up: test inputs and outputs removed; five duplicate test runs deleted from `geocode_run`. Kept: `task8-live.csv` (6 rows) and `enderecos-sp-exemplo.csv` (12 rows) as sample data for Task 12.
  - Not done: Karaf container recreate (not needed, thanks to the env defaults).

### Task 11: Orbeon upload form → Camel → inbox
- **Status**: [x] Completed
- **Justification**: Users must not need filesystem access. The upload form is the entry point (§1.5 #3). It follows the `orbeon-form-for-human-tasks` skill: Orbeon `send()` to a Camel endpoint protected by `FZL_ORBEON_BRIDGE_SECRET`, which saves the attachment into the inbox and returns where the result will appear.
- **Affected Files/Components**: `src-projects/orbeon-forms/geocodificacao/form.xhtml`, `src-projects/orbeon-forms/publish_forms.py`, `containers/fzl-orbeon/properties-local.xml.template`, `geocodificacao` bundle (`Upload`, `UploadProcessor`, `OrbeonAttachments`, `Jobs`, `JobsProcessor`, `Html`, `Env`, blueprint, pom, `UploadTest`), `containers/fzl-nginx/nginx-shared/app-server.conf`, `docker-compose.yml`, bundle `README.org`
- **What Was Done**:
  - **How the file reaches Camel (deviation from the plan).** Orbeon's `send()` never carries file bytes, only the attachment's URL (checked in Orbeon 2025.1's `universal-submission.xml`: no multipart serialization). Karaf can't fetch that URL either: Orbeon answers 403 to `/fr/service/persistence/...` from outside callers (tested from the Karaf container). So the button runs `require-valid then save then send(content="xml")`: `save` puts the attachment into Orbeon's own PostgreSQL, and the bundle reads it from `orbeon_form_data_attach`, the way the `orbeonforms` bundle already reads that database. XML rather than JSON because it keeps the user's file name (`@filename`).
  - **Form** `fzlbpms/geocodificacao` (hand-written, clean names `envio/arquivo`, `envio/modo`): file field (`fr:attachment`, required, constraint `.csv`/`.xlsx`), mode radio (compare default / cascade) with explanatory hints. Published with `publish_form()` for this form only (the other forms in the DB were not touched). Form-specific button `home geocodificar` ("Geocodificar"), attachment max size 20 MB.
  - **Bundle endpoints** on Karaf port 9099 (camel-jetty, already a boot feature):
    - `POST /geocodificacao/upload?documento={fr:document-id()}`. Steps: constant-time check of `X-Orbeon-Shared-Secret` (403); parse the XML with DOCTYPE disabled; validate the doc id, the attachment name (`<hash>.bin`), the extension and the size (20 MB) (400 page in Portuguese); read the bytes (app/form fixed in the SQL); write `inbox/.<name>.part` and atomically rename it to `inbox/<jobId>__<safe name>[.cascade].csv|xlsx` (the mode comes from the form; `.cascade` in the user's name is dropped); delete the Orbeon document (data, index rows, attachments) in one transaction, because the addresses may be personal data; answer 202 with a page linking to the job. The route has its own error handler, so a failure here never reaches the file route's `.erro.txt` report.
    - `GET /geocodificacao/jobs/<jobId>[/resultado|/resumo]`: the job state comes from file names only (`resumo.json` written last → done; `.erro.txt` → failed; still in inbox → running), so there is no extra state to keep in sync. The status page refreshes every 15 s while running. Downloads strip the job id from the name. The job id must be a UUID, so there is no path traversal.
  - **Packaging**: PostgreSQL driver 42.7.4 embedded (this Karaf has no driver bundle). `camel-bundle-plugin` writes the manifest, so `Embed-Dependency` and `Import-Package` (Camel, JsonPath, slf4j, blueprint required; only the driver's extras optional) go in its configuration, and `maven-dependency-plugin` 3.3.0 (the version in the offline repo) copies the jar into the classes folder. Bundle 1.06 MB.
  - **Wiring**:
    - `docker-compose.yml`: Karaf gets `ORBEON_DB_HOST/PORT/USER/PASS` and `FZL_ORBEON_DB_NAME`. These were missing before, so the `orbeonforms` bundle's DB access would also have fallen back to a wrong password. Port 9099 is not published on the host.
    - nginx:
      - new `location /geocodificacao/jobs/` behind the same oauth2-proxy gate as `/orbeon/`; the upload path is not published;
      - `client_max_body_size 25m` on `/orbeon/` (the 1 MB default would refuse most spreadsheets).
  - **Tests**: `UploadTest` adds 5 tests:
    - parsing the Orbeon XML; DOCTYPE/XXE refused;
    - bad attachment references and document ids;
    - safe names and mode suffix;
    - secret comparison;
    - job state from files, and HTML escaping of the error text.
    - `mvn -o clean install`: 15 tests pass (10 + 5).
  - **Deploy** (approved by the user): `docker compose build fzl-orbeon fzl-nginx`; `docker compose up -d --no-deps fzl-orbeon fzl-nginx fzl-karaf-camel-integration`.
  - **Live checks**:
    - Endpoint behaviour:
      - no secret → 403;
      - `.xls` → 400 "Envie um arquivo .csv ou .xlsx";
      - unauthenticated `GET /geocodificacao/jobs/…` through nginx → 302 to the Keycloak login;
      - `POST /geocodificacao/upload` through nginx does not reach Karaf.
    - Simulated Orbeon submit:
      - Setup: inserted an attachment row holding 3 public sample addresses, then posted the XML Orbeon sends.
      - Result: 202, file queued as `<uuid>__Enderecos_teste.csv`, Orbeon rows deleted (0 left).
      - The status page showed "concluída".
      - `/resultado` gave a UTF-8-with-BOM CSV with the original columns and `gis_status=ok` CNEFE points for all 3 rows; `/resumo` gave 200.
  - **Bug found in the browser test, fixed**: the first signed-in visit gave Orbeon's error page, because the attachment size property was declared `as="xs:integer"`. Orbeon 2025.1's `components.xsl` reads it as `xs:string?`. Changed it to `as="xs:string"` and the current name `oxf.fr.detail.attachment.max-size-per-file.*` (template fixed; live file patched without a restart; image rebuilt). The earlier `curl` check had passed only because Orbeon had not read the new properties yet. Lesson: after changing properties, open the form page and look at the Orbeon log.
  - **Real browser test** (Chrome, signed in through Keycloak):
    - Opened `/orbeon/fr/fzlbpms/geocodificacao/new` and attached `containers/fzl-gis/samples/enderecos-sp-exemplo.csv` (public addresses).
    - **Geocodificar** gave the "Arquivo recebido" page, with Orbeon's copy deleted (0 data and 0 attachment rows left).
    - The "Ver andamento" link opened `/geocodificacao/jobs/<id>` through nginx, showing "Geocodificação concluída".
    - The result matches the smoke test: 11 rows `ok` (8 `numero`, 1 `numero_aproximado`, 2 `logradouro`) and row 12 `endereco_insuficiente`. The summary lists all 12 rows saved.
  - Known, not from this task: Orbeon shows a red "configuração incompleta" banner because `FZL_ORBEON_CRYPTO_PASSWORD` in `.env` is still a placeholder. Changing it is the user's decision.

### Task 11b: Choose the address columns in the form ("Ler colunas")
- **Status**: [x] Completed (2026-12-08). Details in [geocodificacao-escolha-de-colunas.md](geocodificacao-escolha-de-colunas.md).
- **Justification**: Real files (CNEAS public report) have title lines above the header and column names no alias list guesses; the user picks the address column or the parts in the form.

### Task 12: Comparison view and documentation
- **Status**: [x] Completed
- **Justification**: Comparing the three methods is the stated goal of this phase. The SQL view `v_geocode_comparison` (and a summary query: coverage per provider, median distance between providers, precision distribution) turns stored results into an answer. The docs cover loading states, turning providers on or off, the inbox/outbox flow, and the data policy (§1.5 #4).
- **Affected Files/Components**: `containers/fzl-gis/app/migrations/004_comparison.sql`, `app/geocode/store.py`, `app/api/geocode.py`, `app/smoke.py`, `tests/test_comparison.py`, `containers/fzl-gis/README.org` (new), `README.org`, `documentation/index.org`
- **What Was Done**:
  - **Migration 004** (read-only over `geocode_result`):
    - `gis_distance_m` (haversine, same radius as `geo.py`; PostGIS unusable here) and `gis_precision_rank`;
    - `v_geocode_comparison`, one row per input row and run: each source's status/point/precision/score, the three pairwise distances, `n_ok`, and `best_*` with the same rule as `compare.pick_best`;
    - two summaries.
  - **Deviation:** the summaries are functions, not views: `gis_provider_summary(run_id)` (rows asked, ok %, not found, transient, answers per precision, from cache) and `gis_pair_summary(run_id)` (rows where both answered, median/p90/max distance, ≤ 300 m, > 1 km). With `NULL` they cover all runs. Medians can't be added up across runs, so per-run views couldn't answer "all files".
  - **API:** `GET /gis/api/comparison[?run_id=&rows=true]`. The rows omit `address_input` (personal data; the caller has its own file).
  - **Keeping SQL and Python in step:**
    - `tests/test_comparison.py` fails if the precision order, the tie-break, the Earth radius or the 300 m / 1 km thresholds differ between the SQL and Python;
    - the smoke test has a new step 4b that compares the SQL best pick with the API's for every row;
    - a one-off check over all 33 stored rows (4 runs, including Karaf and Orbeon runs) found 0 differences.
  - **Docs:**
    - `containers/fzl-gis/README.org` (new): sources, start/load/check, the three ways to geocode a file, provider switches, comparison objects with ready-made `psql` commands (all run as written), how to read the first numbers, data policy, and how to delete a run;
    - `README.org`: endpoint row and an operational section;
    - `documentation/index.org`: guide link.
  - **Commands:**
    - `docker build --target test containers/fzl-gis` → **163 passed**;
    - `docker compose up -d --build --no-deps fzl-gis` → `migration applied: 004_comparison.sql`;
    - `./bin/gis-smoke-test.sh` → **PASS** (0 failed, 0 warnings), including 4b "best pick identical in SQL and API for 12 rows".
  - **First numbers.** These come only from test data: the 12 public sample addresses, stored by 4 runs.
    - CNEFE and Nominatim each found 85% of rows; CNEFE located the building number 24 times out of 28, Nominatim 16 out of 28.
    - When both answered, they were a median 100 m apart.
    - The only rows more than 1 km apart are one ambiguous address, "R. Dr. Arnaldo", where Nominatim was 15.8 km off.
    - BrasilAPI answered 24% of rows, only with the city centre (a median 7.5 km away).
    - Choosing a single source needs these queries on real files.

## 3. Verification & Validation
- 2026-12-07 (Task 12, final): fzl-gis 163 passed; migration 004 applied on restart; `./bin/gis-smoke-test.sh` PASS with step 4b (SQL best = API best for 12 rows); 0 differences over all 33 stored rows; README `psql` commands run as written; bundle 15 passed (Task 11).
- 2026-12-07 (Task 11): `mvn -o clean install` 15 passed; bundle started with jetty on 9099; 403/400/202 paths and the nginx gate checked live; simulated and real browser submits geocoded end to end, and the Orbeon copy was deleted (details in Task 11).
- 2026-12-07 (Task 10): `mvn test` 10 passed; fzl-gis 160 passed; bundle Active in Karaf; CSV, XLSX, cascade, bad-file and fzl-gis-restart runs all as expected (details in Task 10).
- 2026-12-07 (Task 9): 160 tests passed; `./bin/gis-smoke-test.sh` PASS warm and cold (cache cleared: 11.3 s, then 0.1 s fully cached); unreachable → exit 2.
- 2026-12-06 (Task 8): 158 tests passed; live 6-row batch stored and summarized; Nominatim spacing held under parallel rows; xlsx↔CSV round trip; Karaf → fzl-gis POST OK.
- 2026-12-07 (PostGIS fix, after Task 12): image rebuilt on `postgis/postgis:16-3.5-alpine`; `fzl-postgresql` recreated → healthy, `pg_available_extensions` lists postgis 3.5.7; `fzl-gis` restart → `postgis=on`, `/gis/api/health` `"postgis": true`; `./bin/gis-smoke-test.sh` → PASS; Orbeon form page 200 with no DB errors.
- 2026-12-06 (Task 7): 146 tests passed; live test of 9 addresses on all providers (table in Task 7); cache rerun 0.6 s; storage round-trip OK.
- 2026-12-06 (Task 6): 117 tests passed; normalizer round-trip on real CNEFE SP addresses: 100% (3,000), 100% (5,000), 100% (5,000 unseen).
- 2026-12-06 (Task 5): 31 tests passed; RR trial matches spike; SP loaded 22,953,725 → 13,336,599 addresses, 275,658 CEPs (4,819 generic); reload idempotent; DB 4,180 MB after VACUUM FULL.
- 2026-12-06 (Tasks 1–4): `docker build --target test containers/fzl-gis` → 19 passed; `bash -n bin/run-stack.sh` OK; `docker compose config --quiet` OK; `./bin/run-stack.sh fzlbpms.local gis` → `fzl-gis` healthy, `/gis/api/health` 200, idempotent restart, reachable from Karaf (200); `fzl-postgresql` not recreated.
- The checks planned at the start were all run in the tasks above:
  - image build and pytest (Tasks 1–12);
  - smoke test (Tasks 9 and 12);
  - idempotent restart (Tasks 1–4 and 12);
  - Nominatim spacing (Task 8);
  - bundle `mvn` (Tasks 10–11);
  - CSV/XLSX through the inbox (Task 10);
  - `geocode_result` rows and `v_geocode_comparison` (Task 12).

## 4. Summary & Lessons Learned
- **Delivered:**
  - Upload a CSV or Excel file of addresses through an Orbeon form, or drop it into the Karaf inbox.
  - Get the same file back with latitude/longitude from CNEFE (13.3 M SP addresses), BrasilAPI and Nominatim, side by side with a suggested best answer.
  - Every answer is stored for comparison (`v_geocode_comparison`, `gis_provider_summary`, `gis_pair_summary`, `GET /gis/api/comparison`).
- **What the comparison already shows:**
  - CNEFE is the strongest source for SP: building-level answers, from the official register.
  - Nominatim is a good second opinion, and it flags ambiguous street names.
  - BrasilAPI's CEP v2 returns only city centres today, so it is a last resort.
  - This must be confirmed on real files before fixing a single source or a cascade order.
- **Lessons learned:**
  - Measure the data before trusting it. Generic CEPs (14.5% of SP addresses) and BrasilAPI's city-centre answers would both have been reported as "precise" without the checks in Tasks 5 and 7.
  - Orbeon 2025.1 never sends file bytes and refuses outside calls to its persistence API. Reading its database works, but property types matter: declaring an `xs:integer` where Orbeon expects `xs:string` breaks the whole form. After any properties change, always open the form page and read the Orbeon log.
  - Keep rules in one place, or test that the copies agree. The SQL best pick repeats `compare.py`, so a unit test and the smoke test check that both give the same answer.
- **Open items (user decisions, outside this feature):**
  - ~~PostGIS in `fzl-postgresql`~~: fixed 2026-12-07 (§1.5 #9);
  - ~~`FZL_ORBEON_CRYPTO_PASSWORD` placeholder~~: replaced in `.env` 2026-12-07, Orbeon's red banner is gone; the Postgres admin default password remains;
  - the column-mapping override file, if a real file ever needs it;
  - loading more states (`./bin/gis-cnefe-load.sh <UF>`): not needed for now (user, 2026-12-07).
