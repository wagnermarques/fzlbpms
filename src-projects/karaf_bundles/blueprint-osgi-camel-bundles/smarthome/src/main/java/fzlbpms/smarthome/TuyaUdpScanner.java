package fzlbpms.smarthome;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Pure-Java Tuya Local LAN UDP Broadcast Discovery Scanner.
 *
 * Listens concurrently on:
 * - UDP 6666: Tuya protocol v3.1 (0x000055AA, unencrypted JSON)
 * - UDP 6667: Tuya protocol v3.3 / v3.4 (0x000055AA, AES-128-ECB with MD5("yGAdlopoPVldABfn"))
 * - UDP 7000: Tuya protocol v3.5 (0x00006699, AES-128-GCM with MD5("yGAdlopoPVldABfn"))
 *
 * Zero Python or external native dependencies required.
 */
public class TuyaUdpScanner {

	private static final Logger LOG = LoggerFactory.getLogger(TuyaUdpScanner.class);

	public static final int[] DEFAULT_PORTS = new int[] { 6666, 6667, 7000 };
	private static final String TUYA_UDP_KEY_SEED = "yGAdlopoPVldABfn";
	private static final int PREFIX_55AA = 0x000055AA;
	private static final int SUFFIX_AA55 = 0x0000AA55;
	private static final int PREFIX_6699 = 0x00006699;
	private static final int SUFFIX_9966 = 0x00009966;

	private static final byte[] UDP_KEY_BYTES = computeMd5(TUYA_UDP_KEY_SEED);

	public Map<String, Object> scan(int durationSeconds) {
		int clampedSeconds = Math.max(2, Math.min(30, durationSeconds));
		long startedAt = System.currentTimeMillis();
		long deadline = startedAt + (clampedSeconds * 1000L);

		Map<String, Map<String, Object>> discoveredByKey = new ConcurrentHashMap<>();
		List<Map<String, Object>> portDiagnostics = Collections.synchronizedList(new ArrayList<>());

		ExecutorService pool = Executors.newFixedThreadPool(DEFAULT_PORTS.length);
		List<Future<Map<String, Object>>> futures = new ArrayList<>();
		for (int port : DEFAULT_PORTS) {
			futures.add(pool.submit(new PortListener(port, deadline, discoveredByKey)));
		}

		for (Future<Map<String, Object>> f : futures) {
			try {
				portDiagnostics.add(f.get());
			} catch (Exception e) {
				Map<String, Object> err = new LinkedHashMap<>();
				err.put("bound", false);
				err.put("error", e.getMessage());
				portDiagnostics.add(err);
			}
		}
		pool.shutdownNow();

		int totalRawPackets = 0;
		int totalDecodedPackets = 0;
		for (Map<String, Object> diag : portDiagnostics) {
			totalRawPackets += ((Number) diag.getOrDefault("rawPackets", 0)).intValue();
			totalDecodedPackets += ((Number) diag.getOrDefault("decodedPackets", 0)).intValue();
		}

		List<Map<String, Object>> devices = new ArrayList<>(discoveredByKey.values());
		devices.sort((a, b) -> String.valueOf(a.getOrDefault("ip", "")).compareTo(String.valueOf(b.getOrDefault("ip", ""))));

		List<String> containerIps = listLocalIpv4Addresses();
		boolean looksBridged = containerIps.stream().anyMatch(ip -> ip.startsWith("172."));

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("scanType", "tuya_udp_broadcast");
		result.put("durationSeconds", clampedSeconds);
		result.put("elapsedMs", System.currentTimeMillis() - startedAt);
		result.put("scannedAt", Instant.now().toString());
		result.put("deviceCount", devices.size());
		result.put("devices", devices);
		result.put("ports", portDiagnostics);
		result.put("totalRawPackets", totalRawPackets);
		result.put("totalDecodedPackets", totalDecodedPackets);
		result.put("localInterfaces", containerIps);

		if (devices.isEmpty() && totalRawPackets == 0) {
			StringBuilder hint = new StringBuilder();
			hint.append("No UDP broadcast packets arrived on ports 6666/6667/7000 during the ")
				.append(clampedSeconds)
				.append("s window. ");
			if (looksBridged) {
				hint.append("Karaf appears to be running on a Docker bridge network (")
					.append(String.join(", ", containerIps))
					.append("). On Linux, LAN broadcast packets (255.255.255.255) often do not traverse Docker bridge NAT or may be blocked by firewalld. ");
			}
			hint.append("Ensure UDP ports 6666, 6667, and 7000 are open in firewalld and forwarded, or use the TCP 6668 LAN Scan tab which works through Docker bridge NAT.");
			result.put("hint", hint.toString());
		}

		return result;
	}

