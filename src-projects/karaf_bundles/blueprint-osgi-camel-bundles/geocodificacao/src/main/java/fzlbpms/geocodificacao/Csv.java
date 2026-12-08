package fzlbpms.geocodificacao;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Small RFC 4180 CSV reader/writer, so the bundle needs no camel-csv feature
 * in Karaf (docs/features/gis-geocoding.md, Task 10). Handles quoted fields
 * with delimiters, quotes ("") and line breaks inside, CRLF/LF, and a UTF-8 BOM.
 */
public final class Csv {

	private Csv() {
	}

	/** UTF-8 (BOM removed); Windows-1252 when the bytes are not valid UTF-8 (Excel "CSV" in pt-BR). */
	public static String decode(byte[] data) {
		int start = data.length >= 3 && (data[0] & 0xff) == 0xEF && (data[1] & 0xff) == 0xBB && (data[2] & 0xff) == 0xBF ? 3 : 0;
		try {
			return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
					.onUnmappableCharacter(CodingErrorAction.REPORT)
					.decode(ByteBuffer.wrap(data, start, data.length - start)).toString();
		} catch (CharacterCodingException e) {
			return new String(data, Charset.forName("windows-1252"));
		}
	}

	/**
	 * The candidate (; , TAB |) that appears most often, outside quotes, in the
	 * first 30 lines: more than one line, because exports may start with title
	 * lines that have no delimiter at all.
	 */
	public static char sniffDelimiter(String text) {
		char[] candidates = { ';', ',', '\t', '|' };
		int[] counts = new int[candidates.length];
		boolean quoted = false;
		int lines = 0;
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			if (c == '"') {
				quoted = !quoted;
			} else if (!quoted && c == '\n') {
				if (++lines >= 30) {
					break;
				}
			} else if (!quoted) {
				for (int k = 0; k < candidates.length; k++) {
					if (c == candidates[k]) {
						counts[k]++;
					}
				}
			}
		}
		int best = 1; // ',' when nothing is found
		for (int k = 0; k < candidates.length; k++) {
			if (counts[k] > counts[best]) {
				best = k;
			}
		}
		return candidates[best];
	}

	public static List<List<String>> parse(String text, char delimiter) {
		List<List<String>> rows = new ArrayList<>();
		List<String> row = new ArrayList<>();
		StringBuilder field = new StringBuilder();
		boolean quoted = false;
		boolean any = false; // something read on the current row
		int n = text.length();
		for (int i = 0; i < n; i++) {
			char c = text.charAt(i);
			if (quoted) {
				if (c == '"') {
					if (i + 1 < n && text.charAt(i + 1) == '"') {
						field.append('"');
						i++;
					} else {
						quoted = false;
					}
				} else {
					field.append(c);
				}
			} else if (c == '"') {
				quoted = true;
				any = true;
			} else if (c == delimiter) {
				row.add(field.toString());
				field.setLength(0);
				any = true;
			} else if (c == '\r' || c == '\n') {
				if (c == '\r' && i + 1 < n && text.charAt(i + 1) == '\n') {
					i++;
				}
				if (any || field.length() > 0) {
					row.add(field.toString());
					rows.add(row);
				}
				row = new ArrayList<>();
				field.setLength(0);
				any = false;
			} else {
				field.append(c);
				any = true;
			}
		}
		if (any || field.length() > 0) {
			row.add(field.toString());
			rows.add(row);
		}
		return rows;
	}

	public static String format(List<List<String>> rows, char delimiter) {
		StringBuilder sb = new StringBuilder();
		for (List<String> row : rows) {
			for (int i = 0; i < row.size(); i++) {
				if (i > 0) {
					sb.append(delimiter);
				}
				sb.append(quote(row.get(i), delimiter));
			}
			sb.append("\r\n");
		}
		return sb.toString();
	}

	static String quote(String v, char delimiter) {
		if (v == null) {
			return "";
		}
		if (v.indexOf(delimiter) >= 0 || v.indexOf('"') >= 0 || v.indexOf('\n') >= 0 || v.indexOf('\r') >= 0) {
			return "\"" + v.replace("\"", "\"\"") + "\"";
		}
		return v;
	}
}
