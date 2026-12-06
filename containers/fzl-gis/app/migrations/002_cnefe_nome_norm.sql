-- Street name without type/title (e.g. 'FUNCHAL' for 'RUA FUNCHAL'), so user
-- input like "Funchal 418" or "R. Dr. Arnaldo" can still match by similarity.
-- Filled by the CNEFE loader; trigram index created by the loader after the load.
ALTER TABLE cnefe_endereco ADD COLUMN nome_norm text NOT NULL DEFAULT '';
ALTER TABLE cnefe_endereco ALTER COLUMN nome_norm DROP DEFAULT;
