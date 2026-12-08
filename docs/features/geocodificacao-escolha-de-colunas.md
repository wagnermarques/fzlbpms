# Feature: geocodificacao — choose the address columns in the form ("Ler colunas")

Parent feature: [gis-geocoding.md](gis-geocoding.md) (Tasks 10–11: the Karaf bundle `geocodificacao` and its Orbeon upload form).

## 1. Goal & Overview

### 1.1 Objective
After attaching a spreadsheet, the user presses **Ler colunas**. The form then shows the file's columns and lets the user pick either:
- one column with the full address (`endereco`), or
- separate columns: logradouro, número, complemento, bairro.

In both cases the user can also pick município, UF and CEP. Until now the columns were only recognised by their header names, and the header had to be the first row.

### 1.2 Motivation
The trigger was a real file, the CNEAS public report (`relatorio_consulta_publica_csv.csv`, 19,091 entities):
- It has **12 title lines** above the header, so the old parser read the empty first row as the header and refused the file.
- Its header cells span two lines (`"CNPJ da\nEntidade"`).
- Columns A, D and H are empty.

Other spreadsheets name their columns in ways no alias list can guess ("onde fica", "Endereço do imóvel"...). The user knows which column is which, so the form should ask.

### 1.3 Scope & Acceptance Criteria
- [x] The header row is found automatically when there are title lines above it. The user can type another row number and read again.
- [x] "Ler colunas" lists the columns as `G: Endereço (ex.: <first value>)`. Columns with no name and no data are hidden.
- [x] The guess (by name) comes pre-selected, and the user can change any column.
- [x] Two shapes: **Numa coluna só** (endereço + município/UF/CEP) or **Em colunas separadas** (logradouro, número, complemento, bairro + município/UF/CEP).
- [x] The choice reaches the inbox route and wins over the guess. Without "Ler colunas" the old behaviour stays (guess by name), now with header detection.
- [x] `gis_linha` is the real spreadsheet row (title and blank lines count, as in Excel).
- [x] If the user swaps the file after reading the columns, the choice is dropped (the bundle guesses again) and the form says so.

## 2. Task Breakdown & Justifications

### Task 1: Header row detection and column labels (`Table`)
- **Status**: [x] Completed
- **Justification**: Government exports put titles above the header. Without detection the file is refused before the user can do anything, and the form needs a header to list the columns.
- **What Was Done**:
  - `Table.detectHeader`: in the first 50 rows, take the first row with ≥ 2 filled cells where an address, street or CEP column is recognised. Otherwise, take the first row at least half as full as the fullest row. Otherwise, row 0.
  - Column letters (`A`, `AA`), one-line labels, first example value, and which columns are worth offering.
  - `Csv.sniffDelimiter` now counts over the first 30 lines instead of the first one only (title lines have no delimiters).

