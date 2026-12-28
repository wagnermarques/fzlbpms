package fzlbpms.smarthome;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.apache.camel.Exchange;

public class AdminUiProcessor {

	private volatile String cachedHtml;

	public void serveAdminHtml(Exchange exchange) {
		Http.sendHtml(exchange, 200, loadAdminHtml());
	}

	private String loadAdminHtml() {
		if (cachedHtml != null) {
			return cachedHtml;
		}
		try (InputStream in = AdminUiProcessor.class.getResourceAsStream("/web/admin.html")) {
			if (in == null) {
				throw Http.serverError("Embedded admin.html resource not found in bundle.");
			}
			cachedHtml = new String(in.readAllBytes(), StandardCharsets.UTF_8);
			return cachedHtml;
		} catch (java.io.IOException e) {
			throw Http.serverError("Failed to read admin.html: " + e.getMessage());
		}
	}
}