	private class PortListener implements Callable<Map<String, Object>> {
		private final int port;
		private final long deadline;
		private final Map<String, Map<String, Object>> discoveredByKey;

		PortListener(int port, long deadline, Map<String, Map<String, Object>> discoveredByKey) {
			this.port = port;
			this.deadline = deadline;
			this.discoveredByKey = discoveredByKey;
		}

		@Override
		public Map<String, Object> call() {
			Map<String, Object> diag = new LinkedHashMap<>();
			diag.put("port", port);
			AtomicInteger rawCount = new AtomicInteger();
			AtomicInteger decodedCount = new AtomicInteger();
			List<String> decodeErrors = new ArrayList<>();

			try (DatagramSocket socket = new DatagramSocket(null)) {
				socket.setReuseAddress(true);
				socket.setBroadcast(true);
				socket.bind(new InetSocketAddress("0.0.0.0", port));
				socket.setSoTimeout(350);
				diag.put("bound", true);

				byte[] buffer = new byte[4096];
				while (System.currentTimeMillis() < deadline) {
					DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
					try {
						socket.receive(packet);
					} catch (java.net.SocketTimeoutException timeout) {
						continue;
					}

					rawCount.incrementAndGet();
					String sourceIp = packet.getAddress() != null ? packet.getAddress().getHostAddress() : "";
					byte[] data = Arrays.copyOfRange(packet.getData(), packet.getOffset(), packet.getOffset() + packet.getLength());

					try {
						Map<String, Object> decoded = decodePacket(data, port, sourceIp);
						if (decoded != null) {
							decodedCount.incrementAndGet();
							mergeDiscovered(discoveredByKey, decoded);
						}
					} catch (Exception ex) {
						LOG.debug("Failed to decode UDP packet on port {} from {}: {}", port, sourceIp, ex.getMessage());
						if (decodeErrors.size() < 5) {
							decodeErrors.add(sourceIp + ": " + ex.getMessage());
						}
					}
				}
			} catch (Exception e) {
				LOG.warn("Could not bind UDP port {} for Tuya discovery: {}", port, e.getMessage());
				diag.put("bound", false);
				diag.put("error", e.getMessage());
			}

			diag.put("rawPackets", rawCount.get());
			diag.put("decodedPackets", decodedCount.get());
			if (!decodeErrors.isEmpty()) {
				diag.put("decodeErrors", decodeErrors);
			}
			return diag;
		}
	}

	private static void mergeDiscovered(Map<String, Map<String, Object>> store, Map<String, Object> decoded) {
		String gwId = stringVal(decoded.get("gwId"));
		String ip = stringVal(decoded.get("ip"));
		String key = !gwId.isEmpty() ? gwId : (!ip.isEmpty() ? ip : String.valueOf(decoded.get("sourceIp")));

		store.compute(key, (k, existing) -> {
			if (existing == null) {
				decoded.put("packetsSeen", 1);
				return decoded;
			}
			int seen = ((Number) existing.getOrDefault("packetsSeen", 1)).intValue() + 1;
			decoded.put("packetsSeen", seen);
			return decoded;
		});
	}

