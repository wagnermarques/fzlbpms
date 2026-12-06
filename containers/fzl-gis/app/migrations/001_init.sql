-- fzl-gis initial schema (docs/features/gis-geocoding.md, Task 3).
-- Coordinates are plain double precision (WGS84 lat/lon): PostGIS is optional
-- for now (§1.5 #9); a later migration can add geometry columns.
-- Lookup indexes for CNEFE are created by the loader (Task 5) after the bulk load.

-- IBGE municipalities: CNEFE has only COD_MUNICIPIO, users write the name.
CREATE TABLE ibge_municipio (
    cod_municipio integer PRIMARY KEY,           -- 7-digit IBGE code
    cod_uf        smallint NOT NULL,
    uf            char(2)  NOT NULL,
    nome          text     NOT NULL,
    nome_norm     text     NOT NULL              -- normalized (upper, no accents)
);
CREATE INDEX ibge_municipio_uf_nome_idx ON ibge_municipio (uf, nome_norm);

-- CNEFE 2022 grouped by address (one row per município+CEP+street+number+modifier;
-- the raw file has one row per dwelling/establishment).
CREATE TABLE cnefe_endereco (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cod_uf            smallint NOT NULL,
    cod_municipio     integer  NOT NULL,
    cep               char(8)  NOT NULL,
    localidade        text,                      -- DSC_LOCALIDADE (bairro/locality)
    tipo_logradouro   text,                      -- NOM_TIPO_SEGLOGR (RUA, AVENIDA, ...)
    titulo_logradouro text,                      -- NOM_TITULO_SEGLOGR (DOUTOR, PADRE, ...)
    nome_logradouro   text,                      -- NOM_SEGLOGR
    numero            integer,                   -- NUM_ENDERECO (0 = sem número)
    modificador       text,                      -- DSC_MODIFICADOR (SN, A, KM, ...)
    logradouro_norm   text     NOT NULL,         -- normalized tipo + nome (no título)
    lat               double precision NOT NULL,
    lon               double precision NOT NULL,
    nv_geo_coord      smallint NOT NULL,         -- best (lowest) level in the group, 1..6
    n_registros       integer  NOT NULL          -- raw CNEFE rows merged into this one
);

-- One row per state load, so we know what is in the table and from which file.
CREATE TABLE cnefe_carga (
    cod_uf        smallint PRIMARY KEY,
    uf            char(2)  NOT NULL,
    source_url    text     NOT NULL,
    source_bytes  bigint,
    rows_raw      bigint,
    rows_grouped  bigint,
    loaded_at     timestamptz NOT NULL DEFAULT now()
);

-- Per-provider cache: an address is sent to an external API at most once.
CREATE TABLE geocode_cache (
    address_key     text NOT NULL,               -- hash of the normalized address
    provider        text NOT NULL,
    status          text NOT NULL,
    lat             double precision,
    lon             double precision,
    precision       text,
    score           real,
    matched_address text,
    raw             jsonb,
    created_at      timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (address_key, provider),
    CONSTRAINT geocode_cache_provider_chk CHECK (provider IN ('cnefe', 'brasilapi', 'nominatim', 'viacep')),
    CONSTRAINT geocode_cache_status_chk CHECK (status IN ('ok', 'not_found', 'no_coordinates', 'unavailable', 'error', 'disabled'))
);

-- A run = one file (or one API batch) processed by Camel.
CREATE TABLE geocode_run (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_name text,
    mode        text NOT NULL DEFAULT 'compare',
    row_count   integer,
    created_at  timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    CONSTRAINT geocode_run_mode_chk CHECK (mode IN ('compare', 'cascade'))
);

-- Every provider answer for every input row: the base of the comparison.
CREATE TABLE geocode_result (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id          uuid    NOT NULL REFERENCES geocode_run (id) ON DELETE CASCADE,
    row_ref         integer NOT NULL,            -- row number in the source file
    address_input   jsonb   NOT NULL,            -- address as received (after Camel ETL)
    address_key     text    NOT NULL,
    provider        text    NOT NULL,
    status          text    NOT NULL,
    lat             double precision,
    lon             double precision,
    precision       text,
    score           real,
    matched_address text,
    from_cache      boolean NOT NULL DEFAULT false,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT geocode_result_uniq UNIQUE (run_id, row_ref, provider),
    CONSTRAINT geocode_result_provider_chk CHECK (provider IN ('cnefe', 'brasilapi', 'nominatim')),
    CONSTRAINT geocode_result_status_chk CHECK (status IN ('ok', 'not_found', 'no_coordinates', 'unavailable', 'error', 'disabled'))
);
CREATE INDEX geocode_result_address_key_idx ON geocode_result (address_key);
CREATE INDEX geocode_result_provider_status_idx ON geocode_result (provider, status);