### Task 2: The column choice travels to the inbox route (`ColumnChoice`, `ParseInputProcessor`, `GeocodeJob`)
- **Status**: [x] Completed
- **Justification**: The upload and the geocoding are separate routes linked only by the inbox folder (§1.5 #3 of the parent), so the choice has to travel as a file. It must be written before the spreadsheet so the route never sees the file without it.
- **What Was Done**:
  - `UploadProcessor` writes `inbox/.<jobId>__<name>.colunas`, a hidden Java properties file (`linha_cabecalho`, `endereco=6`, ...), before it renames the spreadsheet into place. The file route ignores hidden files and other extensions. `Jobs` only lists names that start with the job id, so the side file never shows on the status page.
  - `ParseInputProcessor` reads the side file and deletes it (`ColumnChoice.take`). It uses the header row and mapping from the side file, or detection plus the name guess when there is none. A picked column beyond the header width (data but no name) is padded.
  - `GeocodeJob` keeps each row's spreadsheet row number (`refs`) and `headerRow`. Before this change, `ref = index + 2` was wrong after a blank line. The route log now shows the header row and lettered columns.

### Task 3: "Ler colunas" endpoint (`Columns`, `ColumnsProcessor`, blueprint)
- **Status**: [x] Completed
- **Justification**: Orbeon cannot parse a CSV/XLSX itself. The bundle already reads the saved attachment from Orbeon's DB (Task 11 of the parent) and has the CSV code, so it can answer with the columns.
- **What Was Done**:
  - `POST /geocodificacao/colunas?documento=<id>` on port 9099. Like the upload, it checks the shared secret and is not published by nginx.
  - It reads the attachment and converts an `.xlsx` through fzl-gis `/tabular/xlsx-to-csv` (`HttpURLConnection`: no new OSGi imports). Then it answers XML: `<resposta><erro/><arquivo/><linha_cabecalho/><linhas_dados/><colunas><coluna><valor/><rotulo/></coluna>…</colunas><sugestao><forma/><endereco/>…</sugestao></resposta>`.
  - Problems the user can fix are answered with **200** and `<erro>`, because a non-2xx answer only gives Orbeon's generic error dialog. The route's own `onException` does the same. The Orbeon document is **not** deleted here: Geocodificar still needs it, and it deletes it.

### Task 4: Form and Orbeon wiring
- **Status**: [x] Completed
- **Justification**: The form is where the user decides (the request). `send()` with `replace="instance"` keeps the form on screen and stores the answer.
- **What Was Done**:
  - Toolbar `home ler-colunas geocodificar`. Process `ler-colunas` = `save then send(content="xml", replace="instance")`. Label "Ler colunas".
  - New section "Colunas de endereço" with:
    - a status line;
    - the header row (integer, optional);
    - the address shape (radio);
    - 8 dropdowns, each with a "(nenhuma)" item and an itemset from the local instance `geocod-colunas`. Relevance and required rules follow the shape: the full address is required; in parts mode, logradouro is required unless a CEP column is picked.
  - The model listens for `xforms-submit-done` on Orbeon's `fr-send-submission`, only when the answer's root is `resposta`. It copies the answer into `geocod-colunas` and the guesses into the data, and records `colunas/arquivo_lido` = the file name. `colunas/lido` is *calculated* as "the file read is the file attached". This is how the choice is dropped when the file is swapped, with no event on the attachment control.
  - `Upload.parse` reads the choice only when `lido = true`, and only the fields of the chosen shape. It refuses a choice with no address, street or CEP column (400 page). `Upload.parseForColumns` reads the file and typed header row for "Ler colunas".

### Task 5: Tests, deploy, browser check, docs
- **Status**: [x] Completed
- **Justification**: Global rule: verify before reporting.
- **What Was Done**:
  - `ColumnsTest` (8 tests) uses a CNEAS-shaped sample and covers:
    - header detection and delimiter sniffing past title lines;
    - labels and the answer XML;
    - the inbox parse with real row numbers;
    - the user's choice winning over the guess;
    - the side file read once and removed;
    - the form choice read only after "Ler colunas".
  - Two fixtures in `GeocodificacaoTest` changed from ref 3 to 4: the row after a blank line is spreadsheet row 4.
  - `mvn -o clean install`: **23 tests pass**. The bundle hot-deployed (`Started geocodificacao-colunas`).
  - Orbeon: template copied into the container, `properties-local.xml` re-rendered, form published with `publish_form()` (this form only), `docker restart fzl-orbeon`.
  - **Browser** (Chrome, signed in): attached the real CNEAS CSV (3.1 MB) and pressed **Ler colunas**. The form showed "Cabeçalho na linha 13, 19091 linhas de dados", shape "Numa coluna só", Endereço = `G: Endereço (ex.: Rodovia BR 364, km 52 S/N, …)`, Município = F, UF = E, CEP = (nenhuma). Switching to "Em colunas separadas" showed logradouro/número/complemento/bairro, with logradouro required.
  - fzl-gis check on two CNEAS rows (AC): the free-text address is parsed (street, number, bairro, município, UF). CNEFE and BrasilAPI give `not_found` (CNEFE has SP only; no CEP), and Nominatim finds both at `logradouro` precision.
- **Lessons (Orbeon 2025.1)**:
  - `dispatch(name=…, targetid="fr-form-model")` in a process did **not** run the form's own handler (no error logged). Listening for `xforms-submit-done` on `fr-send-submission` from the form model works, and `xxf:instance('fr-send-submission-response')` is readable from the form.
  - A **new** button label property (`oxf.fr.resource.<app>.<form>.pt.detail.buttons.<name>`) shows only after an Orbeon restart. New process properties are picked up live.

## 3. Known limits
- "Ler colunas" saves the Orbeon document. If the user leaves without pressing Geocodificar, that copy (with the addresses) stays in Orbeon's DB until someone deletes it.
- The free-text parser reads "Rodovia BR 364, km 52" as street "BR", number 364. Nominatim still answers, but at highway level.
- Files outside SP with no CEP depend on Nominatim (1 request/s): a 19k-row national file takes many hours in compare mode.