	/**
	 * Decodes a raw Tuya UDP broadcast frame (v3.1, v3.3, v3.4, or v3.5).
	 */
	public static Map<String, Object> decodePacket(byte[] packet, int listenPort, String sourceIp) throws Exception {
		if (packet == null || packet.length < 16) {
			throw new IllegalArgumentException("Packet too short (" + (packet == null ? 0 : packet.length) + " bytes)");
		}

		ByteBuffer bb = ByteBuffer.wrap(packet).order(ByteOrder.BIG_ENDIAN);
		int prefix = bb.getInt(0);

		String rawJson;
		String frameFormat;

		if (prefix == PREFIX_55AA) {
			int payloadLen = bb.getInt(12);
			int frameEnd = (payloadLen > 0 && 16 + payloadLen <= packet.length) ? (16 + payloadLen) : packet.length;
			int end = frameEnd;
			if (end >= 8 && bb.getInt(end - 4) == SUFFIX_AA55) {
				end -= 8; // strip 4-byte CRC32 + 4-byte 0x0000AA55 suffix
			}
			if (end <= 16) {
				throw new IllegalArgumentException("Invalid 55AA payload bounds");
			}

			// Normally bytes 16..20 are a 4-byte return code (0x00000000); try offset 20 first, fallback to 16.
			byte[] payload = (end > 20) ? Arrays.copyOfRange(packet, 20, end) : Arrays.copyOfRange(packet, 16, end);

			if (looksLikeJson(payload)) {
				rawJson = extractJsonObject(new String(payload, StandardCharsets.UTF_8));
				frameFormat = "55AA-plain";
			} else {
				try {
					byte[] decrypted = decryptAesEcb(payload, UDP_KEY_BYTES);
					rawJson = extractJsonObject(new String(decrypted, StandardCharsets.UTF_8));
					frameFormat = "55AA-AES-ECB";
				} catch (Exception firstTry) {
					byte[] altPayload = Arrays.copyOfRange(packet, 16, end);
					if (looksLikeJson(altPayload)) {
						rawJson = extractJsonObject(new String(altPayload, StandardCharsets.UTF_8));
						frameFormat = "55AA-plain-no-retcode";
					} else {
						byte[] decrypted = decryptAesEcb(altPayload, UDP_KEY_BYTES);
						rawJson = extractJsonObject(new String(decrypted, StandardCharsets.UTF_8));
						frameFormat = "55AA-AES-ECB-no-retcode";
					}
				}
			}
		} else if (prefix == PREFIX_6699) {
			if (packet.length < 18 + 12 + 16 + 4) {
				throw new IllegalArgumentException("6699 packet too short for GCM frame");
			}
			int payloadLen = bb.getInt(14);
			int cipherEnd = (payloadLen > 0 && 18 + payloadLen <= packet.length) ? (18 + payloadLen) : (packet.length - 4);
			if (cipherEnd <= 30) {
				throw new IllegalArgumentException("Invalid 6699 GCM payload bounds");
			}
			// Verify optional suffix 0x00009966 if present right after cipherEnd
			byte[] aad = Arrays.copyOfRange(packet, 4, 18);
			byte[] iv = Arrays.copyOfRange(packet, 18, 30);
			byte[] cipherAndTag = Arrays.copyOfRange(packet, 30, cipherEnd);

			byte[] decrypted = decryptAesGcm(cipherAndTag, UDP_KEY_BYTES, iv, aad);
			// Tuya 3.5 decrypted payload may start with a 4-byte return code (0x00000000) before '{'
			int jsonStart = 0;
			if (decrypted.length >= 4 && decrypted[0] == 0 && decrypted[1] == 0 && decrypted[2] == 0 && decrypted[3] == 0) {
				jsonStart = 4;
			}
			String text = new String(decrypted, jsonStart, decrypted.length - jsonStart, StandardCharsets.UTF_8);
			rawJson = extractJsonObject(text);
			frameFormat = "6699-AES-GCM";
		} else if (looksLikeJson(packet)) {
			rawJson = extractJsonObject(new String(packet, StandardCharsets.UTF_8));
			frameFormat = "raw-json";
		} else {
			throw new IllegalArgumentException(String.format("Unknown UDP frame prefix 0x%08X", prefix));
		}

		Map<String, Object> fields = Json.parseObject(rawJson);
		if (fields.isEmpty()) {
			throw new IllegalArgumentException("Decoded payload did not contain a valid JSON object");
		}

		String ip = stringVal(fields.get("ip"));
		if (ip.isEmpty()) ip = sourceIp != null ? sourceIp : "";

		String gwId = stringVal(fields.get("gwId"));
		if (gwId.isEmpty()) gwId = stringVal(fields.get("id"));

		Object ability = fields.containsKey("ability") ? fields.get("ability") : fields.get("ablilty");

		Map<String, Object> device = new LinkedHashMap<>();
		device.put("ip", ip);
		device.put("sourceIp", sourceIp != null ? sourceIp : "");
		device.put("udpPort", listenPort);
		device.put("frameFormat", frameFormat);
		device.put("gwId", gwId);
		device.put("productKey", stringVal(fields.get("productKey")));
		device.put("version", stringVal(fields.get("version")));
		device.put("encrypt", fields.get("encrypt"));
		device.put("active", fields.get("active"));
		device.put("ability", ability);
		device.put("token", fields.get("token"));
		device.put("wf_cfg", fields.get("wf_cfg"));
		device.put("lastSeenAt", Instant.now().toString());
		device.put("fields", fields);
		device.put("rawJson", rawJson);
		return device;
	}

