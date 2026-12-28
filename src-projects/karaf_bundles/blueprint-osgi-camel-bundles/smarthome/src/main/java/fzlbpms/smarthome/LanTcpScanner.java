package fzlbpms.smarthome;

import java.net.InetSocketAddress;
import java.net.Socket;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure-Java active LAN TCP scanner for smart-home ports (default: Tuya local port 6668).
 * Works reliably even when Karaf runs inside a Docker bridge network.
 */
public class LanTcpScanner {

	private static final Pattern SUBNET_24_PATTERN =
			Pattern.compile("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})(?:\\.\\d{1,3})?(?:/24)?$");

	public Map<String, Object> scan(String subnetInput, int port, int timeoutMs) {
		String prefix = parsePrivateSlash24Prefix(subnetInput);
		int safePort = (port >= 1 && port <= 65535) ? port : 6668;
		int safeTimeout = Math.max(100, Math.min(2000, timeoutMs));

		long startedAt = System.currentTimeMillis();
		List<Map<String, Object>> found = Collections.synchronizedList(new ArrayList<>());

		ExecutorService pool = Executors.newFixedThreadPool(64);
		List<Future<?>> tasks = new ArrayList<>(254);

		for (int host = 1; host <= 254; host++) {
			final String ip = prefix + "." + host;
			tasks.add(pool.submit(() -> {
				long t0 = System.currentTimeMillis();
				try (Socket socket = new Socket()) {
					socket.connect(new InetSocketAddress(ip, safePort), safeTimeout);
					long latency = System.currentTimeMillis() - t0;
					Map<String, Object> item = new LinkedHashMap<>();
					item.put("ip", ip);
					item.put("port", safePort);
					item.put("open", true);
					item.put("latencyMs", latency);
					item.put("likelyProtocol", safePort == 6668 ? "tuya_wifi" : "tcp_" + safePort);
					item.put("detectedAt", Instant.now().toString());
					found.add(item);
				} catch (Exception ignored) {
				}
			}));
		}

		for (Future<?> f : tasks) {
			try {
				f.get();
			} catch (Exception ignored) {
			}
		}
		pool.shutdownNow();

		found.sort((a, b) -> {
			int lastA = Integer.parseInt(String.valueOf(a.get("ip")).substring(String.valueOf(a.get("ip")).lastIndexOf('.') + 1));
			int lastB = Integer.parseInt(String.valueOf(b.get("ip")).substring(String.valueOf(b.get("ip")).lastIndexOf('.') + 1));
			return Integer.compare(lastA, lastB);
		});

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("scanType", "lan_tcp_port");
		result.put("subnet", prefix + ".0/24");
		result.put("port", safePort);
		result.put("timeoutMs", safeTimeout);
		result.put("elapsedMs", System.currentTimeMillis() - startedAt);
		result.put("scannedAt", Instant.now().toString());
		result.put("hostsScanned", 254);
		result.put("deviceCount", found.size());
		result.put("devices", found);
		return result;
	}

	static String parsePrivateSlash24Prefix(String input) {
		String trimmed = (input == null || input.isBlank()) ? "192.168.3.0/24" : input.trim();
		Matcher m = SUBNET_24_PATTERN.matcher(trimmed);
		if (!m.matches()) {
			throw Http.badRequest("Invalid subnet. Use a private /24 IPv4 subnet such as 192.168.3.0/24");
		}
		int a = Integer.parseInt(m.group(1));
		int b = Integer.parseInt(m.group(2));
		int c = Integer.parseInt(m.group(3));
		if (a > 255 || b > 255 || c > 255) {
			throw Http.badRequest("Invalid IPv4 octets in subnet: " + trimmed);
		}
		boolean isPrivate = (a == 10)
				|| (a == 192 && b == 168)
				|| (a == 172 && b >= 16 && b <= 31);
		if (!isPrivate) {
			throw Http.badRequest("Only private RFC1918 subnets (10.x.x.x, 172.16-31.x.x, 192.168.x.x) are permitted.");
		}
		return a + "." + b + "." + c;
	}
}
