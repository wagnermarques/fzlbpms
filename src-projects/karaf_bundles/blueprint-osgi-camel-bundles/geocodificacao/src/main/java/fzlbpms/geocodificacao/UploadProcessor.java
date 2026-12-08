package fzlbpms.geocodificacao;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * POST /geocodificacao/upload?documento={fr:document-id()} from Orbeon's
 * {@code send()} (Task 11): checks the bridge secret, reads the saved
 * attachment from Orbeon's database, drops it into the inbox as
 * {@code <jobId>__<name>.csv|xlsx}, removes the Orbeon copy and answers with a
 * page that links to the job's status. The geocoding itself is the inbox route.
 */
public class UploadProcessor implements Processor {

	private static final Logger LOG = LoggerFactory.getLogger(UploadProcessor.class);

	private OrbeonAttachments attachments;

	public void setAttachments(OrbeonAttachments attachments) {
		this.attachments = attachments;
	}

	@Override
	public void process(Exchange ex) throws Exception {
		String secret = Env.get("FZL_ORBEON_BRIDGE_SECRET", "");
		if (!Upload.secretMatches(secret, ex.getIn().getHeader("X-Orbeon-Shared-Secret", String.class))) {
			LOG.warn("geocodificacao: upload recusado, segredo ausente ou errado");
			reply(ex, 403, Html.page("Acesso negado", "<p>Chamada não autorizada.</p>", 0));
			return;
		}
		String documentId = ex.getIn().getHeader("documento", String.class);
		String name;
		Upload.Submission sub;
		byte[] content;
		try {
			if (!Upload.validDocumentId(documentId)) {
				throw new IllegalArgumentException("documento do Orbeon não informado");
			}
			sub = Upload.parse(ex.getIn().getBody(byte[].class));
			String attachment = Upload.attachmentName(sub.attachmentUrl);
			String jobId = UUID.randomUUID().toString();
			name = Upload.inboxName(jobId, sub.fileName, sub.mode); // also checks .csv/.xlsx
			content = attachments.read(documentId, attachment);
			if (content == null) {
				throw new IllegalArgumentException("o anexo não foi encontrado no Orbeon");
			}
			if (content.length == 0) {
				throw new IllegalArgumentException("o arquivo está vazio");
			}
			if (content.length > Upload.MAX_BYTES) {
				throw new IllegalArgumentException("o arquivo passa de 20 MB");
			}
		} catch (IllegalArgumentException e) {
			reply(ex, 400, Html.page("Arquivo não aceito", "<div class=\"box err\"><p>" + Html.esc(capitalize(e.getMessage()))
					+ ".</p></div><p>Volte ao formulário e envie de novo.</p>", 0));
			return;
		}

		Path inbox = Env.inbox();
		Files.createDirectories(inbox);
		if (sub.choice != null) {
			// before the spreadsheet: the inbox route reads it as soon as the file appears
			Path side = ColumnChoice.sideFile(inbox.resolve(name));
			Path sidePart = inbox.resolve("." + name + ".colunas.part");
			Files.write(sidePart, sub.choice.format().getBytes(java.nio.charset.StandardCharsets.UTF_8));
			Files.move(sidePart, side, StandardCopyOption.ATOMIC_MOVE);
		}
		Path part = inbox.resolve("." + name + ".part"); // hidden and not .csv/.xlsx: the inbox route ignores it
		Files.write(part, content);
		Files.move(part, inbox.resolve(name), StandardCopyOption.ATOMIC_MOVE);
		String jobId = name.substring(0, name.indexOf(Upload.SEP));
		LOG.info("geocodificacao: upload {} ({} bytes, modo {}, colunas {}) -> inbox/{}", Upload.userName(name),
				content.length, sub.mode, sub.choice == null ? "automáticas" : sub.choice.mapping, name);

		try {
			attachments.purge(documentId);
		} catch (Exception e) {
			// the job is already queued; a leftover Orbeon copy is not worth failing the upload for
			LOG.warn("geocodificacao: não foi possível remover o documento {} do Orbeon: {}", documentId, e.toString());
		}

		String link = "/geocodificacao/jobs/" + jobId;
		reply(ex, 202, Html.page("Arquivo recebido",
				"<div class=\"box ok\"><p><b>" + Html.esc(Upload.userName(name)) + "</b> entrou na fila de geocodificação"
						+ " (modo <code>" + Html.esc(sub.mode) + "</code>).</p></div>"
						+ "<p>Acompanhe e baixe o resultado nesta página (guarde o link):</p>"
						+ "<p><a class=\"btn\" href=\"" + link + "\">Ver andamento</a></p>"
						+ "<p><small>" + Html.esc(link) + "</small></p>"
						+ "<p>No modo comparação cada linha consulta as três fontes; o Nominatim aceita uma consulta por"
						+ " segundo, então conte cerca de 1 a 2 segundos por linha.</p>", 0));
	}

	static String capitalize(String s) {
		return s == null || s.isEmpty() ? "" : Character.toUpperCase(s.charAt(0)) + s.substring(1);
	}

	static void reply(Exchange ex, int code, String html) {
		ex.getMessage().setHeader(Exchange.HTTP_RESPONSE_CODE, code);
		ex.getMessage().setHeader(Exchange.CONTENT_TYPE, "text/html; charset=utf-8");
		ex.getMessage().setBody(html.getBytes(java.nio.charset.StandardCharsets.UTF_8));
	}
}
