package fzlbpms.geocodificacao;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * POST /geocodificacao/colunas?documento={fr:document-id()} from the form's
 * "Ler colunas" button ({@code save then send(content="xml", replace="instance")}).
 * Reads the saved attachment from Orbeon's database the same way the upload
 * does, converts an .xlsx through fzl-gis, and answers with the XML of
 * {@link Columns}. The Orbeon document is kept: the user still has to press
 * "Geocodificar", which removes it.
 *
 * <p>Problems the user can fix (no file, wrong header row, unreadable file)
 * are answered with HTTP 200 and {@code <erro>}, so the form can show them;
 * a non-2xx answer would only give Orbeon's generic error dialog.
 */
public class ColumnsProcessor implements Processor {

	private static final Logger LOG = LoggerFactory.getLogger(ColumnsProcessor.class);

	private OrbeonAttachments attachments;

	public void setAttachments(OrbeonAttachments attachments) {
		this.attachments = attachments;
	}

	@Override
	public void process(Exchange ex) throws Exception {
		String secret = Env.get("FZL_ORBEON_BRIDGE_SECRET", "");
		if (!Upload.secretMatches(secret, ex.getIn().getHeader("X-Orbeon-Shared-Secret", String.class))) {
			LOG.warn("geocodificacao: leitura de colunas recusada, segredo ausente ou errado");
			reply(ex, 403, Columns.error("chamada não autorizada"));
			return;
		}
		String documentId = ex.getIn().getHeader("documento", String.class);
		String xml;
		try {
			if (!Upload.validDocumentId(documentId)) {
				throw new IllegalArgumentException("documento do Orbeon não informado");
			}
			Upload.Submission sub = Upload.parseForColumns(ex.getIn().getBody(byte[].class));
			String ext = Upload.extension(sub.fileName);
			byte[] content = attachments.read(documentId, Upload.attachmentName(sub.attachmentUrl));
			if (content == null || content.length == 0) {
				throw new IllegalArgumentException("o arquivo anexado está vazio ou não foi encontrado");
			}
			if (content.length > Upload.MAX_BYTES) {
				throw new IllegalArgumentException("o arquivo passa de 20 MB");
			}
			byte[] csv = "xlsx".equals(ext) ? xlsxToCsv(content) : content;
			xml = Columns.describe(sub.fileName, csv, sub.headerRow);
			LOG.info("geocodificacao: colunas lidas de {} ({} bytes)", sub.fileName, content.length);
		} catch (IllegalArgumentException e) {
			xml = Columns.error(e.getMessage());
		}
		reply(ex, 200, xml);
	}

	/** The same conversion the inbox route uses (fzl-gis /tabular/xlsx-to-csv; Karaf has no POI). */
	static byte[] xlsxToCsv(byte[] xlsx) throws IOException {
		String base = Env.get("FZL_GIS_BASE_URL", "http://fzl-gis:8000/gis/api");
		HttpURLConnection c = (HttpURLConnection) new URL(base + "/tabular/xlsx-to-csv").openConnection();
		c.setConnectTimeout(5000);
		c.setReadTimeout(120000);
		c.setRequestMethod("POST");
		c.setDoOutput(true);
		c.setRequestProperty("Content-Type", "application/octet-stream");
		try (OutputStream out = c.getOutputStream()) {
			out.write(xlsx);
		}
		int code = c.getResponseCode();
		InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
		byte[] body = in == null ? new byte[0] : readAll(in);
		if (code >= 400) {
			throw new IllegalArgumentException("não foi possível ler a planilha Excel (fzl-gis respondeu " + code + ")");
		}
		return body;
	}

	private static byte[] readAll(InputStream in) throws IOException {
		try (InputStream i = in) {
			ByteArrayOutputStream b = new ByteArrayOutputStream();
			byte[] buf = new byte[65536];
			int n;
			while ((n = i.read(buf)) > 0) {
				b.write(buf, 0, n);
			}
			return b.toByteArray();
		}
	}

	static void reply(Exchange ex, int code, String xml) {
		ex.getMessage().setHeader(Exchange.HTTP_RESPONSE_CODE, code);
		ex.getMessage().setHeader(Exchange.CONTENT_TYPE, "application/xml; charset=utf-8");
		ex.getMessage().setBody(("<?xml version=\"1.0\" encoding=\"UTF-8\"?>" + xml).getBytes(StandardCharsets.UTF_8));
	}
}
