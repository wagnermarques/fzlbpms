package fzlbpms.smarthome;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.apache.camel.Exchange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class DiscoveryProcessor {

	private static final Logger LOG = LoggerFactory.getLogger(DiscoveryProcessor.class);

	private TuyaUdpScanner udpScanner;
	private LanTcpScanner tcpScanner;
	private DevicesProcessor devicesProcessor;

	public void setUdpScanner(TuyaUdpScanner udpScanner) {
		this.udpScanner = udpScanner;
	}

	public void setTcpScanner(LanTcpScanner tcpScanner) {
		this.tcpScanner = tcpScanner;
	}

	public void setDevicesProcessor(DevicesProcessor devicesProcessor) {
		this.devicesProcessor = devicesProcessor;
	}

	public void scanUdp(Exchange exchange) {
		Map<String, Object> body = readJsonBody(exchange);
		int duration = intParam(body, exchange, "durationSeconds", 8);
		LOG.info("Starting Tuya UDP broadcast discovery scan ({}s)", duration);
		Map<String, Object> result = udpScanner.scan(duration);
		Http.sendJson(exchange, 200, result);
	}

	@SuppressWarnings("unchecked")
	public void scanAndSync(Exchange exchange) throws Exception {
		Map<String, Object> body = readJsonBody(exchange);
		int duration = intParam(body, exchange, "durationSeconds", 8);
		boolean autoCreate = boolParam(body, exchange, "autoCreate", true);
		LOG.info("Starting on-demand Tuya UDP scan & inventory sync ({}s, autoCreate={})", duration, autoCreate);
		Map<String, Object> result = udpScanner.scan(duration);
		List<Map<String, Object>> devices = (List<Map<String, Object>>) result.get("devices");
		Map<String, Object> sync = devicesProcessor.syncFromDiscovery(devices, autoCreate);
		result.put("sync", sync);
		Http.sendJson(exchange, 200, result);
	}

	public void scanTcp(Exchange exchange) {
		Map<String, Object> body = readJsonBody(exchange);
		String subnet = stringParam(body, exchange, "subnet", Env.get("SMARTHOME_DEFAULT_SUBNET", "192.168.3.0/24"));
		int port = intParam(body, exchange, "port", 6668);
		int timeoutMs = intParam(body, exchange, "timeoutMs", 350);
		LOG.info("Starting LAN TCP scan on {} port {} (timeout {}ms)", subnet, port, timeoutMs);
		Map<String, Object> result = tcpScanner.scan(subnet, port, timeoutMs);
		Http.sendJson(exchange, 200, result);
	}

	private static Map<String, Object> readJsonBody(Exchange exchange) {
		String raw = exchange.getMessage().getBody(String.class);
		if (raw == null || raw.isBlank()) {
			return Collections.emptyMap();
		}
		return Json.parseObject(raw);
	}

	private static int intParam(Map<String, Object> body, Exchange exchange, String key, int fallback) {
		Object v = body.get(key);
		if (v == null) {
			v = exchange.getMessage().getHeader(key);
		}
		if (v instanceof Number) return ((Number) v).intValue();
		if (v != null && !String.valueOf(v).isBlank()) {
			try {
				return Integer.parseInt(String.valueOf(v).trim());
			} catch (NumberFormatException ignored) {
			}
		}
		return fallback;
	}

	private static String stringParam(Map<String, Object> body, Exchange exchange, String key, String fallback) {
		Object v = body.get(key);
		if (v == null) {
			v = exchange.getMessage().getHeader(key);
		}
		if (v != null && !String.valueOf(v).isBlank()) {
			return String.valueOf(v).trim();
		}
		return fallback;
	}

	private static boolean boolParam(Map<String, Object> body, Exchange exchange, String key, boolean fallback) {
		Object v = body.get(key);
		if (v == null) {
			v = exchange.getMessage().getHeader(key);
		}
		if (v instanceof Boolean) return (Boolean) v;
		if (v != null && !String.valueOf(v).isBlank()) {
			String s = String.valueOf(v).trim().toLowerCase();
			if ("true".equals(s) || "1".equals(s) || "yes".equals(s)) return true;
			if ("false".equals(s) || "0".equals(s) || "no".equals(s)) return false;
		}
		return fallback;
	}
}
