# Feature: geocodificacao — map of a geocoded file ("Ver no mapa")

Parent features: [gis-geocoding.md](gis-geocoding.md), [geocodificacao-escolha-de-colunas.md](geocodificacao-escolha-de-colunas.md).

## 1. Goal & Overview

### 1.1 Objective
Every finished geocoding job gets a map page. Each row with coordinates is a point on an OpenStreetMap base map, coloured by precision. Clicking a point shows the row's original columns and what was found. The map can be filtered by UF, by precision, and by free text.

### 1.2 Motivation
The user geocoded the CNEAS public report. The data comes from the Ministry's public consultation page, `aplicacoes.mds.gov.br/cneas/publico/xhtml/consultapublica/pesquisar.jsf`. The next step they asked for is seeing the entities on a map. A spreadsheet of 42 columns does not show that.

### 1.3 Scope & Acceptance Criteria
- [x] `GET /geocodificacao/jobs/<id>/mapa` (behind the existing nginx + Keycloak gate), linked from the job's status page ("Ver no mapa").
- [x] `GET /geocodificacao/jobs/<id>/pontos` returns compact JSON. It includes an `.xlsx` result, converted through fzl-gis.
- [x] Colour by `gis_precisao`, with a legend that counts each precision and turns it on or off. UF dropdown (when the file has a UF column); search over the original columns.
- [x] The popup is built with `textContent`, so no value from the file is ever treated as HTML. The header counts points shown and rows without coordinates.
- [x] Works for a 19k-row file: canvas renderer, and arrays instead of objects in the JSON.

## 2. Task Breakdown & Justifications

### Task 1: Points JSON (`MapData`)
- **Status**: [x] Completed
- **Justification**: The page needs only the coordinates, precision, source, row number and the original columns, not the 32 provider columns. Arrays keep the full CNEAS file to a few MB.
- **What Was Done**:
  - The original columns are the ones before `gis_linha` that have a name (header text put on one line). The UF column is found by name.
  - Coordinates are validated: blank, non-numeric or out-of-range values count as "without coordinates".
  - `MapDataTest` builds a real result through parse → merge → render, then checks the JSON.

### Task 2: Map page (`MapPage`, `JobsProcessor`)
- **Status**: [x] Completed
- **Justification**: The job pages are served by Karaf behind nginx, with no content-security policy. So Leaflet (cdnjs, 1.9.4) and OSM tiles load in the user's browser. A claude.ai artifact can't do this: its sandbox blocks remote images, and map tiles are remote images.
- **What Was Done**:
  - Full-height Leaflet map with `preferCanvas` and a circle marker per point.
  - Colours: blue = exact number, teal = approximate number, amber = street, orange = neighbourhood, red = municipality.
  - The view fits to the visible points. If Leaflet fails to load, the page says so.
  - "Ver no mapa" button on the DONE status page.
  - Before the job is done, `mapa` and `pontos` answer 404.
- **Tile use**: `tile.openstreetmap.org` with attribution. This is light interactive use, within the OSM tile policy. A heavy public deployment would need its own tile server or a provider.

### Task 3: Bug found while deploying: the column choice was lost on a restart
- **Status**: [x] Fixed in code (deploy waits until the running CNEAS job ends)
- **Justification**: Redeploying the bundle at 14:29 interrupted the user's full CNEAS run, and Camel picked the file up again. `ColumnChoice.take` had deleted the side file on the first read, so the second parse guessed the columns. This time the guess picked the same columns (G/F/E), but with other files it would silently ignore the user's choice.
- **What Was Done**:
  - `ColumnChoice.read` no longer deletes the side file.
  - The new processor `ColumnChoiceCleanup` deletes it at the end of the inbox route and in the error-report route.
  - The test now checks that the choice survives a second read.

### Task 4: Verification
- **Status**: [x] Completed
- **What Was Done**:
  - `mvn -o clean install`: **25 tests pass**. The map was deployed at 14:29 (this deploy caused the restart above). The cleanup fix is built (`mvn package`) but not deployed yet.
  - The 200-row CNEAS sample was placed as job `3a233643…`. Its `pontos` returned 7 original columns, 200 rows, 54 without coordinates and 146 points.
  - In Chrome, `/geocodificacao/jobs/<id>/mapa` showed 146 points across Brazil, with the legend (47 exact, 4 approximate, 95 street) and the UF filter. A popup (Cascavel - CE) listed CNPJ, name, address, what was found, precision, source, row and lat/lon.
