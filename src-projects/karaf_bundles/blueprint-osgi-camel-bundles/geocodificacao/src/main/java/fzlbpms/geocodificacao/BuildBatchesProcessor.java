package fzlbpms.geocodificacao;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

/**
 * After POST /runs: keeps the run_id and turns the rows into JSON bodies for
 * POST /geocode/batch, at most batchSize rows each (fzl-gis accepts 50).
 * Values are trimmed; fzl-gis does the rest of the cleaning (CEP digits, UF,
 * abbreviations), so it stays in one place.
 */
public class BuildBatchesProcessor implements Processor {

	private int batchSize = 50;

	public void setBatchSize(int batchSize) {
		this.batchSize = Math.max(1, Math.min(50, batchSize));
	}

	@Override
	public void process(Exchange exchange) throws Exception {
		GeocodeJob job = exchange.getProperty(GeocodeJob.PROPERTY, GeocodeJob.class);
		job.runId = exchange.getProperty("geocodRunId", String.class);
		exchange.getMessage().setBody(batches(job, batchSize));
	}

	static List<String> batches(GeocodeJob job, int size) {
		List<String> out = new ArrayList<>();
		for (int start = 0; start < job.rows.size(); start += size) {
			StringBuilder sb = new StringBuilder();
			sb.append("{\"mode\":").append(Json.str(job.mode));
			if (job.runId != null) {
				sb.append(",\"run_id\":").append(Json.str(job.runId));
			}
			sb.append(",\"rows\":[");
			int end = Math.min(job.rows.size(), start + size);
			for (int i = start; i < end; i++) {
				if (i > start) {
					sb.append(',');
				}
				sb.append("{\"ref\":").append(GeocodeJob.ref(i));
				List<String> row = job.rows.get(i);
				for (Map.Entry<String, Integer> e : job.mapping.entrySet()) {
					String v = row.get(e.getValue()).trim();
					if (!v.isEmpty()) {
						sb.append(',').append(Json.str(e.getKey())).append(':').append(Json.str(v));
					}
				}
				sb.append('}');
			}
			sb.append("]}");
			out.add(sb.toString());
		}
		return out;
	}
}
