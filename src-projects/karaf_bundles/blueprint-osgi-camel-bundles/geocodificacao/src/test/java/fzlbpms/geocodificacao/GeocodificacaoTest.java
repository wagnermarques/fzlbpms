package fzlbpms.geocodificacao;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.junit.Test;

import com.jayway.jsonpath.JsonPath;

public class GeocodificacaoTest {

	// --- CSV ---------------------------------------------------------------------------
	@Test
	public void csvParsesQuotesDelimitersAndLineBreaks() {
		String text = "a;b;c\r\n\"x;1\";\"diz \"\"oi\"\"\";\"linha\nquebrada\"\n;;\n\n";
		List<List<String>> rows = Csv.parse(text, ';');
		assertEquals(3, rows.size());
		assertEquals(Arrays.asList("x;1", "diz \"oi\"", "linha\nquebrada"), rows.get(1));
		assertEquals(Arrays.asList("", "", ""), rows.get(2));
		assertEquals(rows, Csv.parse(Csv.format(rows, ';'), ';')); // round trip
	}

	@Test
	public void csvDecodesUtf8BomAndWindows1252() {
		byte[] utf8 = "﻿São Paulo".getBytes(StandardCharsets.UTF_8);
		assertEquals("São Paulo", Csv.decode(utf8));
		byte[] cp1252 = "São Paulo".getBytes(Charset.forName("windows-1252"));
		assertEquals("São Paulo", Csv.decode(cp1252));
	}

	@Test
	public void csvSniffsDelimiterOutsideQuotes() {
		assertEquals(';', Csv.sniffDelimiter("logradouro;numero;cep\nRua A;1;0"));
		assertEquals(',', Csv.sniffDelimiter("\"a;b\",c,d\n"));
		assertEquals('\t', Csv.sniffDelimiter("a\tb\tc"));
	}

	// --- columns -----------------------------------------------------------------------
	@Test
	public void headersMapWithoutAccentsOrCase() {
		Map<String, Integer> m = ColumnMapper.map(Arrays.asList("ID", "Endereço", "Nº", "Bairro", "Cidade", "Estado", "CEP"));
		assertEquals(Integer.valueOf(1), m.get("endereco"));
		assertEquals(Integer.valueOf(2), m.get("numero"));
		assertEquals(Integer.valueOf(4), m.get("municipio"));
		assertEquals(Integer.valueOf(5), m.get("uf"));
		assertEquals(Integer.valueOf(6), m.get("cep"));
		assertFalse(ColumnMapper.usable(ColumnMapper.map(Arrays.asList("nome", "cidade"))));
	}

	// --- parse + batches -------------------------------------------------------------
	static final String SAMPLE = "id;local;logradouro;numero;municipio;uf;cep\r\n"
			+ "1;Funchal;Rua Funchal;418;São Paulo;SP;04551-060\r\n"
			+ ";;;;;;\r\n"
			+ "2;\"Só cidade; sem rua\";;;Campinas;SP;\r\n";

	@Test
	public void parseSkipsBlankRowsAndPicksMode() {
		GeocodeJob job = ParseInputProcessor.parse("lista.csv", SAMPLE.getBytes(StandardCharsets.UTF_8));
		assertEquals(2, job.rows.size());
		assertEquals("compare", job.mode);
		assertEquals(';', job.delimiter);
		assertEquals("cascade", ParseInputProcessor.parse("x.cascade.csv", SAMPLE.getBytes(StandardCharsets.UTF_8)).mode);
		assertEquals("x.cascade", ParseInputProcessor.parse("x.cascade.csv", SAMPLE.getBytes(StandardCharsets.UTF_8)).getBaseName());
	}

	@Test
	public void parseRejectsFilesWithoutAddressColumns() {
		try {
			ParseInputProcessor.parse("x.csv", "nome;telefone\nAna;1\n".getBytes(StandardCharsets.UTF_8));
			fail("expected IllegalArgumentException");
		} catch (IllegalArgumentException e) {
			assertTrue(e.getMessage().contains("nenhuma coluna"));
		}
	}

	@Test
	public void batchesAreValidJsonWithSpreadsheetRowNumbers() {
		GeocodeJob job = ParseInputProcessor.parse("lista.csv", SAMPLE.getBytes(StandardCharsets.UTF_8));
		job.runId = "r-1";
		List<String> b = BuildBatchesProcessor.batches(job, 50);
		assertEquals(1, b.size());
		assertEquals("r-1", JsonPath.read(b.get(0), "$.run_id"));
		assertEquals(Integer.valueOf(2), JsonPath.read(b.get(0), "$.rows[0].ref"));
		assertEquals("Rua Funchal", JsonPath.read(b.get(0), "$.rows[0].logradouro"));
		assertEquals(Integer.valueOf(4), JsonPath.read(b.get(0), "$.rows[1].ref")); // blank line skipped, but counted like Excel does
		assertFalse(b.get(0).contains("\"local\"")); // unmapped columns are not sent
		assertEquals(2, BuildBatchesProcessor.batches(job, 1).size());
	}