	static byte[] encryptAesEcbForTest(byte[] plain) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/ECB/PKCS5Padding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(UDP_KEY_BYTES, "AES"));
		return cipher.doFinal(plain);
	}

	static byte[] encryptAesGcmForTest(byte[] plain, byte[] iv, byte[] aad) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(UDP_KEY_BYTES, "AES"), new GCMParameterSpec(128, iv));
		cipher.updateAAD(aad);
		return cipher.doFinal(plain);
	}

	private static byte[] decryptAesEcb(byte[] cipherText, byte[] key) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/ECB/PKCS5Padding");
		cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"));
		return cipher.doFinal(cipherText);
	}

	private static byte[] decryptAesGcm(byte[] cipherAndTag, byte[] key, byte[] iv, byte[] aad) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
		cipher.updateAAD(aad);
		return cipher.doFinal(cipherAndTag);
	}

	private static byte[] computeMd5(String input) {
		try {
			MessageDigest md = MessageDigest.getInstance("MD5");
			return md.digest(input.getBytes(StandardCharsets.UTF_8));
		} catch (Exception e) {
			throw new IllegalStateException("MD5 unavailable", e);
		}
	}

	private static boolean looksLikeJson(byte[] bytes) {
		for (byte b : bytes) {
			if (b == ' ' || b == '\t' || b == '\r' || b == '\n' || b == 0) continue;
			return b == '{';
		}
		return false;
	}

	private static String extractJsonObject(String text) {
		int start = text.indexOf('{');
		int end = text.lastIndexOf('}');
		if (start < 0 || end <= start) {
			throw new IllegalArgumentException("No JSON object found in decoded text");
		}
		return text.substring(start, end + 1);
	}

	private static String stringVal(Object v) {
		return v == null ? "" : String.valueOf(v).trim();
	}

	private static List<String> listLocalIpv4Addresses() {
		List<String> ips = new ArrayList<>();
		try {
			Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
			while (ifaces != null && ifaces.hasMoreElements()) {
				NetworkInterface nif = ifaces.nextElement();
				if (!nif.isUp() || nif.isLoopback()) continue;
				Enumeration<InetAddress> addrs = nif.getInetAddresses();
				while (addrs.hasMoreElements()) {
					InetAddress addr = addrs.nextElement();
					if (addr instanceof java.net.Inet4Address) {
						ips.add(addr.getHostAddress());
					}
				}
			}
		} catch (Exception ignored) {
		}
		return ips;
	}
}
