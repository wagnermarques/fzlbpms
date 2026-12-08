package fzlbpms.geocodificacao;

import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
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
		String path = exchange.getIn().getHeader(Exchange.FILE_PATH, String.class);
		ColumnChoice choice = path == null ? null : ColumnChoice.read(Paths.get(path));
		GeocodeJob job = parse(fileName, data, choice);
		exchange.setProperty(GeocodeJob.PROPERTY, job);
		exchange.getMessage().setBody("{\"source_name\":" + Json.str(fileName) + ",\"mode\":" + Json.str(job.mode)
				+ ",\"row_count\":" + job.rows.size() + "}");
	}

	static GeocodeJob parse(String fileName, byte[] data) {
		return parse(fileName, data, null);
	}

	/**
	 * @param choice the columns picked in the form, or null to guess the header
	 *               row ({@link Table#detectHeader}) and the columns by name
	 */
	static GeocodeJob parse(String fileName, byte[] data, ColumnChoice choice) {
		String text = Csv.decode(data);
		char delimiter = Csv.sniffDelimiter(text);
		List<List<String>> all = Csv.parse(text, delimiter);
		if (all.isEmpty()) {
			throw new IllegalArgumentException("arquivo vazio");
		}
		int headerIndex;
		if (choice != null && choice.headerRow > 0) {
			if (choice.headerRow > all.size()) {
				throw new IllegalArgumentException("a linha do cabeçalho (" + choice.headerRow + ") passa do fim do arquivo");
			}
			headerIndex = choice.headerRow - 1;
		} else {
			headerIndex = Table.detectHeader(all);
		}
		List<String> header = Table.trimmed(all.get(headerIndex));

		Map<String, Integer> mapping;
		if (choice != null && !choice.mapping.isEmpty()) {
			mapping = new LinkedHashMap<>(choice.mapping);
			for (Map.Entry<String, Integer> e : mapping.entrySet()) {
				while (header.size() <= e.getValue()) {
					header.add(""); // a picked column with data but no header text
				}
			}
		} else {
			mapping = ColumnMapper.map(header);
		}
		if (!ColumnMapper.usable(mapping)) {
			throw new IllegalArgumentException("nenhuma coluna de endereço reconhecida no cabeçalho (linha "
					+ (headerIndex + 1) + ") " + header
					+ "; use por exemplo: logradouro, numero, bairro, municipio, uf, cep (ou endereco),"
					+ " ou escolha as colunas no formulário com \"Ler colunas\"");
		}
		List<List<String>> rows = new ArrayList<>();
		List<Integer> refs = new ArrayList<>();
		for (int i = headerIndex + 1; i < all.size(); i++) {
			List<String> r = new ArrayList<>(all.get(i));
			if (Table.blank(r)) {
				continue; // empty lines (common at the end of Excel exports)
			}
			while (r.size() < header.size()) {
				r.add("");
			}
			rows.add(r);
			refs.add(i + 1); // the row number Excel shows (one CSV record = one spreadsheet row)
		}
		if (rows.isEmpty()) {
			throw new IllegalArgumentException("o arquivo só tem o cabeçalho");
		}
		String mode = fileName != null && fileName.toLowerCase().contains(".cascade.") ? "cascade" : "compare";
		return new GeocodeJob(fileName, mode, delimiter, header, rows, refs, mapping, headerIndex + 1);
	}
}
