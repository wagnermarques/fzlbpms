-- Comparison of the three providers (docs/features/gis-geocoding.md, Task 12).
-- Read-only views over geocode_result: nothing here changes stored data.
-- The rules mirror app/geocode/compare.py and app/geocode/types.py, so the
-- SQL answer and the API/CSV answer agree (checked by tests/test_comparison.py
-- and the live verification of Task 12).
-- PostGIS is not usable on this server (§1.5 #9), so distances use the
-- haversine formula in plain SQL, like app/geocode/geo.py.

-- Great-circle distance in metres (mean Earth radius 6,371,008.8 m, as geo.py).
CREATE FUNCTION gis_distance_m(lat1 double precision, lon1 double precision,
                               lat2 double precision, lon2 double precision)
RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN CASE WHEN lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN NULL
       ELSE 2 * 6371008.8 * asin(least(1, sqrt(
                power(sin(radians(lat2 - lat1) / 2), 2)
              + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2))))
       END;

-- Lower is better; same order as types.PRECISIONS, unknown last.
CREATE FUNCTION gis_precision_rank(p text)
RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN coalesce(array_position(
    ARRAY['numero', 'numero_aproximado', 'logradouro', 'cep', 'bairro', 'municipio'], p) - 1, 6);

-- One row per input row of a run, the three providers side by side.
-- best_*: among the ok answers, finest precision, then higher score, then
-- cnefe > nominatim > brasilapi (compare.pick_best). A provider that was not
-- asked (cascade mode) has NULL status.
CREATE VIEW v_geocode_comparison AS
WITH rows AS (
    SELECT r.run_id, r.row_ref,
           (array_agg(r.address_input ORDER BY r.provider))[1] AS address_input,
           (array_agg(r.address_key ORDER BY r.provider))[1]   AS address_key,
           max(r.status)    FILTER (WHERE r.provider = 'cnefe')     AS cnefe_status,
           max(r.lat)       FILTER (WHERE r.provider = 'cnefe' AND r.status = 'ok')     AS cnefe_lat,
           max(r.lon)       FILTER (WHERE r.provider = 'cnefe' AND r.status = 'ok')     AS cnefe_lon,
           max(r.precision) FILTER (WHERE r.provider = 'cnefe' AND r.status = 'ok')     AS cnefe_precision,
           max(r.score)     FILTER (WHERE r.provider = 'cnefe' AND r.status = 'ok')     AS cnefe_score,
           max(r.status)    FILTER (WHERE r.provider = 'brasilapi') AS brasilapi_status,
           max(r.lat)       FILTER (WHERE r.provider = 'brasilapi' AND r.status = 'ok') AS brasilapi_lat,
           max(r.lon)       FILTER (WHERE r.provider = 'brasilapi' AND r.status = 'ok') AS brasilapi_lon,
           max(r.precision) FILTER (WHERE r.provider = 'brasilapi' AND r.status = 'ok') AS brasilapi_precision,
           max(r.score)     FILTER (WHERE r.provider = 'brasilapi' AND r.status = 'ok') AS brasilapi_score,
           max(r.status)    FILTER (WHERE r.provider = 'nominatim') AS nominatim_status,
           max(r.lat)       FILTER (WHERE r.provider = 'nominatim' AND r.status = 'ok') AS nominatim_lat,
           max(r.lon)       FILTER (WHERE r.provider = 'nominatim' AND r.status = 'ok') AS nominatim_lon,
           max(r.precision) FILTER (WHERE r.provider = 'nominatim' AND r.status = 'ok') AS nominatim_precision,
           max(r.score)     FILTER (WHERE r.provider = 'nominatim' AND r.status = 'ok') AS nominatim_score
    FROM geocode_result r
    GROUP BY r.run_id, r.row_ref
),
best AS (
    SELECT DISTINCT ON (r.run_id, r.row_ref)
           r.run_id, r.row_ref, r.provider, r.lat, r.lon, r.precision, r.score
    FROM geocode_result r
    WHERE r.status = 'ok'
    ORDER BY r.run_id, r.row_ref, gis_precision_rank(r.precision), r.score DESC NULLS LAST,
             array_position(ARRAY['cnefe', 'nominatim', 'brasilapi'], r.provider)
)
SELECT g.id AS run_id, g.source_name, g.mode, g.created_at AS run_created_at,
       x.row_ref, x.address_input, x.address_key,
       x.cnefe_status, x.cnefe_lat, x.cnefe_lon, x.cnefe_precision, x.cnefe_score,
       x.brasilapi_status, x.brasilapi_lat, x.brasilapi_lon, x.brasilapi_precision, x.brasilapi_score,
       x.nominatim_status, x.nominatim_lat, x.nominatim_lon, x.nominatim_precision, x.nominatim_score,
       round(gis_distance_m(x.cnefe_lat, x.cnefe_lon, x.nominatim_lat, x.nominatim_lon))::integer AS dist_cnefe_nominatim_m,
       round(gis_distance_m(x.cnefe_lat, x.cnefe_lon, x.brasilapi_lat, x.brasilapi_lon))::integer AS dist_cnefe_brasilapi_m,
       round(gis_distance_m(x.brasilapi_lat, x.brasilapi_lon, x.nominatim_lat, x.nominatim_lon))::integer AS dist_brasilapi_nominatim_m,
       coalesce((x.cnefe_status = 'ok')::int, 0) + coalesce((x.brasilapi_status = 'ok')::int, 0)
         + coalesce((x.nominatim_status = 'ok')::int, 0) AS n_ok,
       b.provider AS best_provider, b.lat AS best_lat, b.lon AS best_lon,
       b.precision AS best_precision, b.score AS best_score
