package fzlbpms.smarthome;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.apache.camel.Exchange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Manages persisted Cron schedules for smart home devices and executes
 * matching enabled schedules every minute inside Apache Karaf.
 */
public class ScheduleService {

	private static final Logger LOG = LoggerFactory.getLogger(ScheduleService.class);

	private Db db;
	private DeviceControlProcessor controlProcessor;
	private ScheduledExecutorService executor;

	public void setDb(Db db) {
		this.db = db;
	}

	public void setControlProcessor(DeviceControlProcessor controlProcessor) {
		this.controlProcessor = controlProcessor;
	}

	public void start() {
		if (executor != null) return;
		executor = Executors.newSingleThreadScheduledExecutor(r -> {
			Thread t = new Thread(r, "smarthome-cron-scheduler");
			t.setDaemon(true);
			return t;
		});
		long secondsIntoMinute = ZonedDateTime.now().getSecond();
		long initialDelay = Math.max(1, 60 - secondsIntoMinute);
		executor.scheduleAtFixedRate(this::runTick, initialDelay, 60, TimeUnit.SECONDS);
		LOG.info("Smart Home Cron scheduler started (first tick in {}s)", initialDelay);
	}

	public void stop() {
		if (executor != null) {
			executor.shutdownNow();
			executor = null;
			LOG.info("Smart Home Cron scheduler stopped");
		}
	}

