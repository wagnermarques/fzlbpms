package fzlbpms.geocodificacao;

/** Minimal HTML pages for the upload answer and the job status (pt-BR, no scripts). */
final class Html {

	private Html() {
	}

	static String esc(String s) {
		if (s == null) {
			return "";
		}
		StringBuilder b = new StringBuilder(s.length());
		for (char c : s.toCharArray()) {
			switch (c) {
			case '&': b.append("&amp;"); break;
			case '<': b.append("&lt;"); break;
			case '>': b.append("&gt;"); break;
			case '"': b.append("&quot;"); break;
			case '\'': b.append("&#39;"); break;
			default: b.append(c);
			}
		}
		return b.toString();
	}

	/** @param refreshSeconds 0 for no auto refresh; {@code body} is already-escaped HTML. */
	static String page(String title, String body, int refreshSeconds) {
		return "<!DOCTYPE html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\">"
				+ (refreshSeconds > 0 ? "<meta http-equiv=\"refresh\" content=\"" + refreshSeconds + "\">" : "")
				+ "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
				+ "<title>" + esc(title) + "</title><style>"
				+ "body{font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;line-height:1.5;color:#222}"
				+ "h1{font-size:1.4rem}.box{border:1px solid #ccc;border-radius:6px;padding:1rem;margin:1rem 0}"
				+ ".ok{border-color:#2e7d32}.err{border-color:#c62828}a.btn{display:inline-block;padding:.5rem 1rem;"
				+ "background:#1565c0;color:#fff;border-radius:4px;text-decoration:none;margin:.25rem .5rem .25rem 0}"
				+ "pre{white-space:pre-wrap;background:#f6f6f6;padding:.75rem}code{background:#f0f0f0;padding:0 .2rem}"
				+ "</style></head><body><h1>" + esc(title) + "</h1>" + body + "</body></html>\n";
	}
}
