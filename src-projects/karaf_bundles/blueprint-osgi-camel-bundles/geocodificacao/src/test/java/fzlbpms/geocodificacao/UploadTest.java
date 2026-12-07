package fzlbpms.geocodificacao;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.Test;

public class UploadTest {

	static final String JOB = "0f8fad5b-d9cb-469f-a165-70867728950e";

	static byte[] xml(String arquivo, String modo) {
		return ("<?xml version=\"1.0\" encoding=\"UTF-8\"?><form xmlns:fr=\"http://orbeon.org/oxf/xml/form-runner\""
				+ " fr:data-format-version=\"4.0.0\"><envio>" + arquivo + "<modo>" + modo + "</modo></envio></form>")
				.getBytes(StandardCharsets.UTF_8);
	}

	@Test
	public void parsesOrbeonData() {
		Upload.Submission s = Upload.parse(xml("<arquivo filename=\"Endereços SP.xlsx\" mediatype=\"x\" size=\"9\">"
				+ "/fr/service/persistence/crud/fzlbpms/geocodificacao/data/abc123/9f86d081.bin</arquivo>", "cascade"));
		assertEquals("Endereços SP.xlsx", s.fileName);
		assertEquals("cascade", s.mode);
		assertEquals("9f86d081.bin", Upload.attachmentName(s.attachmentUrl));
		assertEquals("compare", Upload.parse(xml("<arquivo filename=\"a.csv\">x.bin</arquivo>", "qualquer")).mode);
		assertEquals("x.bin", Upload.attachmentName("x.bin"));
		assertEquals("a1.bin", Upload.attachmentName("/fr/service/x/a1.bin?v=1"));
	}

	@Test
	public void refusesDoctypeAndBadReferences() {
		try {
			Upload.parse("<!DOCTYPE x [<!ENTITY e SYSTEM \"file:///etc/passwd\">]><form>&e;</form>".getBytes(StandardCharsets.UTF_8));
			fail("doctype accepted");
		} catch (IllegalArgumentException expected) {
		}
		for (String bad : new String[] { "", "file:/tmp/upload_1.tmp?filename=a.csv", "/x/../../etc", "/x/a b.bin", "/x/...bin2" }) {
			try {
				Upload.attachmentName(bad);
				fail("accepted " + bad);
			} catch (IllegalArgumentException expected) {
			}
		}
		assertFalse(Upload.validDocumentId("../x"));
		assertFalse(Upload.validDocumentId(null));
		assertTrue(Upload.validDocumentId("4b1f0c2e9a7d"));
	}

	@Test
	public void namesAreSafeAndCarryTheMode() {
		assertEquals("Enderecos_SP", Upload.safeBase("C:\\Users\\x\\Endereços SP.xlsx"));
		assertEquals("lista", Upload.safeBase("../../lista.cascade.csv"));
		assertEquals("enderecos", Upload.safeBase("....csv"));
		assertEquals(JOB + "__lista.cascade.csv", Upload.inboxName(JOB, "lista.CSV", "cascade"));
		assertEquals(JOB + "__lista.xlsx", Upload.inboxName(JOB, "lista.cascade.xlsx", "compare"));
		assertEquals("lista.cascade.geocoded.csv", Upload.userName(JOB + "__lista.cascade.geocoded.csv"));
		try {
			Upload.inboxName(JOB, "lista.xls", "compare");
			fail("xls accepted");
		} catch (IllegalArgumentException e) {
			assertTrue(e.getMessage().contains(".csv ou .xlsx"));
		}
	}

	@Test
	public void secretComparison() {
		assertTrue(Upload.secretMatches("s3cr3t", "s3cr3t"));
		assertFalse(Upload.secretMatches("s3cr3t", "s3cr3"));
		assertFalse(Upload.secretMatches("s3cr3t", null));
		assertFalse(Upload.secretMatches("", ""));
	}

	@Test
	public void jobStatusFollowsTheFiles() throws Exception {
		Path in = Files.createTempDirectory("in"), out = Files.createTempDirectory("out");
		assertEquals(Jobs.State.UNKNOWN, Jobs.find(in, out, JOB).state);
		Files.write(in.resolve(JOB + "__lista.csv"), new byte[] { 1 });
		Files.write(in.resolve("1" + JOB.substring(1) + "__other.csv"), new byte[] { 1 });
		Jobs.Status s = Jobs.find(in, out, JOB);
		assertEquals(Jobs.State.RUNNING, s.state);
		assertTrue(JobsProcessor.statusPage(JOB, s).contains("http-equiv=\"refresh\""));

		Files.delete(in.resolve(JOB + "__lista.csv"));
		Files.write(out.resolve(JOB + "__lista.geocoded.csv"), new byte[] { 1 });
		assertEquals(Jobs.State.RUNNING, Jobs.find(in, out, JOB).state); // summary not written yet
		Files.write(out.resolve(JOB + "__lista.geocoded.resumo.json"), new byte[] { 1 });
		s = Jobs.find(in, out, JOB);
		assertEquals(Jobs.State.DONE, s.state);
		String page = JobsProcessor.statusPage(JOB, s);
		assertTrue(page.contains("/geocodificacao/jobs/" + JOB + "/resultado"));
		assertTrue(page.contains("lista.geocoded.csv"));
		assertFalse(page.contains(JOB + "__"));

		String other = "2" + JOB.substring(1);
		Files.write(out.resolve(other + "__x.erro.txt"), "Erro: <b>ruim</b>".getBytes(StandardCharsets.UTF_8));
		s = Jobs.find(in, out, other);
		assertEquals(Jobs.State.FAILED, s.state);
		assertTrue(JobsProcessor.statusPage(other, s).contains("&lt;b&gt;ruim"));
		assertNull(Jobs.find(in, out, other).result);
		try {
			Jobs.find(in, out, "../" + JOB);
			fail("bad id accepted");
		} catch (IllegalArgumentException expected) {
		}
	}
}
