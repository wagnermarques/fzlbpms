package fzlbpms.geocodificacao;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;

import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.xpath.XPath;
import javax.xml.xpath.XPathFactory;

import org.junit.Test;
import org.w3c.dom.Document;

import com.jayway.jsonpath.JsonPath;

/** Header row detection and the column choice made in the form ("Ler colunas"). */
public class ColumnsTest {

	/** Shaped like the CNEAS public report: title lines, a multi-line header, empty columns A and D. */
	static final String CNEAS = ",,,,,,,,,\n"
			+ ",,,,,,,,,\n"
			+ ",MINISTÉRIO DO DESENVOLVIMENTO SOCIAL,,,,,,,,\n"
			+ ",\"SECRETARIA NACIONAL\nDEPARTAMENTO\",,,,,,,,\n"
			+ ",Nome da Entidade: ,,,,,CNPJ da Entidade: ,,,\n"
			+ ",,,,,,Município: ,Todos,,\n"
			+ ",UF: ,,Todos,,,,,,\n"
			+ ",,,,,,,,,\n"
			+ ",\"CNPJ da\nEntidade\",Nome da Entidade,,UF,Município,Endereço,,E-mail,\"Status do\nCNEAS\"\n"
			+ ",04.697.468/0001-38,AMUHRE,,AC,BUJARI,\"Rodovia BR 364, km 52 S/N, Zona Rural, BUJARI - AC\",,a@b.br,Concluído\n"
			+ ",84.317.130/0001-42,Assembleia,,AC,BUJARI,\"Rua José Pereira Gurgel 476, Centro, BUJARI - AC\",,c@d.br,Concluído\n";

	static byte[] bytes(String s) {
		return s.getBytes(StandardCharsets.UTF_8);
	}

	static String xpath(String xml, String expr) throws Exception {
		Document d = DocumentBuilderFactory.newInstance().newDocumentBuilder()
				.parse(new ByteArrayInputStream(bytes(xml)));
		XPath x = XPathFactory.newInstance().newXPath();
		return x.evaluate(expr, d);
	}

	@Test
	public void headerIsFoundBelowTitleLines() {
		List<List<String>> all = Csv.parse(CNEAS, Csv.sniffDelimiter(CNEAS));
		assertEquals(8, Table.detectHeader(all)); // row 9 in Excel
		// no address name at all: the first row about as full as the fullest one
		List<List<String>> plain = Csv.parse("Relatório,,\n,,\nnome,telefone,cidade\nAna,1,X\n", ',');
		assertEquals(2, Table.detectHeader(plain));
		assertEquals(0, Table.detectHeader(Csv.parse("a;b\n1;2\n", ';')));
	}

	@Test
	public void delimiterIsSniffedPastTitleLines() {
		assertEquals(';', Csv.sniffDelimiter("Relatório de entidades\n\nlogradouro;numero;cep\nRua A, 10;1;0\nRua B;2;0\n"));
	}

	@Test
	public void lettersAndLabels() {
		assertEquals("A", Table.letter(0));
		assertEquals("Z", Table.letter(25));
		assertEquals("AA", Table.letter(26));
		assertEquals("B: CNPJ da Entidade", Table.label(Arrays.asList("", "CNPJ da\nEntidade"), 1));
		assertEquals("D: (sem nome)", Table.label(Arrays.asList("", "x"), 3));
	}

	@Test
	public void columnsAnswerForTheForm() throws Exception {
		String xml = Columns.describe("cneas.csv", bytes(CNEAS), 0);
		assertEquals("", xpath(xml, "/resposta/erro"));
		assertEquals("9", xpath(xml, "/resposta/linha_cabecalho"));
		assertEquals("2", xpath(xml, "/resposta/linhas_dados"));
		// columns A, D and H have neither a name nor data: not offered
		assertEquals("7", xpath(xml, "count(/resposta/colunas/coluna)"));
		assertEquals("G: Endereço (ex.: Rodovia BR 364, km 52 S/N, Zona Rural, BUJARI - AC)",
				xpath(xml, "/resposta/colunas/coluna[valor='6']/rotulo"));
		assertEquals("completo", xpath(xml, "/resposta/sugestao/forma"));
		assertEquals("6", xpath(xml, "/resposta/sugestao/endereco"));
		assertEquals("5", xpath(xml, "/resposta/sugestao/municipio"));
		assertEquals("4", xpath(xml, "/resposta/sugestao/uf"));
		assertEquals("", xpath(xml, "/resposta/sugestao/logradouro"));

		String parts = Columns.describe("p.csv", bytes("Rua;Nº;Cidade\nRua A;1;X\n"), 0);
		assertEquals("partes", xpath(parts, "/resposta/sugestao/forma"));

		assertTrue(xpath(Columns.describe("x.csv", bytes(CNEAS), 99), "/resposta/erro").contains("passa do fim"));
		assertTrue(xpath(Columns.describe("x.csv", new byte[0], 0), "/resposta/erro").contains("vazio"));
		assertEquals("a b &amp; c", Columns.xml("a\u0001 b & c"));
	}

