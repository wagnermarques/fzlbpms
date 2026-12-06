-- One row per CEP (postal code), built by the CNEFE loader for each UF.
-- Used by the CEP-level step of the matching ladder (§1.4 step 4).
-- Measured in SP (2026-12-06): median spread 65 m, p95 472 m, but 4,819 CEPs
-- (1.7%, holding 14.5% of addresses) spread > 2 km: generic city-wide "-000"
-- and rural "-899" codes, plus a few with stray points. Those are flagged
-- `generico` so a CEP-only match is not returned as if it were precise.
CREATE TABLE cnefe_cep (
    cep            char(8)  PRIMARY KEY,
    cod_uf         smallint NOT NULL,
    cod_municipio  integer  NOT NULL,          -- most frequent municipality of the CEP
    n_enderecos    integer  NOT NULL,
    n_logradouros  integer  NOT NULL,
    lat            double precision NOT NULL,  -- median: robust to stray points
    lon            double precision NOT NULL,
    spread_m       double precision NOT NULL,  -- std. deviation of the points, metres
    generico       boolean  NOT NULL           -- spread_m > 2000
);
CREATE INDEX cnefe_cep_uf_idx ON cnefe_cep (cod_uf);
