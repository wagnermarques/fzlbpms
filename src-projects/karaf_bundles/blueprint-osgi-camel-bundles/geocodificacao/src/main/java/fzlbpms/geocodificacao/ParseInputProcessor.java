package fzlbpms.geocodificacao;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

/**
 * Input file bytes (CSV; an .xlsx was already converted by fzl-gis) -> GeocodeJob
 * in the exchange property, and the body becomes the JSON for POST /runs.
 *
 * A file whose name contains ".cascade." (e.g. clientes.cascade.csv) runs in
 * cascade mode, which is much faster (Nominatim only when CNEFE fails); any
 * other file runs in compare mode, the default of §1.5.
 */
public class ParseInputProcessor implements Processor {

	@Override
	public void process(Exchange exchange) throws Exception {
		String fileName = exchange.getProperty("geocodFileName", String.class);
		byte[] data = exchange.getMessage().getMandatoryBody(byte[].class);
		GeocodeJob job = parse(fileName, data);
		exchange.setProperty(GeocodeJob.PROPERTY, job);
		exchange.getMessage().setBody("{\"source_name\":" + Json.str(fileName) + ",\"mode\":" + Json.str(job.mode)
				+ ",\"row_count\":" + job.rows.size() + "}");
	}

	static GeocodeJob parse(String fileName, byte[] data) {
		String text = Csv.decode(data);
		char delimiter = Csv.sniffDelimiter(text);
		List<List<String>> all = Csv.parse(text, delimiter);
		if (all.isEmpty()) {
			throw new IllegalArgumentException("arquivo vazio");
		}
		List<String> header = new ArrayList<>();
		for (String h : all.get(0)) {
			header.add(h.trim());
		}
		Map<String, Integer> mapping = ColumnMapper.map(header);
		if (!ColumnMapper.usable(mapping)) {
			throw new IllegalArgumentException("nenhuma coluna de endereço reconhecida no cabeçalho " + header
					+ "; use por exemplo: logradouro, numero, bairro, municipio, uf, cep (ou endereco)");
		}
		List<List<String>> rows = new ArrayList<>();
		for (int i = 1; i < all.size(); i++) {
			List<String> r = new ArrayList<>(all.get(i));
			boolean blank = true;
			for (String v : r) {
				if (!v.trim().isEmpty()) {
					blank = false;
					break;
				}
			}
			if (blank) {
				continue; // empty lines (common at the end of Excel exports)
			}
			while (r.size() < header.size()) {
				r.add("");
			}
			rows.add(r);
		}
		if (rows.isEmpty()) {
			throw new IllegalArgumentException("o arquivo só tem o cabeçalho");
		}
		String mode = fileName != null && fileName.toLowerCase().contains(".cascade.") ? "cascade" : "compare";
		return new GeocodeJob(fileName, mode, delimiter, header, rows, mapping);
	}
}
