package fzlbpms.geocodificacao;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Where the header is, and what to call each column. Government exports often
 * start with a few title lines (ministry name, report title, filters) before
 * the real header, so the header is not always the first row.
 */
final class Table {

	/** Rows looked at when searching for the header. */
	static final int SEARCH_ROWS = 50;

	private Table() {
	}

	static int nonBlank(List<String> row) {
		int n = 0;
		for (String v : row) {
			if (v != null && !v.trim().isEmpty()) {
				n++;
			}
		}
		return n;
	}

	static boolean blank(List<String> row) {
		return nonBlank(row) == 0;
	}

	/**
	 * Index (0-based) of the header row:
	 * <ol>
	 * <li>the first of the first {@link #SEARCH_ROWS} rows with at least two
	 * filled cells where a street, address or CEP column is recognised;</li>
	 * <li>otherwise the first row with at least half as many filled cells as the
	 * fullest row (title lines have one or two cells; the header has them all);</li>
	 * <li>otherwise 0.</li>
	 * </ol>
	 */
	static int detectHeader(List<List<String>> all) {
		int limit = Math.min(all.size(), SEARCH_ROWS);
		for (int i = 0; i < limit; i++) {
			List<String> row = all.get(i);
			if (nonBlank(row) >= 2 && ColumnMapper.usable(ColumnMapper.map(trimmed(row)))) {
				return i;
			}
		}
		int max = 0;
		for (int i = 0; i < limit; i++) {
			max = Math.max(max, nonBlank(all.get(i)));
		}
		for (int i = 0; i < limit; i++) {
			int n = nonBlank(all.get(i));
			if (n >= 2 && n * 2 >= max) {
				return i;
			}
		}
		return 0;
	}

	static List<String> trimmed(List<String> row) {
		List<String> out = new ArrayList<>(row.size());
		for (String v : row) {
			out.add(v == null ? "" : v.trim());
		}
		return out;
	}

	/** 0 -> "A", 25 -> "Z", 26 -> "AA": the column letter Excel shows. */
	static String letter(int index) {
		StringBuilder sb = new StringBuilder();
		int n = index + 1;
		while (n > 0) {
			int r = (n - 1) % 26;
			sb.insert(0, (char) ('A' + r));
			n = (n - 1) / 26;
		}
		return sb.toString();
	}

	/** Header text on one line ("CNPJ da\nEntidade" -> "CNPJ da Entidade"); blank -> "". */
	static String oneLine(String s) {
		return s == null ? "" : s.replaceAll("\\s+", " ").trim();
	}

	/** "G: Endereço", or "D: (sem nome)" for a column with data but no header text. */
	static String label(List<String> header, int index) {
		String name = index < header.size() ? oneLine(header.get(index)) : "";
		return letter(index) + ": " + (name.isEmpty() ? "(sem nome)" : name);
	}

	/** The first non-blank value of a column below the header, cut to 60 characters, for the form's labels. */
	static String example(List<List<String>> all, int headerIndex, int column) {
		for (int i = headerIndex + 1; i < all.size() && i <= headerIndex + SEARCH_ROWS; i++) {
			List<String> row = all.get(i);
			if (column < row.size()) {
				String v = oneLine(row.get(column));
				if (!v.isEmpty()) {
					return v.length() > 60 ? v.substring(0, 57) + "..." : v;
				}
			}
		}
		return "";
	}

	/** Columns worth offering: a header text or at least one value below it. */
	static List<Integer> usefulColumns(List<List<String>> all, int headerIndex) {
		List<String> header = all.get(headerIndex);
		int width = header.size();
		for (int i = headerIndex + 1; i < all.size() && i <= headerIndex + SEARCH_ROWS; i++) {
			width = Math.max(width, all.get(i).size());
		}
		List<Integer> out = new ArrayList<>();
		for (int c = 0; c < width; c++) {
			boolean named = c < header.size() && !oneLine(header.get(c)).isEmpty();
			if (named || !example(all, headerIndex, c).isEmpty()) {
				out.add(c);
			}
		}
		return out;
	}

	/** "completo" (one free-text column) or "partes" (street, number... in separate columns). */
	static String shape(Map<String, Integer> mapping) {
		return mapping.containsKey("logradouro") || !mapping.containsKey("endereco") ? "partes" : "completo";
	}
}
