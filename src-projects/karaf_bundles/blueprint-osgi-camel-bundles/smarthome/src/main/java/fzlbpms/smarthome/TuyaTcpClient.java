package fzlbpms.smarthome;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Arrays;
import java.util.zip.CRC32;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Pure-Java Tuya Local LAN TCP (port 6668) control client.
 * Supports protocol v3.1 (plain JSON), v3.3 (AES-128-ECB + CRC32),
 * and v3.4 (session-key negotiation + AES-128-ECB + HMAC-SHA256).
 */
public class TuyaTcpClient {

	private static final int TUYA_PORT = 6668;
	private static final int PREFIX_55AA = 0x000055AA;
	private static final int SUFFIX_AA55 = 0x0000AA55;
	private static final int CMD_SESS_KEY_NEG_START = 0x03;
	private static final int CMD_SESS_KEY_NEG_RESP = 0x04;
	private static final int CMD_SESS_KEY_NEG_FINISH = 0x05;
	private static final int CMD_CONTROL = 0x07;
	private static final int CMD_CONTROL_NEW = 0x0D;
	private static final byte[] V33_HEADER = "3.3\0\0\0\0\0\0\0\0\0\0\0\0".getBytes(StandardCharsets.US_ASCII);
	private static final byte[] V34_HEADER = "3.4\0\0\0\0\0\0\0\0\0\0\0\0".getBytes(StandardCharsets.US_ASCII);
	private static final SecureRandom RNG = new SecureRandom();

	public void setPower(String ip, String deviceId, String localKey, String version, int channel, boolean on)
			throws Exception {
		if (ip == null || ip.isBlank()) {
			throw new IllegalArgumentException("Device IP address is missing.");
		}
		if (deviceId == null || deviceId.isBlank()) {
			throw new IllegalArgumentException("Device Virtual ID (gwId / externalId) is missing.");
		}
		if (localKey == null || localKey.isBlank()) {
			throw new IllegalStateException("Local Key is not configured for this device.");
		}

		String safeVersion = (version == null || version.isBlank()) ? "3.3" : version.trim();
		if (safeVersion.startsWith("3.5")) {
			throw new UnsupportedOperationException(
				"Tuya protocol v3.5 (6699/AES-GCM) is not yet implemented in pure Java.");
		}

		int dp = Math.max(1, channel);
		if (safeVersion.startsWith("3.4")) {
			setPowerV34(ip.trim(), localKey.trim(), dp, on);
			return;
		}

		String dpKey = String.valueOf(dp);
		long epoch = Instant.now().getEpochSecond();
		String jsonPayload = String.format(
			"{\"gwId\":\"%s\",\"devId\":\"%s\",\"uid\":\"%s\",\"t\":\"%d\",\"dps\":{\"%s\":%s}}",
			Json.escape(deviceId.trim()),
			Json.escape(deviceId.trim()),
			Json.escape(deviceId.trim()),
			epoch,
			dpKey,
			on ? "true" : "false"
		);

		byte[] bodyBytes;
		if ("3.1".equals(safeVersion)) {
			bodyBytes = jsonPayload.getBytes(StandardCharsets.UTF_8);
		} else {
			byte[] keyBytes = require16ByteKey(localKey.trim());
			byte[] encrypted = encryptAesEcb(jsonPayload.getBytes(StandardCharsets.UTF_8), keyBytes);
			bodyBytes = concat(V33_HEADER, encrypted);
		}

		byte[] frame = build55AaFrame(1, CMD_CONTROL, bodyBytes);

		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress(ip.trim(), TUYA_PORT), 3000);
			socket.setSoTimeout(3000);
			OutputStream out = socket.getOutputStream();
			out.write(frame);
			out.flush();

