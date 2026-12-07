package fzlbpms.geocodificacao;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Where an uploaded file is, found by its job id from the file names alone (no
 * extra state to keep in sync with the inbox route):
 * <ul>
 * <li>{@code outbox/<jobId>__*.geocoded.resumo.json} → done (written last);</li>
 * <li>{@code outbox/<jobId>__*.erro.txt} → failed;</li>
 * <li>{@code inbox/<jobId>__*} → waiting or being geocoded;</li>
 * <li>nothing → unknown.</li>
 * </ul>
 */
final class Jobs {

	enum State { DONE, FAILED, RUNNING, UNKNOWN }

	static final class Status {
		State state = State.UNKNOWN;
		Path result;   // .geocoded.csv / .geocoded.xlsx
		Path summary;  // .geocoded.resumo.json
		Path error;    // .erro.txt
		Path input;    // still in the inbox
	}

	private Jobs() {
	}

	static Status find(Path inbox, Path outbox, String jobId) throws IOException {
		if (!Upload.JOB_ID.matcher(jobId == null ? "" : jobId).matches()) {
			throw new IllegalArgumentException("identificador inválido");
		}
		String prefix = jobId + Upload.SEP;
		Status s = new Status();
		for (Path p : list(outbox, prefix)) {
			String n = p.getFileName().toString();
			if (n.endsWith(".geocoded.resumo.json")) {
				s.summary = p;
			} else if (n.endsWith(".geocoded.csv") || n.endsWith(".geocoded.xlsx")) {
				s.result = p;
			} else if (n.endsWith(".erro.txt")) {
				s.error = p;
			}
		}
		for (Path p : list(inbox, prefix)) {
			s.input = p;
		}
		if (s.summary != null && s.result != null) {
			s.state = State.DONE;
		} else if (s.error != null) {
			s.state = State.FAILED;
		} else if (s.input != null || s.result != null) {
			s.state = State.RUNNING;
		}
		return s;
	}

	private static Iterable<Path> list(Path dir, String prefix) throws IOException {
		java.util.List<Path> out = new java.util.ArrayList<>();
		if (!Files.isDirectory(dir)) {
			return out;
		}
		try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir, e -> e.getFileName().toString().startsWith(prefix)
				&& Files.isRegularFile(e))) {
			ds.forEach(out::add);
		}
		return out;
	}
}
