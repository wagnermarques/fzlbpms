package fzlbpms.geocodificacao;

import java.math.BigDecimal;

final class Json {

	private Json() {
	}

	static String str(String value) {
		if (value == null) {
			return "null";
		}
		StringBuilder sb = new StringBuilder("\"");
		for (int i = 0; i < value.length(); i++) {
			char c = value.charAt(i);
			switch (c) {
			case '"':
				sb.append("\\\"");
				break;
			case '\\':
				sb.append("\\\\");
				break;
			case '\n':
				sb.append("\\n");
				break;
			case '\r':
				sb.append("\\r");
				break;
			case '\t':
				sb.append("\\t");
				break;
			default:
				if (c < 0x20) {
					sb.append(String.format("\\u%04x", (int) c));
				} else {
					sb.append(c);
				}
			}
		}
		return sb.append('"').toString();
	}

	/** Plain decimal text for CSV output ("-23.594229", never "1.0E-4"); "" for null. */
	static String num(Object value) {
		if (value == null) {
			return "";
		}
		if (value instanceof Number) {
			BigDecimal bd = new BigDecimal(value.toString()).stripTrailingZeros();
			return bd.scale() < 0 ? bd.setScale(0).toPlainString() : bd.toPlainString();
		}
		return value.toString();
	}
}
