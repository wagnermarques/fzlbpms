package fzlbpms.geocodificacao;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

/**
 * GET /geocodificacao/jobs/{id}            status page (refreshes itself while running)
 * GET /geocodificacao/jobs/{id}/resultado  the geocoded file
 * GET /geocodificacao/jobs/{id}/resumo     the run summary (JSON)
 * GET /geocodificacao/jobs/{id}/mapa       the points on a map (MapPage)
 * GET /geocodificacao/jobs/{id}/pontos     the points as JSON, for the map (MapData)
 *
 * <p>Reached only through nginx's /geocodificacao/jobs/ location, behind the
 * Keycloak sign-in; the job id is a random UUID.
 */
public class JobsProcessor implements Processor {

	@Override
	public void process(Exchange ex) throws Exception {
		String path = ex.getIn().getHeader(Exchange.HTTP_PATH, "", String.class);
		String[] parts = path.replaceAll("^/+|/+$", "").split("/");
		String jobId = parts.length > 0 ? parts[0] : "";
		String what = parts.length > 1 ? parts[1] : "";
		if (parts.length > 2 || !Upload.JOB_ID.matcher(jobId).matches()) {
			UploadProcessor.reply(ex, 404, Html.page("Não encontrado", "<p>Endereço inválido.</p>", 0));
			return;
		}
		Jobs.Status s = Jobs.find(Env.inbox(), Env.outbox(), jobId);
		switch (what) {
		case "":
			UploadProcessor.reply(ex, s.state == Jobs.State.UNKNOWN ? 404 : 200, statusPage(jobId, s));
			return;
		case "resultado":
			download(ex, s.state == Jobs.State.DONE ? s.result : null);
			return;
		case "resumo":
			download(ex, s.state == Jobs.State.DONE ? s.summary : null);
			return;
		case "mapa":
			if (s.state != Jobs.State.DONE) {
				UploadProcessor.reply(ex, 404, Html.page("Ainda não disponível", "<p>O resultado ainda não existe.</p>", 0));
				return;
			}
			UploadProcessor.reply(ex, 200, MapPage.html(Upload.userName(s.result.getFileName().toString())));
			return;
		case "pontos":
			if (s.state != Jobs.State.DONE) {
				json(ex, 404, "{\"erro\":\"resultado ainda não existe\"}");
				return;
			}
			byte[] data = Files.readAllBytes(s.result);
			if (s.result.getFileName().toString().endsWith(".xlsx")) {
				data = ColumnsProcessor.xlsxToCsv(data);
			}
			json(ex, 200, MapData.json(data));
			return;
		default:
			UploadProcessor.reply(ex, 404, Html.page("Não encontrado", "<p>Endereço inválido.</p>", 0));
		}
	}

	private static void json(Exchange ex, int code, String body) {
		ex.getMessage().setHeader(Exchange.HTTP_RESPONSE_CODE, code);
		ex.getMessage().setHeader(Exchange.CONTENT_TYPE, "application/json; charset=utf-8");
		ex.getMessage().setHeader("Cache-Control", "no-store");
		ex.getMessage().setBody(body.getBytes(java.nio.charset.StandardCharsets.UTF_8));
	}

	private static void download(Exchange ex, Path file) throws Exception {
		if (file == null) {
			UploadProcessor.reply(ex, 404, Html.page("Ainda não disponível", "<p>O resultado ainda não existe.</p>", 0));
			return;
		}
		String name = Upload.userName(file.getFileName().toString());
		String type = name.endsWith(".xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
				: name.endsWith(".json") ? "application/json; charset=utf-8" : "text/csv; charset=utf-8";
		ex.getMessage().setHeader(Exchange.HTTP_RESPONSE_CODE, 200);
		ex.getMessage().setHeader(Exchange.CONTENT_TYPE, type);
		// name is ASCII-safe (Upload.safeBase), so no quoting issues
		ex.getMessage().setHeader("Content-Disposition", "attachment; filename=\"" + name + "\"");
		ex.getMessage().setHeader("Cache-Control", "no-store");
		ex.getMessage().setBody(Files.readAllBytes(file));
	}

	static String statusPage(String jobId, Jobs.Status s) throws Exception {
		String base = "/geocodificacao/jobs/" + jobId;
		switch (s.state) {
		case DONE:
			return Html.page("Geocodificação concluída",
					"<div class=\"box ok\"><p><b>" + Html.esc(Upload.userName(s.result.getFileName().toString()))
							+ "</b> está pronto.</p></div>"
							+ "<p><a class=\"btn\" href=\"" + base + "/mapa\">Ver no mapa</a>"
							+ "<a class=\"btn\" href=\"" + base + "/resultado\">Baixar resultado</a>"
							+ "<a class=\"btn\" href=\"" + base + "/resumo\">Resumo (JSON)</a></p>"
							+ "<p>O arquivo traz as colunas originais e, ao lado, <code>gis_status</code>,"
							+ " <code>gis_lat</code>/<code>gis_lon</code> (melhor resposta), a precisão e a resposta de"
							+ " cada fonte (CNEFE, BrasilAPI, Nominatim).</p>", 0);
		case FAILED:
			return Html.page("Falha na geocodificação",
					"<div class=\"box err\"><pre>" + Html.esc(Files.readString(s.error)) + "</pre></div>", 0);
		case RUNNING:
			Path p = s.input != null ? s.input : s.result;
			FileTime t = Files.getLastModifiedTime(p);
			long min = Duration.between(t.toInstant(), Instant.now()).toMinutes();
			return Html.page("Geocodificando…",
					"<div class=\"box\"><p><b>" + Html.esc(Upload.userName(p.getFileName().toString()))
							+ "</b> está na fila ou sendo geocodificado (enviado há " + min + " min).</p></div>"
							+ "<p>Esta página se atualiza sozinha a cada 15 segundos.</p>", 15);
		default:
			return Html.page("Não encontrado",
					"<p>Nenhum arquivo com este identificador. Os resultados podem ter sido removidos.</p>", 0);
		}
	}
}