			byte[] resp = new byte[512];
			int read = socket.getInputStream().read(resp);
			if (read <= 0) {
				throw new IllegalStateException("No response received from " + ip + ":" + TUYA_PORT);
			}
		}
	}

	private void setPowerV34(String ip, String localKeyStr, int channel, boolean on) throws Exception {
		byte[] realKey = require16ByteKey(localKeyStr);
		byte[] localNonce = new byte[16];
		RNG.nextBytes(localNonce);

		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress(ip, TUYA_PORT), 3500);
			socket.setSoTimeout(3500);
			OutputStream out = socket.getOutputStream();
			DataInputStream in = new DataInputStream(socket.getInputStream());

			// Step 1: SESS_KEY_NEG_START (0x03) with AES-ECB(realKey, localNonce)
			byte[] startPayload = encryptAesEcb(localNonce, realKey);
			out.write(build55AaHmacFrame(1, CMD_SESS_KEY_NEG_START, startPayload, realKey));
			out.flush();

			// Step 2: Read SESS_KEY_NEG_RESP (0x04)
			byte[] respFrame = read55AaFrame(in);
			int respCmd = ByteBuffer.wrap(respFrame, 8, 4).order(ByteOrder.BIG_ENDIAN).getInt();
			if (respCmd != CMD_SESS_KEY_NEG_RESP) {
				throw new IllegalStateException("Unexpected Tuya v3.4 handshake response cmd=0x" + Integer.toHexString(respCmd));
			}
			// Payload starts at offset 20 (after 16-byte header + 4-byte retcode) and ends before 32-byte HMAC + 4-byte suffix
			int respEncEnd = respFrame.length - 36;
			if (respEncEnd <= 20) {
				throw new IllegalStateException("Tuya v3.4 handshake response payload too short (" + respFrame.length + " bytes)");
			}
			byte[] respEncrypted = Arrays.copyOfRange(respFrame, 20, respEncEnd);
			byte[] respPlain = decryptAesEcb(respEncrypted, realKey);
			if (respPlain.length < 48) {
				throw new IllegalStateException("Tuya v3.4 decrypted handshake payload too short (" + respPlain.length + " bytes)");
			}

			byte[] remoteNonce = Arrays.copyOfRange(respPlain, 0, 16);
			byte[] remoteHmac = Arrays.copyOfRange(respPlain, 16, 48);
			byte[] expectedHmac = hmacSha256(realKey, localNonce);
			if (!Arrays.equals(remoteHmac, expectedHmac)) {
				throw new IllegalStateException("Tuya v3.4 HMAC verification failed — check that localKey matches this device.");
			}

			// Step 3: Derive session key = AES-ECB-NoPadding(realKey, localNonce XOR remoteNonce)
			byte[] xorNonce = new byte[16];
			for (int i = 0; i < 16; i++) {
				xorNonce[i] = (byte) (localNonce[i] ^ remoteNonce[i]);
			}
			byte[] sessionKey = encryptAesEcbNoPadding(xorNonce, realKey);

			// Send SESS_KEY_NEG_FINISH (0x05) encrypted and signed with realKey (sessionKey starts at CONTROL_NEW)
			byte[] finishInner = hmacSha256(realKey, remoteNonce);
			byte[] finishPayload = encryptAesEcb(finishInner, realKey);
			out.write(build55AaHmacFrame(2, CMD_SESS_KEY_NEG_FINISH, finishPayload, realKey));
			out.flush();
			Thread.sleep(150);

			// Step 4: Send CONTROL_NEW (0x0D) encrypted and signed with sessionKey
			long epoch = Instant.now().getEpochSecond();
			String jsonPayload = String.format(
				"{\"protocol\":5,\"t\":%d,\"data\":{\"dps\":{\"%d\":%s}}}",
				epoch, channel, on ? "true" : "false"
			);
			byte[] inner = concat(V34_HEADER, jsonPayload.getBytes(StandardCharsets.UTF_8));
			byte[] encryptedControl = encryptAesEcb(inner, sessionKey);
			out.write(build55AaHmacFrame(3, CMD_CONTROL_NEW, encryptedControl, sessionKey));
			out.flush();

			// Read acknowledgment frame (0x0D or status push 0x08)
			read55AaFrame(in);
		}
	}

	private static byte[] read55AaFrame(DataInputStream in) throws IOException {
		byte[] header = new byte[16];
		in.readFully(header);
		ByteBuffer hb = ByteBuffer.wrap(header).order(ByteOrder.BIG_ENDIAN);
		int prefix = hb.getInt(0);
		if (prefix != PREFIX_55AA) {
			throw new IOException(String.format("Invalid Tuya frame prefix 0x%08X", prefix));
		}
		int restLen = hb.getInt(12);
		if (restLen < 8 || restLen > 8192) {
			throw new IOException("Invalid Tuya frame length: " + restLen);
		}
		byte[] rest = new byte[restLen];
		in.readFully(rest);
		return concat(header, rest);
	}

	static byte[] build55AaFrame(int seqNo, int command, byte[] payload) {
		int lengthField = payload.length + 8; // payload + 4-byte CRC32 + 4-byte suffix
		ByteBuffer buf = ByteBuffer.allocate(16 + lengthField).order(ByteOrder.BIG_ENDIAN);
		buf.putInt(PREFIX_55AA);
		buf.putInt(seqNo);
		buf.putInt(command);
		buf.putInt(lengthField);
		buf.put(payload);

		CRC32 crc = new CRC32();
		crc.update(buf.array(), 0, 16 + payload.length);
		buf.putInt((int) crc.getValue());
		buf.putInt(SUFFIX_AA55);
		return buf.array();
	}

	static byte[] build55AaHmacFrame(int seqNo, int command, byte[] payload, byte[] hmacKey) throws Exception {
		int lengthField = payload.length + 36; // payload + 32-byte HMAC-SHA256 + 4-byte suffix
		ByteBuffer buf = ByteBuffer.allocate(16 + lengthField).order(ByteOrder.BIG_ENDIAN);
		buf.putInt(PREFIX_55AA);
		buf.putInt(seqNo);
		buf.putInt(command);
		buf.putInt(lengthField);
		buf.put(payload);

		byte[] headerAndPayload = Arrays.copyOfRange(buf.array(), 0, 16 + payload.length);
		byte[] mac = hmacSha256(hmacKey, headerAndPayload);
		buf.put(mac);
		buf.putInt(SUFFIX_AA55);
		return buf.array();
	}

	private static byte[] require16ByteKey(String key) {
		byte[] keyBytes = key.getBytes(StandardCharsets.UTF_8);
		if (keyBytes.length != 16) {
			throw new IllegalArgumentException("Tuya localKey must be exactly 16 characters (got " + keyBytes.length + ").");
		}
		return keyBytes;
	}

	private static byte[] encryptAesEcb(byte[] plain, byte[] key) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/ECB/PKCS5Padding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"));
		return cipher.doFinal(plain);
	}

	private static byte[] encryptAesEcbNoPadding(byte[] plain, byte[] key) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/ECB/NoPadding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"));
		return cipher.doFinal(plain);
	}

	private static byte[] decryptAesEcb(byte[] encrypted, byte[] key) throws Exception {
		Cipher cipher = Cipher.getInstance("AES/ECB/PKCS5Padding");
		cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"));
		return cipher.doFinal(encrypted);
	}

	private static byte[] hmacSha256(byte[] key, byte[] data) throws Exception {
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(key, "HmacSHA256"));
		return mac.doFinal(data);
	}

	private static byte[] concat(byte[] a, byte[] b) {
		byte[] out = new byte[a.length + b.length];
		System.arraycopy(a, 0, out, 0, a.length);
		System.arraycopy(b, 0, out, a.length, b.length);
		return out;
	}
}
