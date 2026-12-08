package fzlbpms.geocodificacao;

import java.io.IOException;
import java.io.StringReader;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Properties;

/**
 * The columns the user picked in the Orbeon form ("Ler colunas"): which row is
 * the header and which column feeds each fzl-gis field. Travels from the upload
 * to the inbox route as a hidden side file {@code inbox/.<inboxName>.colunas}
 * (Java properties), written before the spreadsheet itself, so the route always
 * finds it. Without a side file the route guesses the header and the columns.
 */
final class ColumnChoice {

	/** 1-based row number of the header as Excel shows it; 0 = detect. */
	int headerRow;
	/** fzl-gis field -> 0-based column index; only the fields the user picked. */
	final Map<String, Integer> mapping = new LinkedHashMap<>();

	static Path sideFile(Path spreadsheet) {
		return spreadsheet.resolveSibling("." + spreadsheet.getFileName() + ".colunas");
	}

	String format() {
		Properties p = new Properties();
		if (headerRow > 0) {
			p.setProperty("linha_cabecalho", String.valueOf(headerRow));
		}
		for (Map.Entry<String, Integer> e : mapping.entrySet()) {
			p.setProperty(e.getKey(), String.valueOf(e.getValue()));
		}
		StringWriter w = new StringWriter();
		try {
			p.store(w, "geocodificacao: colunas escolhidas no formulario");
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
		return w.toString();
	}

	static ColumnChoice parse(String text) {
		Properties p = new Properties();
		try {
			p.load(new StringReader(text));
		} catch (IOException e) {
			throw new IllegalArgumentException("arquivo de colunas ilegível");
		}
		ColumnChoice c = new ColumnChoice();
		c.headerRow = number(p.getProperty("linha_cabecalho"), 0);
		for (String f : ColumnMapper.FIELDS) {
			int idx = number(p.getProperty(f), -1);
			if (idx >= 0) {
				c.mapping.put(f, idx);
			}
		}
		return c;
	}

	/**
	 * Reads the side file of {@code spreadsheet}; null when there is none. It is
	 * not removed here: if Karaf or the bundle restarts mid-file, Camel reads the
	 * spreadsheet again and must find the choice again. {@link #discard} removes
	 * it when the file is done or failed.
	 */
	static ColumnChoice read(Path spreadsheet) throws IOException {
		Path side = sideFile(spreadsheet);
		if (!Files.isRegularFile(side)) {
			return null;
		}
		return parse(new String(Files.readAllBytes(side), StandardCharsets.UTF_8));
	}

	static void discard(Path spreadsheet) throws IOException {
		Files.deleteIfExists(sideFile(spreadsheet));
	}

	static int number(String s, int fallback) {
		if (s == null || !s.trim().matches("\\d{1,7}")) {
			return fallback;
		}
		return Integer.parseInt(s.trim());
	}
}
