package fzlbpms.geocodificacao;

import java.nio.file.Path;
import java.nio.file.Paths;

/** Environment settings, with the same defaults as the Blueprint placeholders. */
final class Env {

	private Env() {
	}

	static String get(String name, String fallback) {
		String value = System.getenv(name);
		return (value == null || value.isBlank()) ? fallback : value;
	}

	static Path inbox() {
		return Paths.get(get("GEOCOD_INBOX", "/opt/karaf/input_data/geocodificacao/inbox"));
	}

	static Path outbox() {
		return Paths.get(get("GEOCOD_OUTBOX", "/opt/karaf/output_data/geocodificacao/outbox"));
	}
}
