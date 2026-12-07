package fzlbpms.geocodificacao;

import java.util.List;
import java.util.Map;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

import com.jayway.jsonpath.JsonPath;

/** One POST /geocode/batch answer -> GeocodeJob.results, keyed by row number. */
public class MergeBatchProcessor implements Processor {

	@Override
	public void process(Exchange exchange) throws Exception {
		GeocodeJob job = exchange.getProperty(GeocodeJob.PROPERTY, GeocodeJob.class);
		merge(job, exchange.getMessage().getMandatoryBody(String.class));
	}

	static void merge(GeocodeJob job, String json) {
		List<Map<String, Object>> rows = JsonPath.parse(json).read("$.rows");
		for (Map<String, Object> r : rows) {
			Object ref = r.get("ref");
			if (ref instanceof Number) {
				job.results.put(((Number) ref).intValue(), r);
			}
		}
	}
}
