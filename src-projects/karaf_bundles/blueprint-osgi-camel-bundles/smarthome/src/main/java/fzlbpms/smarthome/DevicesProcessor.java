package fzlbpms.smarthome;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.camel.Exchange;

public class DevicesProcessor {

	private Db db;

	public void setDb(Db db) {
		this.db = db;
	}

	public void listDevices(Exchange exchange) throws SQLException {
		List<Map<String, Object>> devices = new ArrayList<>();
		String sql = "SELECT id, name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, last_state, last_state_at, notes, "
				+ "raw_discovery_json, created_at, updated_at "
				+ "FROM smarthome_devices ORDER BY room ASC, name ASC, id ASC";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql);
				ResultSet rs = ps.executeQuery()) {
			while (rs.next()) {
				devices.add(mapRow(rs));
			}
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("count", devices.size());
		body.put("devices", devices);
		Http.sendJson(exchange, 200, body);
	}

	public void getDevice(Exchange exchange) throws SQLException {
		int id = parseId(exchange);
		String sql = "SELECT id, name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, last_state, last_state_at, notes, "
				+ "raw_discovery_json, created_at, updated_at "
				+ "FROM smarthome_devices WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, id);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) {
					throw Http.notFound("Device not found: " + id);
				}
				Http.sendJson(exchange, 200, mapRow(rs));
			}
		}
	}

	public void createDevice(Exchange exchange) throws SQLException {
		Map<String, Object> payload = parsePayload(exchange);
		String name = str(payload.get("name"));
		if (name.isEmpty()) {
			throw Http.badRequest("Field 'name' is required.");
		}
		String protocol = str(payload.get("protocol"));
		if (protocol.isEmpty()) protocol = "tuya_wifi";

		String sql = "INSERT INTO smarthome_devices ("
				+ "name, room, brand, model, protocol, ip_address, mac_address, external_id, "
				+ "product_key, protocol_version, local_key, channels, notes, raw_discovery_json"
				+ ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) "
				+ "RETURNING id, name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, last_state, last_state_at, notes, "
				+ "raw_discovery_json, created_at, updated_at";

		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			bindDeviceParams(ps, payload, name, protocol);
			try (ResultSet rs = ps.executeQuery()) {
				rs.next();
				Http.sendJson(exchange, 201, mapRow(rs));
			}
		}
	}

	public void updateDevice(Exchange exchange) throws SQLException {
		int id = parseId(exchange);
		Map<String, Object> payload = parsePayload(exchange);
		String name = str(payload.get("name"));
		if (name.isEmpty()) {
			throw Http.badRequest("Field 'name' is required.");
		}
		String protocol = str(payload.get("protocol"));
		if (protocol.isEmpty()) protocol = "tuya_wifi";

		String sql = "UPDATE smarthome_devices SET "
				+ "name = ?, room = ?, brand = ?, model = ?, protocol = ?, ip_address = ?, "
				+ "mac_address = ?, external_id = ?, product_key = ?, protocol_version = ?, "
				+ "local_key = ?, channels = ?, notes = ?, raw_discovery_json = ?, updated_at = NOW() "
				+ "WHERE id = ? "
				+ "RETURNING id, name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, last_state, last_state_at, notes, "
				+ "raw_discovery_json, created_at, updated_at";

		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			bindDeviceParams(ps, payload, name, protocol);
			ps.setInt(15, id);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) {
					throw Http.notFound("Device not found: " + id);
				}
				Http.sendJson(exchange, 200, mapRow(rs));
			}
		}
	}

	public void deleteDevice(Exchange exchange) throws SQLException {
		int id = parseId(exchange);
		String sql = "DELETE FROM smarthome_devices WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, id);
			int deleted = ps.executeUpdate();
			if (deleted == 0) {
				throw Http.notFound("Device not found: " + id);
			}
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("deleted", true);
		body.put("id", id);
		Http.sendJson(exchange, 200, body);
	}

	/**
	 * Partial update endpoint (PATCH /devices/{id}) so UIs can quickly rename a
	 * device, change its room, update its localKey, etc. without resending all fields.
	 */
	public void patchDevice(Exchange exchange) throws SQLException {
		int id = parseId(exchange);
		Map<String, Object> payload = parsePayload(exchange);

		String selectSql = "SELECT name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, notes, raw_discovery_json "
				+ "FROM smarthome_devices WHERE id = ?";
		Map<String, Object> current = new LinkedHashMap<>();
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(selectSql)) {
			ps.setInt(1, id);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) {
					throw Http.notFound("Device not found: " + id);
				}
				current.put("name", nullSafe(rs.getString("name")));
				current.put("room", nullSafe(rs.getString("room")));
				current.put("brand", nullSafe(rs.getString("brand")));
				current.put("model", nullSafe(rs.getString("model")));
				current.put("protocol", nullSafe(rs.getString("protocol")));
				current.put("ipAddress", nullSafe(rs.getString("ip_address")));
				current.put("macAddress", nullSafe(rs.getString("mac_address")));
				current.put("externalId", nullSafe(rs.getString("external_id")));
				current.put("productKey", nullSafe(rs.getString("product_key")));
				current.put("protocolVersion", nullSafe(rs.getString("protocol_version")));
				current.put("localKey", nullSafe(rs.getString("local_key")));
				current.put("channels", rs.getInt("channels"));
				current.put("notes", nullSafe(rs.getString("notes")));
				current.put("rawDiscoveryJson", nullSafe(rs.getString("raw_discovery_json")));
			}
		}

		for (Map.Entry<String, Object> entry : payload.entrySet()) {
			if (current.containsKey(entry.getKey())) {
				current.put(entry.getKey(), entry.getValue());
			}
		}

		String name = str(current.get("name"));
		if (name.isEmpty()) {
			throw Http.badRequest("Field 'name' cannot be empty.");
		}
		String protocol = str(current.get("protocol"));
		if (protocol.isEmpty()) protocol = "tuya_wifi";

		String updateSql = "UPDATE smarthome_devices SET "
				+ "name = ?, room = ?, brand = ?, model = ?, protocol = ?, ip_address = ?, "
				+ "mac_address = ?, external_id = ?, product_key = ?, protocol_version = ?, "
				+ "local_key = ?, channels = ?, notes = ?, raw_discovery_json = ?, updated_at = NOW() "
				+ "WHERE id = ? "
				+ "RETURNING id, name, room, brand, model, protocol, ip_address, mac_address, "
				+ "external_id, product_key, protocol_version, local_key, channels, last_state, last_state_at, notes, "
				+ "raw_discovery_json, created_at, updated_at";

		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(updateSql)) {
			bindDeviceParams(ps, current, name, protocol);
			ps.setInt(15, id);
			try (ResultSet rs = ps.executeQuery()) {
				rs.next();
				Http.sendJson(exchange, 200, mapRow(rs));
			}
		}
	}

	/**
	 * Reconciles Tuya UDP broadcast discovery results against smarthome_devices.
	 * Matches first by permanent external_id (gwId), then falls back to ip_address
	 * when the existing row does not yet have an external_id recorded.
	 */
	public Map<String, Object> syncFromDiscovery(List<Map<String, Object>> discoveredDevices, boolean autoCreate)
			throws SQLException {
		List<Map<String, Object>> updated = new ArrayList<>();
		List<Map<String, Object>> unchanged = new ArrayList<>();
		List<Map<String, Object>> created = new ArrayList<>();
		List<Map<String, Object>> unregistered = new ArrayList<>();

		if (discoveredDevices == null || discoveredDevices.isEmpty()) {
			Map<String, Object> empty = new LinkedHashMap<>();
			empty.put("updatedCount", 0);
			empty.put("unchangedCount", 0);
			empty.put("createdCount", 0);
			empty.put("unregisteredCount", 0);
			empty.put("updated", updated);
			empty.put("unchanged", unchanged);
			empty.put("created", created);
			empty.put("unregistered", unregistered);
			return empty;
		}

		try (Connection conn = db.getConnection()) {
			List<Map<String, Object>> existing = new ArrayList<>();
			String selectSql = "SELECT id, name, ip_address, external_id, product_key, protocol_version, raw_discovery_json "
					+ "FROM smarthome_devices";
			try (PreparedStatement ps = conn.prepareStatement(selectSql);
					ResultSet rs = ps.executeQuery()) {
				while (rs.next()) {
					Map<String, Object> row = new LinkedHashMap<>();
					row.put("id", rs.getInt("id"));
					row.put("name", nullSafe(rs.getString("name")));
					row.put("ipAddress", nullSafe(rs.getString("ip_address")));
					row.put("externalId", nullSafe(rs.getString("external_id")));
					row.put("productKey", nullSafe(rs.getString("product_key")));
					row.put("protocolVersion", nullSafe(rs.getString("protocol_version")));
					row.put("rawDiscoveryJson", nullSafe(rs.getString("raw_discovery_json")));
					existing.add(row);
				}
			}

			String updateSql = "UPDATE smarthome_devices SET "
					+ "ip_address = ?, external_id = ?, product_key = ?, protocol_version = ?, "
					+ "raw_discovery_json = ?, updated_at = NOW() WHERE id = ?";
			String insertSql = "INSERT INTO smarthome_devices ("
					+ "name, brand, protocol, ip_address, external_id, product_key, protocol_version, raw_discovery_json"
					+ ") VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, name";

			for (Map<String, Object> disc : discoveredDevices) {
				String gwId = str(disc.get("gwId"));
				String ip = str(disc.get("ip"));
				String productKey = str(disc.get("productKey"));
				String version = str(disc.get("version"));
				String rawJson = str(disc.get("rawJson"));

				Map<String, Object> match = findExistingMatch(existing, gwId, ip);
				if (match != null) {
					int id = ((Number) match.get("id")).intValue();
					String prevIp = str(match.get("ipAddress"));
					String prevExt = str(match.get("externalId"));
					String prevPk = str(match.get("productKey"));
					String prevVer = str(match.get("protocolVersion"));

					String newIp = ip.isEmpty() ? prevIp : ip;
					String newExt = prevExt.isEmpty() ? gwId : prevExt;
					String newPk = productKey.isEmpty() ? prevPk : productKey;
					String newVer = version.isEmpty() ? prevVer : version;

					boolean changed = !newIp.equals(prevIp)
							|| !newExt.equals(prevExt)
							|| !newPk.equals(prevPk)
							|| !newVer.equals(prevVer);

					Map<String, Object> summary = new LinkedHashMap<>();
					summary.put("id", id);
					summary.put("name", match.get("name"));
					summary.put("externalId", newExt);
					summary.put("previousIp", prevIp);
					summary.put("ip", newIp);
					summary.put("protocolVersion", newVer);

					if (changed) {
						try (PreparedStatement ps = conn.prepareStatement(updateSql)) {
							ps.setString(1, newIp);
							ps.setString(2, newExt);
							ps.setString(3, newPk);
							ps.setString(4, newVer);
							ps.setString(5, rawJson.isEmpty() ? str(match.get("rawDiscoveryJson")) : rawJson);
							ps.setInt(6, id);
							ps.executeUpdate();
						}
						match.put("ipAddress", newIp);
						match.put("externalId", newExt);
						match.put("productKey", newPk);
						match.put("protocolVersion", newVer);
						updated.add(summary);
					} else {
						unchanged.add(summary);
					}
				} else if (autoCreate) {
					String defaultName = "Tuya Switch " + (!ip.isEmpty() ? ip : gwId);
					try (PreparedStatement ps = conn.prepareStatement(insertSql)) {
						ps.setString(1, defaultName);
						ps.setString(2, "Tuya / Aubess");
						ps.setString(3, "tuya_wifi");
						ps.setString(4, ip);
						ps.setString(5, gwId);
						ps.setString(6, productKey);
						ps.setString(7, version);
						ps.setString(8, rawJson);
						try (ResultSet rs = ps.executeQuery()) {
							rs.next();
							Map<String, Object> summary = new LinkedHashMap<>();
							summary.put("id", rs.getInt("id"));
							summary.put("name", rs.getString("name"));
							summary.put("externalId", gwId);
							summary.put("ip", ip);
							summary.put("protocolVersion", version);
							created.add(summary);
						}
					}
				} else {
					Map<String, Object> summary = new LinkedHashMap<>();
					summary.put("externalId", gwId);
					summary.put("ip", ip);
					summary.put("productKey", productKey);
					summary.put("protocolVersion", version);
					unregistered.add(summary);
				}
			}
		}

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("updatedCount", updated.size());
		result.put("unchangedCount", unchanged.size());
		result.put("createdCount", created.size());
		result.put("unregisteredCount", unregistered.size());
		result.put("updated", updated);
		result.put("unchanged", unchanged);
		result.put("created", created);
		result.put("unregistered", unregistered);
		return result;
	}

	private static Map<String, Object> findExistingMatch(List<Map<String, Object>> existing, String gwId, String ip) {
		if (!gwId.isEmpty()) {
			for (Map<String, Object> row : existing) {
				if (gwId.equalsIgnoreCase(str(row.get("externalId")))) {
					return row;
				}
			}
		}
		if (!ip.isEmpty()) {
			for (Map<String, Object> row : existing) {
				if (str(row.get("externalId")).isEmpty() && ip.equals(str(row.get("ipAddress")))) {
					return row;
				}
			}
		}
		return null;
	}

	private static void bindDeviceParams(PreparedStatement ps, Map<String, Object> payload, String name, String protocol)
			throws SQLException {
		ps.setString(1, name);
		ps.setString(2, str(payload.get("room")));
		ps.setString(3, str(payload.get("brand")));
		ps.setString(4, str(payload.get("model")));
		ps.setString(5, protocol);
		ps.setString(6, str(payload.get("ipAddress")));
		ps.setString(7, str(payload.get("macAddress")).toUpperCase());
		ps.setString(8, str(payload.get("externalId")));
		ps.setString(9, str(payload.get("productKey")));
		ps.setString(10, str(payload.get("protocolVersion")));
		ps.setString(11, str(payload.get("localKey")));
		ps.setInt(12, intVal(payload.get("channels"), 1));
		ps.setString(13, str(payload.get("notes")));
		ps.setString(14, str(payload.get("rawDiscoveryJson")));
	}

	private static Map<String, Object> mapRow(ResultSet rs) throws SQLException {
		Map<String, Object> row = new LinkedHashMap<>();
		row.put("id", rs.getInt("id"));
		row.put("name", nullSafe(rs.getString("name")));
		row.put("room", nullSafe(rs.getString("room")));
		row.put("brand", nullSafe(rs.getString("brand")));
		row.put("model", nullSafe(rs.getString("model")));
		row.put("protocol", nullSafe(rs.getString("protocol")));
		row.put("ipAddress", nullSafe(rs.getString("ip_address")));
		row.put("macAddress", nullSafe(rs.getString("mac_address")));
		row.put("externalId", nullSafe(rs.getString("external_id")));
		row.put("productKey", nullSafe(rs.getString("product_key")));
		row.put("protocolVersion", nullSafe(rs.getString("protocol_version")));
		String localKey = nullSafe(rs.getString("local_key"));
		row.put("localKey", localKey);
		row.put("hasLocalKey", !localKey.isEmpty());
		row.put("channels", rs.getInt("channels"));
		String lastState = nullSafe(rs.getString("last_state"));
		row.put("lastState", lastState.isEmpty() ? "unknown" : lastState);
		Timestamp lastStateAt = rs.getTimestamp("last_state_at");
		row.put("lastStateAt", lastStateAt != null ? lastStateAt.toInstant().toString() : null);
		row.put("notes", nullSafe(rs.getString("notes")));
		row.put("rawDiscoveryJson", nullSafe(rs.getString("raw_discovery_json")));
		Timestamp createdAt = rs.getTimestamp("created_at");
		Timestamp updatedAt = rs.getTimestamp("updated_at");
		row.put("createdAt", createdAt != null ? createdAt.toInstant().toString() : null);
		row.put("updatedAt", updatedAt != null ? updatedAt.toInstant().toString() : null);
		return row;
	}

	private static Map<String, Object> parsePayload(Exchange exchange) {
		String raw = exchange.getMessage().getBody(String.class);
		if (raw == null || raw.isBlank()) {
			throw Http.badRequest("JSON request body is required.");
		}
		Map<String, Object> map = Json.parseObject(raw);
		if (map.isEmpty()) {
			throw Http.badRequest("Invalid JSON body.");
		}
		return map;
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
