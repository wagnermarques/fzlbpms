package fzlbpms.geocodificacao;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

/**
 * The original rows, unchanged and in the same order, plus the geocoding
 * columns: first the suggested location (gis_*), then each source's own
 * answer (cnefe_*, brasilapi_*, nominatim_*) and the distances between them,
 * so the three methods can be compared in the spreadsheet itself (§1.5).
 *
 * Written as UTF-8 with BOM (Excel opens it with the right accents), with the
 * input's delimiter. The body becomes the bytes; property geocodOutName gets
 * "<base>.geocoded.csv".
 */
public class WriteOutputProcessor implements Processor {

	static final String[] PROVIDERS = { "cnefe", "brasilapi", "nominatim" };
	static final String[] PAIRS = { "cnefe-nominatim", "cnefe-brasilapi", "brasilapi-nominatim" };

	static final List<String> COLUMNS = columns();

	private static List<String> columns() {
		List<String> c = new ArrayList<>(Arrays.asList("gis_linha", "gis_status", "gis_lat", "gis_lon", "gis_fonte",
				"gis_precisao", "gis_score", "gis_endereco_encontrado", "gis_confirmado_por", "gis_divergente"));
		for (String p : PROVIDERS) {
			for (String f : new String[] { "status", "lat", "lon", "precisao", "score", "endereco" }) {
				c.add(p + "_" + f);
			}
		}
		for (String pair : PAIRS) {
			c.add("dist_" + pair.replace('-', '_') + "_m");
		}
		c.add("gis_run_id");
		return c;
	}

	@Override
	public void process(Exchange exchange) throws Exception {
		GeocodeJob job = exchange.getProperty(GeocodeJob.PROPERTY, GeocodeJob.class);
		byte[] bom = { (byte) 0xEF, (byte) 0xBB, (byte) 0xBF };
		byte[] text = render(job).getBytes(StandardCharsets.UTF_8);
		byte[] out = new byte[bom.length + text.length];
		System.arraycopy(bom, 0, out, 0, bom.length);
		System.arraycopy(text, 0, out, bom.length, text.length);
		exchange.getMessage().setBody(out);
		exchange.setProperty("geocodOutName", job.getBaseName() + ".geocoded.csv");
	}

	static String render(GeocodeJob job) {
		List<List<String>> out = new ArrayList<>();
		List<String> head = new ArrayList<>(job.header);
		head.addAll(COLUMNS);
		out.add(head);
		for (int i = 0; i < job.rows.size(); i++) {
			List<String> row = new ArrayList<>(job.rows.get(i));
			row.addAll(values(GeocodeJob.ref(i), job.results.get(GeocodeJob.ref(i)), job.runId));
			out.add(row);
		}
		return Csv.format(out, job.delimiter);
	}

	@SuppressWarnings("unchecked")
	static List<String> values(int ref, Map<String, Object> r, String runId) {
		List<String> v = new ArrayList<>();
		v.add(String.valueOf(ref));
		if (r == null) { // batch never answered: the route stops before writing, but stay safe
			v.add("sem_resposta");
			while (v.size() < COLUMNS.size() - 1) {
				v.add("");
			}
			v.add(runId == null ? "" : runId);
			return v;
		}
		Map<String, Object> results = (Map<String, Object>) r.get("results");
		Map<String, Object> best = (Map<String, Object>) r.get("best");
		Map<String, Object> dist = (Map<String, Object>) r.get("distances_m");

		v.add(status(r, results, best));
		v.add(best == null ? "" : Json.num(best.get("lat")));
		v.add(best == null ? "" : Json.num(best.get("lon")));
		v.add(best == null ? "" : str(best.get("provider")));
		v.add(best == null ? "" : str(best.get("precision")));
		v.add(best == null ? "" : Json.num(best.get("score")));
		v.add(best == null ? "" : str(best.get("matched_address")));
		v.add(best == null ? "" : join(best.get("confirmado_por")));
		v.add(best == null ? "" : join(best.get("divergente")));
		for (String p : PROVIDERS) {
			Map<String, Object> pr = results == null ? null : (Map<String, Object>) results.get(p);
			if (pr == null) {
				v.addAll(Arrays.asList("nao_consultado", "", "", "", "", "")); // cascade stopped before it
				continue;
			}
			v.add(str(pr.get("status")));
			v.add(Json.num(pr.get("lat")));
			v.add(Json.num(pr.get("lon")));
			v.add(str(pr.get("precision")));
			v.add(Json.num(pr.get("score")));
			v.add(str(pr.get("matched_address")));
		}
		for (String pair : PAIRS) {
			v.add(dist == null ? "" : Json.num(dist.get(pair)));
		}
		v.add(runId == null ? "" : runId);
		return v;
	}

	@SuppressWarnings("unchecked")
	static String status(Map<String, Object> row, Map<String, Object> results, Map<String, Object> best) {
		if (best != null) {
			return "ok";
		}
		Map<String, Object> norm = (Map<String, Object>) row.get("normalized");
		if (norm != null && str(norm.get("nome")).isEmpty() && str(norm.get("cep")).isEmpty()) {
			return "endereco_insuficiente"; // neither a street nor a CEP: no source was asked
		}
		if (results != null) {
			for (Object o : results.values()) {
				String st = str(((Map<String, Object>) o).get("status"));
				if (st.equals("error") || st.equals("unavailable")) {
					return "erro_servico"; // retry later: fzl-gis never caches transient failures
				}
			}
		}
		return "nao_encontrado";
	}

	private static String str(Object o) {
		return o == null ? "" : o.toString();
	}

	private static String join(Object o) {
		if (o instanceof Collection) {
			List<String> parts = new ArrayList<>();
			for (Object x : (Collection<?>) o) {
				parts.add(String.valueOf(x));
			}
			return String.join(" ", parts);
		}
		return str(o);
	}
}