	private void runTick() {
		ZonedDateTime now = ZonedDateTime.now();
		String sql = "SELECT id, device_id, label, action, cron_expr, channel "
				+ "FROM smarthome_schedules WHERE enabled = TRUE ORDER BY id ASC";
		List<Map<String, Object>> toRun = new ArrayList<>();
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql);
				ResultSet rs = ps.executeQuery()) {
			while (rs.next()) {
				String expr = rs.getString("cron_expr");
				try {
					if (CronExpression.parse(expr).matches(now)) {
						Map<String, Object> row = new LinkedHashMap<>();
						row.put("id", rs.getInt("id"));
						row.put("deviceId", rs.getInt("device_id"));
						row.put("label", nullSafe(rs.getString("label")));
						row.put("action", nullSafe(rs.getString("action")));
						row.put("channel", rs.getInt("channel"));
						toRun.add(row);
					}
				} catch (Exception e) {
					LOG.warn("Invalid cron '{}' on schedule #{}: {}", expr, rs.getInt("id"), e.getMessage());
				}
			}
		} catch (Exception e) {
			LOG.debug("Cron tick skipped (database not ready): {}", e.getMessage());
			return;
		}

		for (Map<String, Object> s : toRun) {
			int scheduleId = ((Number) s.get("id")).intValue();
			int deviceId = ((Number) s.get("deviceId")).intValue();
			String action = String.valueOf(s.get("action"));
			int channel = ((Number) s.get("channel")).intValue();
			String resultText;
			try {
				Map<String, Object> res = controlProcessor.applyDeviceAction(deviceId, action, channel);
				resultText = Boolean.TRUE.equals(res.get("ok"))
					? "OK (" + res.get("state") + ")"
					: "ERR: " + res.getOrDefault("error", "failed") + " - " + res.getOrDefault("message", "");
			} catch (Exception e) {
				resultText = "ERR: " + e.getMessage();
			}
			if (resultText.length() > 250) {
				resultText = resultText.substring(0, 250);
			}
			recordRunResult(scheduleId, resultText);
		}
	}

	private void recordRunResult(int scheduleId, String resultText) {
		String sql = "UPDATE smarthome_schedules SET last_run_at = NOW(), last_result = ?, updated_at = NOW() WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setString(1, resultText);
			ps.setInt(2, scheduleId);
			ps.executeUpdate();
		} catch (Exception e) {
			LOG.warn("Failed recording result for schedule #{}: {}", scheduleId, e.getMessage());
		}
	}

	public void listAllSchedules(Exchange exchange) throws SQLException {
		String sql = "SELECT s.id, s.device_id, d.name AS device_name, s.label, s.action, s.cron_expr, "
				+ "s.channel, s.enabled, s.last_run_at, s.last_result, s.created_at, s.updated_at "
				+ "FROM smarthome_schedules s JOIN smarthome_devices d ON d.id = s.device_id "
				+ "ORDER BY s.device_id ASC, s.id ASC";
		List<Map<String, Object>> items = new ArrayList<>();
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql);
				ResultSet rs = ps.executeQuery()) {
			while (rs.next()) {
				Map<String, Object> row = mapRow(rs);
				row.put("deviceName", nullSafe(rs.getString("device_name")));
				items.add(row);
			}
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("count", items.size());
		body.put("schedules", items);
		Http.sendJson(exchange, 200, body);
	}

	public void listDeviceSchedules(Exchange exchange) throws SQLException {
		int deviceId = parseIdHeader(exchange, "id");
		String sql = "SELECT id, device_id, label, action, cron_expr, channel, enabled, "
				+ "last_run_at, last_result, created_at, updated_at "
				+ "FROM smarthome_schedules WHERE device_id = ? ORDER BY id ASC";
		List<Map<String, Object>> items = new ArrayList<>();
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, deviceId);
			try (ResultSet rs = ps.executeQuery()) {
				while (rs.next()) {
					items.add(mapRow(rs));
				}
			}
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("deviceId", deviceId);
		body.put("count", items.size());
		body.put("schedules", items);
		Http.sendJson(exchange, 200, body);
	}

	public void createSchedule(Exchange exchange) throws SQLException {
		int deviceId = parseIdHeader(exchange, "id");
		Map<String, Object> payload = parsePayload(exchange);

		String action = normalizeAction(payload.get("action"));
		String cronExpr = validateCron(payload.get("cronExpr"));
		String label = str(payload.get("label"));
		int channel = intVal(payload.get("channel"), 1);
		boolean enabled = boolVal(payload.get("enabled"), true);

		String sql = "INSERT INTO smarthome_schedules (device_id, label, action, cron_expr, channel, enabled) "
				+ "VALUES (?, ?, ?, ?, ?, ?) "
				+ "RETURNING id, device_id, label, action, cron_expr, channel, enabled, "
				+ "last_run_at, last_result, created_at, updated_at";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, deviceId);
			ps.setString(2, label);
			ps.setString(3, action);
			ps.setString(4, cronExpr);
			ps.setInt(5, channel);
			ps.setBoolean(6, enabled);
			try (ResultSet rs = ps.executeQuery()) {
				rs.next();
				Http.sendJson(exchange, 201, mapRow(rs));
			}
		}
	}

	public void updateSchedule(Exchange exchange) throws SQLException {
		int scheduleId = parseIdHeader(exchange, "scheduleId");
		Map<String, Object> payload = parsePayload(exchange);

		String selectSql = "SELECT label, action, cron_expr, channel, enabled FROM smarthome_schedules WHERE id = ?";
		String curLabel;
		String curAction;
		String curCron;
		int curChannel;
		boolean curEnabled;
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(selectSql)) {
			ps.setInt(1, scheduleId);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) {
					throw Http.notFound("Schedule not found: " + scheduleId);
				}
				curLabel = nullSafe(rs.getString("label"));
				curAction = nullSafe(rs.getString("action"));
				curCron = nullSafe(rs.getString("cron_expr"));
				curChannel = rs.getInt("channel");
				curEnabled = rs.getBoolean("enabled");
			}
		}

		String label = payload.containsKey("label") ? str(payload.get("label")) : curLabel;
		String action = payload.containsKey("action") ? normalizeAction(payload.get("action")) : curAction;
		String cronExpr = payload.containsKey("cronExpr") ? validateCron(payload.get("cronExpr")) : curCron;
		int channel = payload.containsKey("channel") ? intVal(payload.get("channel"), 1) : curChannel;
		boolean enabled = payload.containsKey("enabled") ? boolVal(payload.get("enabled"), curEnabled) : curEnabled;

		String updateSql = "UPDATE smarthome_schedules SET "
				+ "label = ?, action = ?, cron_expr = ?, channel = ?, enabled = ?, updated_at = NOW() "
				+ "WHERE id = ? "
				+ "RETURNING id, device_id, label, action, cron_expr, channel, enabled, "
				+ "last_run_at, last_result, created_at, updated_at";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(updateSql)) {
			ps.setString(1, label);
			ps.setString(2, action);
			ps.setString(3, cronExpr);
			ps.setInt(4, channel);
			ps.setBoolean(5, enabled);
			ps.setInt(6, scheduleId);
			try (ResultSet rs = ps.executeQuery()) {
				rs.next();
				Http.sendJson(exchange, 200, mapRow(rs));
			}
		}
	}

	public void deleteSchedule(Exchange exchange) throws SQLException {
		int scheduleId = parseIdHeader(exchange, "scheduleId");
		String sql = "DELETE FROM smarthome_schedules WHERE id = ?";
		try (Connection conn = db.getConnection();
				PreparedStatement ps = conn.prepareStatement(sql)) {
			ps.setInt(1, scheduleId);
			int deleted = ps.executeUpdate();
			if (deleted == 0) {
				throw Http.notFound("Schedule not found: " + scheduleId);
			}
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("deleted", true);
		body.put("id", scheduleId);
		Http.sendJson(exchange, 200, body);
	}

	private static Map<String, Object> mapRow(ResultSet rs) throws SQLException {
		Map<String, Object> row = new LinkedHashMap<>();
		row.put("id", rs.getInt("id"));
		row.put("deviceId", rs.getInt("device_id"));
		row.put("label", nullSafe(rs.getString("label")));
		row.put("action", nullSafe(rs.getString("action")));
		row.put("cronExpr", nullSafe(rs.getString("cron_expr")));
		row.put("channel", rs.getInt("channel"));
		row.put("enabled", rs.getBoolean("enabled"));
		Timestamp lastRunAt = rs.getTimestamp("last_run_at");
		row.put("lastRunAt", lastRunAt != null ? lastRunAt.toInstant().toString() : null);
		row.put("lastResult", nullSafe(rs.getString("last_result")));
		Timestamp createdAt = rs.getTimestamp("created_at");
		Timestamp updatedAt = rs.getTimestamp("updated_at");
		row.put("createdAt", createdAt != null ? createdAt.toInstant().toString() : null);
		row.put("updatedAt", updatedAt != null ? updatedAt.toInstant().toString() : null);
		return row;
	}

	private static String normalizeAction(Object v) {
		String action = str(v).toUpperCase();
		if (!"ON".equals(action) && !"OFF".equals(action) && !"TOGGLE".equals(action)) {
			throw Http.badRequest("Field 'action' must be 'ON', 'OFF', or 'TOGGLE'.");
		}
		return action;
	}

	private static String validateCron(Object v) {
		String raw = str(v);
		try {
			return CronExpression.parse(raw).getRaw();
		} catch (IllegalArgumentException e) {
			throw Http.badRequest("Invalid cron expression: " + e.getMessage());
		}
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

	private static int parseIdHeader(Exchange exchange, String name) {
		String raw = exchange.getMessage().getHeader(name, String.class);
		try {
			return Integer.parseInt(raw);
		} catch (Exception e) {
			throw Http.badRequest("Invalid " + name + ": " + raw);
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

	private static boolean boolVal(Object v, boolean fallback) {
		if (v instanceof Boolean) return (Boolean) v;
		if (v != null && !String.valueOf(v).isBlank()) {
			String s = String.valueOf(v).trim().toLowerCase();
			if ("true".equals(s) || "1".equals(s)) return true;
			if ("false".equals(s) || "0".equals(s)) return false;
		}
		return fallback;
	}
}