FROM rows x
JOIN geocode_run g ON g.id = x.run_id
LEFT JOIN best b ON b.run_id = x.run_id AND b.row_ref = x.row_ref;

COMMENT ON VIEW v_geocode_comparison IS
    'One row per input row and run: each provider''s answer, pairwise distances (m) and the best pick (same rule as compare.pick_best).';

-- Summaries as functions, not views, so the same SQL answers for one run
-- (p_run) or for every run (NULL): medians cannot be added up across runs.

-- Coverage per provider: how often each source answered, and how precisely.
-- rows_asked excludes providers not asked (cascade); transient = unavailable/error/disabled.
CREATE FUNCTION gis_provider_summary(p_run uuid DEFAULT NULL)
RETURNS TABLE (provider text, rows_asked bigint, ok bigint, pct_ok numeric, not_found bigint,
               no_coordinates bigint, transient bigint, prec_numero bigint, prec_numero_aproximado bigint,
               prec_logradouro bigint, prec_cep bigint, prec_bairro_municipio bigint, from_cache bigint)
LANGUAGE sql STABLE
AS $$
SELECT r.provider,
       count(*),
       count(*) FILTER (WHERE r.status = 'ok'),
       round(100.0 * count(*) FILTER (WHERE r.status = 'ok') / count(*), 1),
       count(*) FILTER (WHERE r.status = 'not_found'),
       count(*) FILTER (WHERE r.status = 'no_coordinates'),
       count(*) FILTER (WHERE r.status IN ('unavailable', 'error', 'disabled')),
       count(*) FILTER (WHERE r.precision = 'numero' AND r.status = 'ok'),
       count(*) FILTER (WHERE r.precision = 'numero_aproximado' AND r.status = 'ok'),
       count(*) FILTER (WHERE r.precision = 'logradouro' AND r.status = 'ok'),
       count(*) FILTER (WHERE r.precision = 'cep' AND r.status = 'ok'),
       count(*) FILTER (WHERE r.precision IN ('bairro', 'municipio') AND r.status = 'ok'),
       count(*) FILTER (WHERE r.from_cache)
FROM geocode_result r
WHERE p_run IS NULL OR r.run_id = p_run
GROUP BY r.provider
ORDER BY array_position(ARRAY['cnefe', 'brasilapi', 'nominatim'], r.provider)
$$;

COMMENT ON FUNCTION gis_provider_summary(uuid) IS
    'Per provider (one run, or all runs when NULL): answers by status and by precision.';

-- Agreement per provider pair, over rows where both answered ok.
-- within_300m mirrors CONFIRM_RADIUS_M, over_1km mirrors DIVERGENT_M (compare.py).
CREATE FUNCTION gis_pair_summary(p_run uuid DEFAULT NULL)
RETURNS TABLE (pair text, rows_both_ok bigint, median_m integer, p90_m integer, max_m integer,
               within_300m bigint, over_1km bigint)
LANGUAGE sql STABLE
AS $$
WITH c AS (
    SELECT * FROM v_geocode_comparison WHERE p_run IS NULL OR run_id = p_run
), pairs AS (
    SELECT 1 AS o, 'cnefe-nominatim' AS pair, dist_cnefe_nominatim_m AS d FROM c
    UNION ALL
    SELECT 2, 'cnefe-brasilapi', dist_cnefe_brasilapi_m FROM c
    UNION ALL
    SELECT 3, 'brasilapi-nominatim', dist_brasilapi_nominatim_m FROM c
)
SELECT pair,
       count(d),
       (percentile_cont(0.5) WITHIN GROUP (ORDER BY d))::integer,
       (percentile_cont(0.9) WITHIN GROUP (ORDER BY d))::integer,
       max(d),
       count(*) FILTER (WHERE d <= 300),
       count(*) FILTER (WHERE d > 1000)
FROM pairs
WHERE d IS NOT NULL
GROUP BY o, pair
ORDER BY o
$$;

COMMENT ON FUNCTION gis_pair_summary(uuid) IS
    'Per provider pair (one run, or all runs when NULL): distance between the answers (median, p90, max) and agreement counts.';
