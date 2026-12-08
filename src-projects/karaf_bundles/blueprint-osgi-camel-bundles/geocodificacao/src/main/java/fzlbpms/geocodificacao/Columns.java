package fzlbpms.geocodificacao;

import java.util.List;
import java.util.Map;

/**
 * The answer to the form's "Ler colunas" button: the header row found (or the
 * one the user typed), the columns to offer in the dropdowns, and the columns
 * guessed for each field. Orbeon stores it in {@code fr-send-submission-response}
 * (send with {@code replace="instance"}); the form copies the guesses into its
 * data, where the user can change them.
 *
 * <pre>
 * &lt;resposta&gt;
 *   &lt;erro/&gt;                              non-empty: shown to the user instead
 *   &lt;arquivo&gt;cneas.csv&lt;/arquivo&gt;
 *   &lt;linha_cabecalho&gt;13&lt;/linha_cabecalho&gt;  row number as Excel shows it
 *   &lt;linhas_dados&gt;18972&lt;/linhas_dados&gt;
 *   &lt;colunas&gt;&lt;coluna&gt;&lt;valor&gt;6&lt;/valor&gt;&lt;rotulo&gt;G: Endereço (ex.: Rua ...)&lt;/rotulo&gt;&lt;/coluna&gt;...&lt;/colunas&gt;
 *   &lt;sugestao&gt;&lt;forma&gt;completo&lt;/forma&gt;&lt;endereco&gt;6&lt;/endereco&gt;&lt;logradouro/&gt;...&lt;/sugestao&gt;
 * &lt;/resposta&gt;
 * </pre>
 */
final class Columns {

	private Columns() {
	}

	/**
	 * @param csv       the spreadsheet as CSV bytes (an .xlsx already converted)
	 * @param headerRow 1-based header row typed by the user, or 0 to detect it
	 */
	static String describe(String fileName, byte[] csv, int headerRow) {
		String text = Csv.decode(csv);
		List<List<String>> all = Csv.parse(text, Csv.sniffDelimiter(text));
		if (all.isEmpty()) {
			return error("o arquivo está vazio");
		}
		if (headerRow > all.size()) {
			return error("a linha do cabeçalho (" + headerRow + ") passa do fim do arquivo, que tem " + all.size()
					+ " linhas");
		}
		int headerIndex = headerRow > 0 ? headerRow - 1 : Table.detectHeader(all);
		List<String> header = Table.trimmed(all.get(headerIndex));
		int dataRows = 0;
		for (int i = headerIndex + 1; i < all.size(); i++) {
			if (!Table.blank(all.get(i))) {
				dataRows++;
			}
		}
		Map<String, Integer> guess = ColumnMapper.map(header);

		StringBuilder x = new StringBuilder("<resposta><erro/>");
		x.append("<arquivo>").append(xml(fileName == null ? "" : fileName)).append("</arquivo>");
		x.append("<linha_cabecalho>").append(headerIndex + 1).append("</linha_cabecalho>");
		x.append("<linhas_dados>").append(dataRows).append("</linhas_dados>");
		x.append("<colunas>");
		for (int c : Table.usefulColumns(all, headerIndex)) {
			String example = Table.example(all, headerIndex, c);
			String label = Table.label(header, c) + (example.isEmpty() ? "" : " (ex.: " + example + ")");
			x.append("<coluna><valor>").append(c).append("</valor><rotulo>").append(xml(label))
					.append("</rotulo></coluna>");
		}
		x.append("</colunas><sugestao><forma>").append(Table.shape(guess)).append("</forma>");
		for (String f : ColumnMapper.FIELDS) {
			Integer idx = guess.get(f);
			x.append('<').append(f).append('>').append(idx == null ? "" : idx.toString()).append("</").append(f).append('>');
		}
		x.append("</sugestao></resposta>");
		return x.toString();
	}

	/** Escaped, without the control characters XML 1.0 refuses. */
	static String xml(String s) {
		return Html.esc(s.replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\uFFFE\\uFFFF]", ""));
	}

	static String error(String message) {
		return "<resposta><erro>" + xml(UploadProcessor.capitalize(message)) + "</erro><colunas/><sugestao/></resposta>";
	}
}
