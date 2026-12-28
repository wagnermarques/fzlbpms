package fzlbpms.smarthome;

import static org.junit.Assert.*;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.Test;

public class TuyaUdpScannerTest {

	@Test
	public void decodesTuya31Plain55AaPacket() throws Exception {
		String json = "{\"ip\":\"192.168.3.88\",\"gwId\":\"eb1234567890abcd\",\"active\":2,\"ability\":0,\"mode\":0,\"encrypt\":false,\"productKey\":\"key31\",\"version\":\"3.1\"}";
		byte[] payload = json.getBytes(StandardCharsets.UTF_8);

		byte[] packet = build55AaFrame(payload);
		Map<String, Object> decoded = TuyaUdpScanner.decodePacket(packet, 6666, "192.168.3.88");

		assertEquals("192.168.3.88", decoded.get("ip"));
		assertEquals("eb1234567890abcd", decoded.get("gwId"));
		assertEquals("3.1", decoded.get("version"));
		assertEquals("key31", decoded.get("productKey"));
		assertEquals("55AA-plain", decoded.get("frameFormat"));
		assertEquals(Boolean.FALSE, decoded.get("encrypt"));
	}

	@Test
	public void decodesTuya33And34AesEcb55AaPacket() throws Exception {
		String json = "{\"ip\":\"192.168.3.88\",\"gwId\":\"eb83f9abc12345\",\"active\":2,\"ablilty\":0,\"encrypt\":true,\"productKey\":\"keyAubess\",\"version\":\"3.4\",\"token\":true,\"wf_cfg\":true}";
		byte[] encrypted = TuyaUdpScanner.encryptAesEcbForTest(json.getBytes(StandardCharsets.UTF_8));

		byte[] packet = build55AaFrame(encrypted);
		Map<String, Object> decoded = TuyaUdpScanner.decodePacket(packet, 6667, "192.168.3.88");

		assertEquals("192.168.3.88", decoded.get("ip"));
		assertEquals("eb83f9abc12345", decoded.get("gwId"));
		assertEquals("3.4", decoded.get("version"));
		assertEquals("keyAubess", decoded.get("productKey"));
		assertEquals("55AA-AES-ECB", decoded.get("frameFormat"));
		assertEquals(0, decoded.get("ability"));
		assertEquals(Boolean.TRUE, decoded.get("encrypt"));
		assertEquals(Boolean.TRUE, decoded.get("token"));
		assertEquals(json, decoded.get("rawJson"));
	}

	@Test
	public void decodesTuya35AesGcm6699Packet() throws Exception {
		String json = "{\"ip\":\"192.168.3.88\",\"gwId\":\"eb35device999\",\"active\":2,\"ability\":0,\"encrypt\":true,\"productKey\":\"key35\",\"version\":\"3.5\"}";
		byte[] jsonBytes = json.getBytes(StandardCharsets.UTF_8);
		byte[] plainWithRetCode = new byte[4 + jsonBytes.length];
		System.arraycopy(jsonBytes, 0, plainWithRetCode, 4, jsonBytes.length);

		byte[] iv = new byte[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 };
		int payloadLen = iv.length + plainWithRetCode.length + 16; // iv + ciphertext + 16-byte GCM tag

		ByteBuffer aadBuf = ByteBuffer.allocate(14).order(ByteOrder.BIG_ENDIAN);
		aadBuf.putShort((short) 0);       // unknown
		aadBuf.putInt(1);                 // seqno
		aadBuf.putInt(0x13);              // cmd
		aadBuf.putInt(payloadLen);        // length
		byte[] aad = aadBuf.array();

		byte[] cipherAndTag = TuyaUdpScanner.encryptAesGcmForTest(plainWithRetCode, iv, aad);

		ByteBuffer frame = ByteBuffer.allocate(4 + aad.length + iv.length + cipherAndTag.length + 4)
				.order(ByteOrder.BIG_ENDIAN);
		frame.putInt(0x00006699);
		frame.put(aad);
		frame.put(iv);
		frame.put(cipherAndTag);
		frame.putInt(0x00009966);

		Map<String, Object> decoded = TuyaUdpScanner.decodePacket(frame.array(), 7000, "192.168.3.88");

		assertEquals("192.168.3.88", decoded.get("ip"));
		assertEquals("eb35device999", decoded.get("gwId"));
		assertEquals("3.5", decoded.get("version"));
		assertEquals("key35", decoded.get("productKey"));
		assertEquals("6699-AES-GCM", decoded.get("frameFormat"));
		assertEquals(json, decoded.get("rawJson"));
	}

	@Test
	public void validatesPrivateSubnetsInTcpScanner() {
		assertEquals("192.168.3", LanTcpScanner.parsePrivateSlash24Prefix("192.168.3.0/24"));
		assertEquals("10.0.1", LanTcpScanner.parsePrivateSlash24Prefix("10.0.1.55"));
		assertEquals("172.16.4", LanTcpScanner.parsePrivateSlash24Prefix("172.16.4.0/24"));
		try {
			LanTcpScanner.parsePrivateSlash24Prefix("8.8.8.0/24");
			fail("Expected public subnet to be rejected");
		} catch (Http.ApiError err) {
			assertEquals(400, err.status);
		}
	}

	private static byte[] build55AaFrame(byte[] payload) {
		int payloadLenField = 4 + payload.length + 4 + 4; // retcode + payload + crc + suffix
		ByteBuffer buf = ByteBuffer.allocate(16 + payloadLenField).order(ByteOrder.BIG_ENDIAN);
		buf.putInt(0x000055AA);
		buf.putInt(0); // seqno
		buf.putInt(0x13); // cmd
		buf.putInt(payloadLenField);
		buf.putInt(0); // retcode
		buf.put(payload);
		buf.putInt(0x12345678); // dummy CRC
		buf.putInt(0x0000AA55); // suffix
		return buf.array();
	}
}