	@Test
	public void inboxRouteFindsTheHeaderAndKeepsExcelRowNumbers() {
		GeocodeJob job = ParseInputProcessor.parse("cneas.csv", bytes(CNEAS));
		assertEquals(9, job.headerRow);
		assertEquals(2, job.rows.size());
		assertEquals(10, job.ref(0));
		assertEquals(Integer.valueOf(6), job.mapping.get("endereco"));
		String batch = BuildBatchesProcessor.batches(job, 50).get(0);
		assertEquals(Integer.valueOf(10), JsonPath.read(batch, "$.rows[0].ref"));
		assertEquals("Rodovia BR 364, km 52 S/N, Zona Rural, BUJARI - AC", JsonPath.read(batch, "$.rows[0].endereco"));
		assertEquals("BUJARI", JsonPath.read(batch, "$.rows[0].municipio"));
		assertEquals("AC", JsonPath.read(batch, "$.rows[0].uf"));
	}

	@Test
	public void userChoiceWinsOverTheGuess() {
		ColumnChoice c = new ColumnChoice();
		c.headerRow = 9;
		c.mapping.put("endereco", 6);
		c.mapping.put("uf", 4);
		ColumnChoice back = ColumnChoice.parse(c.format());
		assertEquals(9, back.headerRow);
		assertEquals(c.mapping, back.mapping);

		GeocodeJob job = ParseInputProcessor.parse("cneas.csv", bytes(CNEAS), back);
		assertEquals(2, job.mapping.size()); // municipio was not picked, so it is not sent
		assertTrue(BuildBatchesProcessor.batches(job, 50).get(0).indexOf("municipio") < 0);

		// a name the guesser would never recognise
		ColumnChoice odd = new ColumnChoice();
		odd.mapping.put("logradouro", 0);
		GeocodeJob j2 = ParseInputProcessor.parse("x.csv", bytes("onde fica;quem\nRua A 1;Ana\n"), odd);
		assertEquals("Rua A 1", JsonPath.read(BuildBatchesProcessor.batches(j2, 50).get(0), "$.rows[0].logradouro"));
	}

	@Test
	public void sideFileSurvivesARestartUntilDiscarded() throws Exception {
		Path dir = Files.createTempDirectory("geocod");
		Path sheet = dir.resolve("job__a.csv");
		ColumnChoice c = new ColumnChoice();
		c.mapping.put("cep", 2);
		Files.write(ColumnChoice.sideFile(sheet), bytes(c.format()));
		assertEquals(".job__a.csv.colunas", ColumnChoice.sideFile(sheet).getFileName().toString());
		assertEquals(Integer.valueOf(2), ColumnChoice.read(sheet).mapping.get("cep"));
		// still there: a restart mid-file reads the spreadsheet, and the choice, again
		assertEquals(Integer.valueOf(2), ColumnChoice.read(sheet).mapping.get("cep"));
		ColumnChoice.discard(sheet);
		assertNull(ColumnChoice.read(sheet));
		Files.delete(dir);
	}

	static byte[] form(String colunas) {
		return bytes("<form><envio><arquivo filename=\"a.csv\">x.bin</arquivo><modo>compare</modo></envio><colunas>"
				+ colunas + "</colunas></form>");
	}

	@Test
	public void formChoiceIsReadOnlyAfterLerColunas() {
		assertNull(Upload.parse(form("<lido/><forma>completo</forma><endereco>6</endereco>")).choice);

		Upload.Submission s = Upload.parse(form("<lido>true</lido><linha_cabecalho>13</linha_cabecalho>"
				+ "<forma>completo</forma><endereco>6</endereco><logradouro>2</logradouro><municipio>5</municipio>"
				+ "<uf></uf><cep/>"));
		assertEquals(13, s.choice.headerRow);
		assertEquals(Integer.valueOf(6), s.choice.mapping.get("endereco"));
		assertNull(s.choice.mapping.get("logradouro")); // belongs to the other shape
		assertEquals(Integer.valueOf(5), s.choice.mapping.get("municipio"));
		assertEquals(2, s.choice.mapping.size());

		Upload.Submission p = Upload.parse(form("<lido>true</lido><forma>partes</forma><endereco>6</endereco>"
				+ "<logradouro>2</logradouro><numero>3</numero>"));
		assertEquals(0, p.choice.headerRow);
		assertNull(p.choice.mapping.get("endereco"));
		assertEquals(Integer.valueOf(3), p.choice.mapping.get("numero"));

		try {
			Upload.parse(form("<lido>true</lido><forma>partes</forma><numero>3</numero>"));
			fail("expected IllegalArgumentException");
		} catch (IllegalArgumentException e) {
			assertTrue(e.getMessage().contains("escolha a coluna"));
		}
		assertEquals(13, Upload.parseForColumns(form("<linha_cabecalho>13</linha_cabecalho>")).headerRow);
	}
}
