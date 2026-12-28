package fzlbpms.smarthomepwa;

import static org.junit.Assert.*;
import org.junit.Test;

public class StaticWebProcessorTest {

	@Test
	public void stripsBasePathAndLeadingSlashes() {
		assertEquals("", StaticWebProcessor.normalizeRelativePath("/fzlbpms/smarthome-pwa"));
		assertEquals("", StaticWebProcessor.normalizeRelativePath("/fzlbpms/smarthome-pwa/"));
		assertEquals("manifest.webmanifest", StaticWebProcessor.normalizeRelativePath("/fzlbpms/smarthome-pwa/manifest.webmanifest"));
		assertEquals("assets/app.js", StaticWebProcessor.normalizeRelativePath("///assets/app.js?v=1"));
	}

	@Test
	public void rejectsPathTraversal() {
		assertNull(StaticWebProcessor.normalizeRelativePath("/fzlbpms/smarthome-pwa/../secret"));
		assertNull(StaticWebProcessor.normalizeRelativePath("..\\windows\\system32"));
		assertNull(StaticWebProcessor.normalizeRelativePath("file\0.txt"));
	}
}
