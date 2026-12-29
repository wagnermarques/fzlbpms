package fzlbpms.smarthome;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.apache.camel.Exchange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class DeviceControlProcessor {

	private static final Logger LOG = LoggerFactory.getLogger(DeviceControlProcessor.class);

	private Db db;
	private TuyaTcpClient tuyaClient;

	public void setDb(Db db) {
		this.db = db;
	}

	public void setTuyaClient(TuyaTcpClient tuyaClient) {
		this.tuyaClient = tuyaClient;
	}

	public void setStateEndpoint(Exchange exchange) throws SQLException {
		int deviceId = parseId(exchange);
		String raw = exchange.getMessage().getBody(String.class);
		Map<String, Object> body = (raw == null || raw.isBlank()) ? Map.of() : Json.parseObject(raw);

		String requestedAction = str(body.get("state")).toUpperCase();
		if (requestedAction.isEmpty()) {
			requestedAction = str(body.get("action")).toUpperCase();
		}
		if (!"ON".equals(requestedAction) && !"OFF".equals(requestedAction) && !"TOGGLE".equals(requestedAction)) {
			throw Http.badRequest("Field 'state' must be 'ON', 'OFF', or 'TOGGLE'.");
		}
		int channel = intVal(body.get("channel"), 1);

		Map<String, Object> result = applyDeviceAction(deviceId, requestedAction, channel);
		int status = Boolean.TRUE.equals(result.get("ok")) ? 200 : ((Number) result.getOrDefault("httpStatus", 422)).intValue();
		result.remove("httpStatus");
		Http.sendJson(exchange, status, result);
	}

	public Map<String, Object> applyDeviceAction(int deviceId, String requestedAction, int channel) throws SQLException {
		Map<String, Object> dev = loadDevice(deviceId);
		if (dev == null) {
			throw Http.notFound("Device not found: " + deviceId);
		}

		String currentState = str(dev.get("lastState")).toUpperCase();
		boolean targetOn;
		if ("TOGGLE".equals(requestedAction)) {
			targetOn = !"ON".equals(currentState);
		} else {
			targetOn = "ON".equals(requestedAction);
		}
		String targetState = targetOn ? "ON" : "OFF";

		String protocol = str(dev.get("protocol")).toLowerCase();
		String ip = str(dev.get("ipAddress"));
		String externalId = str(dev.get("externalId"));
		String localKey = str(dev.get("localKey"));
		String version = str(dev.get("protocolVersion"));

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("deviceId", deviceId);
		result.put("name", dev.get("name"));
		result.put("requested", requestedAction);
		result.put("targetState", targetState);
		result.put("channel", channel);
		result.put("protocol", protocol);

		if (!"tuya_wifi".equals(protocol)) {
			result.put("ok", false);
			result.put("httpStatus", 501);
			result.put("error", "unsupported_protocol");
			result.put("message", "Direct control for protocol '" + protocol + "' is not configured yet.");
			return result;
		}

		if (localKey.isEmpty()) {
			result.put("ok", false);
			result.put("httpStatus", 409);
			result.put("error", "missing_local_key");
			result.put("message", "Local Key is not set for this device. Edit the device and configure its 16-char Tuya local_key.");
			return result;
		}

		if (externalId.isEmpty() || ip.isEmpty()) {
			result.put("ok", false);
			result.put("httpStatus", 409);
			result.put("error", "missing_device_identity");
			result.put("message", "Device IP and Virtual ID (gwId) are required. Run LAN/UDP discovery first.");
			return result;
		}

		try {
			tuyaClient.setPower(ip, externalId, localKey, version, channel, targetOn);
			updateLastState(deviceId, targetState);
			LOG.info("Switched device #{} ({}) {} on ch {}", deviceId, dev.get("name"), targetState, channel);
			result.put("ok", true);
			result.put("state", targetState);
			result.put("updatedAt", Instant.now().toString());
			return result;
		} catch (UnsupportedOperationException e) {
			result.put("ok", false);
			result.put("httpStatus", 501);
			result.put("error", "unsupported_tuya_version");
			result.put("message", e.getMessage());
			return result;
		} catch (Exception e) {
			LOG.warn("Failed switching device #{} ({}) at {}: {}", deviceId, dev.get("name"), ip, e.getMessage());
			result.put("ok", false);
			result.put("httpStatus", 502);
			result.put("error", "device_unreachable");
			result.put("message", e.getMessage());
			return result;
		}
	}

	private Map<String, Object> loadDevice(int id) throws SQLException {
		String sql = "SELECT id, name, protocol, ip_address, external_id, protocol_version, local_key, last_state "
				+ "FROM smarthome_devices WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, id);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) return null;
				Map<String, Object> row = new LinkedHashMap<>();
				row.put("id", rs.getInt("id"));
				row.put("name", nullSafe(rs.getString("name")));
				row.put("protocol", nullSafe(rs.getString("protocol")));
				row.put("ipAddress", nullSafe(rs.getString("ip_address")));
				row.put("externalId", nullSafe(rs.getString("external_id")));
				row.put("protocolVersion", nullSafe(rs.getString("protocol_version")));
				row.put("localKey", nullSafe(rs.getString("local_key")));
				row.put("lastState", nullSafe(rs.getString("last_state")));
				return row;
			}
		}
	}

	private void updateLastState(int deviceId, String state) throws SQLException {
		String sql = "UPDATE smarthome_devices SET last_state = ?, last_state_at = NOW(), updated_at = NOW() WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setString(1, state);
			ps.setInt(2, deviceId);
			ps.executeUpdate();
		}
	}

	private static int parseId(Exchange exchange) {
		String raw = exchange.getMessage().getHeader("id", String.class);
		try {
			return Integer.parseInt(raw);
		} catch (Exception e) {
			throw Http.badRequest("Invalid device id: " + raw);
		}
	}

	private static String str(Object v) {
		return v == null ? "" : String.valueOf(v).trim();
	}

	private static String nullSafe(String v) {
		return v == null ? "" : v;
	}

	private static int intVal(Object v, int fallback) {
		if (v instanceof Number) return Math.max(1, ((Number) v).intValue());
		if (v != null && !String.valueOf(v).isBlank()) {
			try {
				return Math.max(1, Integer.parseInt(String.valueOf(v).trim()));
			} catch (NumberFormatException ignored) {
			}
		}
		return fallback;
	}
}
