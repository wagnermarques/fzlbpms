package fzlbpms.geocodificacao;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Maps the file's header names to fzl-gis address fields. Names are compared
 * without accents, case or punctuation ("Número" = "numero" = "NUMERO"), so
 * most real spreadsheets work without a mapping step.
 */
public final class ColumnMapper {

	public static final String[] FIELDS = { "endereco", "logradouro", "numero", "complemento", "bairro", "municipio",
			"uf", "cep" };

	private static final Map<String, String> ALIASES = new LinkedHashMap<>();

	static {
		alias("endereco", "endereco", "endereco_completo", "endereco_completo_", "address", "full_address");
		alias("logradouro", "logradouro", "rua", "rua_avenida", "via", "street", "nome_logradouro");
		alias("numero", "numero", "num", "n", "no", "nro", "n_", "number", "numero_logradouro");
		alias("complemento", "complemento", "compl");
		alias("bairro", "bairro", "distrito", "neighborhood", "neighbourhood");
		alias("municipio", "municipio", "cidade", "city", "localidade", "nome_municipio");
		alias("uf", "uf", "estado", "sigla_uf", "state");
		alias("cep", "cep", "codigo_postal", "postal_code", "zip", "zip_code");
	}

	private ColumnMapper() {
	}

	private static void alias(String field, String... names) {
		for (String n : names) {
			ALIASES.put(n, field);
		}
	}

	public static String key(String header) {
		String s = Normalizer.normalize(header == null ? "" : header.trim(), Normalizer.Form.NFD)
				.replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
		s = s.replace("º", "o").replace("°", "o");
		return s.replaceAll("[^a-z0-9]+", "_").replaceAll("^_+|_+$", "");
	}

	/** field -> column index; the first column with a given meaning wins. */
	public static Map<String, Integer> map(List<String> header) {
		Map<String, Integer> out = new LinkedHashMap<>();
		for (int i = 0; i < header.size(); i++) {
			String field = ALIASES.get(key(header.get(i)));
			if (field != null && !out.containsKey(field)) {
				out.put(field, i);
			}
		}
		return out;
	}

	/** A file is usable when it has a street (or free-text address) column, or at least a CEP column. */
	public static boolean usable(Map<String, Integer> mapping) {
		return mapping.containsKey("logradouro") || mapping.containsKey("endereco") || mapping.containsKey("cep");
	}
}
