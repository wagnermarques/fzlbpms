package fzlbpms.geocodificacao;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.Test;

import com.jayway.jsonpath.JsonPath;

/** The map page's data, built from a real result file (parse -> merge -> render). */
public class MapDataTest {

	static byte[] result() {
		GeocodeJob job = ParseInputProcessor.parse("lista.csv", GeocodificacaoTest.SAMPLE.getBytes(StandardCharsets.UTF_8));
		job.runId = "r-1";
		MergeBatchProcessor.merge(job, GeocodificacaoTest.RESPONSE);
		return WriteOutputProcessor.render(job).getBytes(StandardCharsets.UTF_8);
	}

	@Test
	public void pointsCarryCoordinatesPrecisionAndOriginalColumns() {
		String json = MapData.json(result());
		assertEquals(7, ((List<?>) JsonPath.read(json, "$.campos")).size()); // only the original columns
		assertEquals("uf", ColumnMapper.key(JsonPath.read(json, "$.campos[5]")));
		assertEquals(Integer.valueOf(5), JsonPath.read(json, "$.uf"));
		assertEquals(Integer.valueOf(2), JsonPath.read(json, "$.total"));
		assertEquals(Integer.valueOf(1), JsonPath.read(json, "$.sem")); // the row with no street
		assertEquals(1, ((List<?>) JsonPath.read(json, "$.pontos")).size());
		assertEquals(-23.594229, (Double) JsonPath.read(json, "$.pontos[0][0]"), 1e-9);
		assertEquals(-46.689873, (Double) JsonPath.read(json, "$.pontos[0][1]"), 1e-9);
		assertEquals("numero", JsonPath.read(json, "$.pontos[0][2]"));
		assertEquals("cnefe", JsonPath.read(json, "$.pontos[0][3]"));
		assertEquals("2", JsonPath.read(json, "$.pontos[0][4]"));
		assertEquals("Rua Funchal", JsonPath.read(json, "$.pontos[0][5][2]"));
		assertTrue(((String) JsonPath.read(json, "$.pontos[0][6]")).startsWith("RUA FUNCHAL"));
	}

	@Test
	public void numbersAreCheckedAndPageEscapesTheName() {
		assertNull(MapData.number(""));
		assertNull(MapData.number("abc"));
		assertNull(MapData.number("999"));
		assertEquals(-23.5, MapData.number("-23,5"), 0);
		String page = MapPage.html("<b>x</b>.csv");
		assertFalse(page.contains("<b>x</b>"));
		assertTrue(page.contains("&lt;b&gt;x&lt;/b&gt;.csv"));
	}
}
