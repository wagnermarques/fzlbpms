package fzlbpms.smarthomepwa;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import org.apache.camel.Exchange;
import org.apache.camel.Message;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Serves static PWA assets (built with fzl-fund-ui appshell-lit + Vite)
 * embedded under classpath /web/ inside the smarthome-pwa OSGi bundle.
 */
public class StaticWebProcessor {

	private static final Logger LOG = LoggerFactory.getLogger(StaticWebProcessor.class);
	private static final String BASE_PATH = "/fzlbpms/smarthome-pwa";
	private static final String RESOURCE_ROOT = "/web/";

	private static final Map<String, String> MIME_TYPES = Map.ofEntries(
		Map.entry(".html", "text/html; charset=UTF-8"),
		Map.entry(".js", "application/javascript; charset=UTF-8"),
		Map.entry(".mjs", "application/javascript; charset=UTF-8"),
		Map.entry(".css", "text/css; charset=UTF-8"),
		Map.entry(".json", "application/json; charset=UTF-8"),
		Map.entry(".webmanifest", "application/manifest+json; charset=UTF-8"),
		Map.entry(".svg", "image/svg+xml"),
		Map.entry(".png", "image/png"),
		Map.entry(".jpg", "image/jpeg"),
		Map.entry(".jpeg", "image/jpeg"),
		Map.entry(".webp", "image/webp"),
		Map.entry(".ico", "image/x-icon"),
		Map.entry(".woff", "font/woff"),
		Map.entry(".woff2", "font/woff2"),
		Map.entry(".ttf", "font/ttf"),
		Map.entry(".txt", "text/plain; charset=UTF-8"),
		Map.entry(".map", "application/json; charset=UTF-8")
	);

	public void serve(Exchange exchange) {
		Message msg = exchange.getMessage();
		String rawPath = msg.getHeader(Exchange.HTTP_PATH, String.class);
		String relative = normalizeRelativePath(rawPath);

		if (relative == null) {
			sendNotFound(msg, "Invalid path");
			return;
		}

		if (relative.isEmpty()) {
			relative = "index.html";
		}

		// Try exact resource first
		byte[] bytes = readResource(RESOURCE_ROOT + relative);
		String servedPath = relative;

		// SPA fallback: extension-less paths serve index.html
		if (bytes == null && !hasExtension(relative)) {
			servedPath = "index.html";
			bytes = readResource(RESOURCE_ROOT + servedPath);
		}

		if (bytes == null) {
			sendNotFound(msg, "Resource not found: " + relative);
			return;
		}

		String contentType = resolveMimeType(servedPath);
		msg.removeHeaders("*");
		msg.setHeader(Exchange.HTTP_RESPONSE_CODE, 200);
		msg.setHeader(Exchange.CONTENT_TYPE, contentType);
		if (servedPath.equals("index.html") || servedPath.equals("sw.js") || servedPath.endsWith(".webmanifest")) {
			msg.setHeader("Cache-Control", "no-cache");
		} else if (servedPath.startsWith("assets/")) {
			msg.setHeader("Cache-Control", "public, max-age=31536000, immutable");
		} else {
			msg.setHeader("Cache-Control", "public, max-age=3600");
		}
		msg.setBody(bytes);
	}

	static String normalizeRelativePath(String rawPath) {
		String path = rawPath == null ? "" : rawPath.trim();
		if (path.startsWith(BASE_PATH)) {
			path = path.substring(BASE_PATH.length());
		}
		while (path.startsWith("/")) {
			path = path.substring(1);
		}
		int q = path.indexOf('?');
		if (q >= 0) {
			path = path.substring(0, q);
		}
		if (path.contains("..") || path.contains("\\") || path.contains("\0")) {
			return null;
		}
		return path;
	}

	private static boolean hasExtension(String path) {
		int slash = path.lastIndexOf('/');
		int dot = path.lastIndexOf('.');
		return dot > slash && dot < path.length() - 1;
	}

	private static String resolveMimeType(String path) {
		String lower = path.toLowerCase();
		int dot = lower.lastIndexOf('.');
		if (dot >= 0) {
			String ext = lower.substring(dot);
			String mime = MIME_TYPES.get(ext);
			if (mime != null) return mime;
		}
		return "application/octet-stream";
	}

	private static byte[] readResource(String resourcePath) {
		try (InputStream in = StaticWebProcessor.class.getResourceAsStream(resourcePath)) {
			if (in == null) return null;
			return in.readAllBytes();
		} catch (IOException e) {
			LOG.warn("Failed reading embedded resource {}: {}", resourcePath, e.getMessage());
			return null;
		}
	}

	private static void sendNotFound(Message msg, String text) {
		msg.removeHeaders("*");
		msg.setHeader(Exchange.HTTP_RESPONSE_CODE, 404);
		msg.setHeader(Exchange.CONTENT_TYPE, "text/plain; charset=UTF-8");
		msg.setBody(text);
	}
}