	// --- merge + output --------------------------------------------------------------
	static final String RESPONSE = "{\"run_id\":\"r-1\",\"mode\":\"compare\",\"count\":2,\"rows\":["
			+ "{\"ref\":2,\"normalized\":{\"nome\":\"FUNCHAL\",\"cep\":\"04551060\"},"
			+ "\"results\":{\"cnefe\":{\"provider\":\"cnefe\",\"status\":\"ok\",\"lat\":-23.594229,\"lon\":-46.689873,"
			+ "\"precision\":\"numero\",\"score\":1.0,\"matched_address\":\"RUA FUNCHAL, 418 - ITAIM BIBI, CEP 04551060\",\"from_cache\":false},"
			+ "\"brasilapi\":{\"provider\":\"brasilapi\",\"status\":\"ok\",\"lat\":-23.5475,\"lon\":-46.63611,\"precision\":\"municipio\",\"score\":0.2,\"matched_address\":\"Rua Funchal\",\"from_cache\":true},"
			+ "\"nominatim\":{\"provider\":\"nominatim\",\"status\":\"unavailable\",\"lat\":null,\"lon\":null,\"precision\":null,\"score\":null,\"matched_address\":null,\"from_cache\":false}},"
			+ "\"distances_m\":{\"cnefe-brasilapi\":7551},"
			+ "\"best\":{\"provider\":\"cnefe\",\"lat\":-23.594229,\"lon\":-46.689873,\"precision\":\"numero\",\"score\":1.0,"
			+ "\"matched_address\":\"RUA FUNCHAL, 418 - ITAIM BIBI, CEP 04551060\",\"confirmado_por\":[],\"divergente\":[]}},"
			+ "{\"ref\":4,\"normalized\":{\"nome\":\"\",\"cep\":null},\"results\":{\"cnefe\":{\"status\":\"not_found\"}},"
			+ "\"distances_m\":{},\"best\":null}]}";

	@Test
	public void outputKeepsOriginalRowsAndAddsColumns() {
		GeocodeJob job = ParseInputProcessor.parse("lista.csv", SAMPLE.getBytes(StandardCharsets.UTF_8));
		job.runId = "r-1";
		MergeBatchProcessor.merge(job, RESPONSE);
		List<List<String>> out = Csv.parse(WriteOutputProcessor.render(job), ';');
		List<String> head = out.get(0);
		assertEquals(7 + WriteOutputProcessor.COLUMNS.size(), head.size());
		List<String> r1 = out.get(1);
		assertEquals("Rua Funchal", r1.get(2)); // original value untouched
		assertEquals("2", r1.get(head.indexOf("gis_linha")));
		assertEquals("ok", r1.get(head.indexOf("gis_status")));
		assertEquals("-23.594229", r1.get(head.indexOf("gis_lat")));
		assertEquals("cnefe", r1.get(head.indexOf("gis_fonte")));
		assertEquals("1", r1.get(head.indexOf("gis_score")));
		assertEquals("municipio", r1.get(head.indexOf("brasilapi_precisao")));
		assertEquals("unavailable", r1.get(head.indexOf("nominatim_status")));
		assertEquals("7551", r1.get(head.indexOf("dist_cnefe_brasilapi_m")));
		assertEquals("r-1", r1.get(head.indexOf("gis_run_id")));
		List<String> r2 = out.get(2);
		assertEquals("Só cidade; sem rua", r2.get(1)); // quoted value with the delimiter survives
		assertEquals("endereco_insuficiente", r2.get(head.indexOf("gis_status")));
		assertEquals("nao_consultado", r2.get(head.indexOf("nominatim_status")));
	}

	@Test
	public void statusReportsServiceErrorsForRetry() {
		Map<String, Object> row = JsonPath.parse("{\"normalized\":{\"nome\":\"FUNCHAL\",\"cep\":null},"
				+ "\"results\":{\"cnefe\":{\"status\":\"not_found\"},\"nominatim\":{\"status\":\"unavailable\"}}}").read("$");
		@SuppressWarnings("unchecked")
		Map<String, Object> results = (Map<String, Object>) row.get("results");
		assertEquals("erro_servico", WriteOutputProcessor.status(row, results, null));
	}

	@Test
	public void numbersArePlainText() {
		assertEquals("0.0001", Json.num(1.0E-4));
		assertEquals("100", Json.num(100.0));
		assertEquals("\"a\\\"b\\nc\"", Json.str("a\"b\nc"));
	}
}
