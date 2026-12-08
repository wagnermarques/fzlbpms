package fzlbpms.geocodificacao;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * The pure part of the Orbeon upload (Task 11): reading what Orbeon's
 * {@code send(content = "xml")} posts, and naming the file dropped into the inbox.
 *
 * <p>Orbeon does not send the file itself, only a reference: after {@code save}
 * the attachment element holds a persistence URL whose last segment is the
 * {@code file_name} of the row in {@code orbeon_form_data_attach}.
 */
final class Upload {

	static final String APP = "fzlbpms";
	static final String FORM = "geocodificacao";
	static final long MAX_BYTES = 20L * 1024 * 1024; // same limit as fzl-gis /tabular

	private static final Pattern DOCUMENT_ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");
	private static final Pattern ATTACHMENT_NAME = Pattern.compile("[A-Za-z0-9_-]{1,120}\\.bin"); // Orbeon stores <hash>.bin
	static final Pattern JOB_ID = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
	static final String SEP = "__"; // <jobId>__<name>

	private Upload() {
	}

	/** What the form sent. */
	static final class Submission {
		String attachmentUrl;
		String fileName;
		String mode = "compare";
		/** The columns picked after "Ler colunas"; null when the user did not read them (the route guesses). */
		ColumnChoice choice;
		/** Header row typed by the user before "Ler colunas" (0 = detect). */
		int headerRow;
	}

	/** Fields offered for each address shape (Table.shape): one free-text column, or the parts. */
	static final String[] FIELDS_COMPLETO = { "endereco", "municipio", "uf", "cep" };
	static final String[] FIELDS_PARTES = { "logradouro", "numero", "complemento", "bairro", "municipio", "uf", "cep" };

	/** Parses Orbeon's form data XML: {@code <form><envio><arquivo filename="...">url</arquivo><modo/>...}. */
	static Submission parse(byte[] xml) {
		Document doc = document(xml);
		Submission s = base(doc);
		if ("true".equals(text(doc, "lido"))) {
			ColumnChoice c = new ColumnChoice();
			c.headerRow = s.headerRow;
			String[] fields = "completo".equals(text(doc, "forma")) ? FIELDS_COMPLETO : FIELDS_PARTES;
			for (String f : fields) {
				int idx = ColumnChoice.number(text(doc, f), -1);
				if (idx >= 0) {
					c.mapping.put(f, idx);
				}
			}
			if (!ColumnMapper.usable(c.mapping)) {
				throw new IllegalArgumentException("escolha a coluna do endereço (ou do logradouro, ou do CEP)");
			}
			s.choice = c;
		}
		return s;
	}

	/** For "Ler colunas": the file and the header row typed so far; the column picks are not looked at. */
	static Submission parseForColumns(byte[] xml) {
		return base(document(xml));
	}

	private static Submission base(Document doc) {
		Submission s = new Submission();
		Element arquivo = first(doc, "arquivo");
		if (arquivo != null) {
			s.attachmentUrl = arquivo.getTextContent().trim();
			s.fileName = arquivo.getAttribute("filename").trim();
		}
		Element modo = first(doc, "modo");
		if (modo != null && "cascade".equals(modo.getTextContent().trim())) {
			s.mode = "cascade";
		}
		s.headerRow = ColumnChoice.number(text(doc, "linha_cabecalho"), 0);
		return s;
	}

	private static Document document(byte[] xml) {
		try {
			DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
			f.setNamespaceAware(true);
			f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
			f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
			f.setXIncludeAware(false);
			f.setExpandEntityReferences(false);
			DocumentBuilder b = f.newDocumentBuilder();
			return b.parse(new ByteArrayInputStream(xml));
		} catch (Exception e) {
			throw new IllegalArgumentException("dados do formulário ilegíveis (XML inválido)");
		}
	}

	private static String text(Document doc, String localName) {
		Element e = first(doc, localName);
		return e == null ? "" : e.getTextContent().trim();
	}

	private static Element first(Document doc, String localName) {
		NodeList all = doc.getElementsByTagNameNS("*", localName);
		for (int i = 0; i < all.getLength(); i++) {
			if (all.item(i).getNodeType() == Node.ELEMENT_NODE) {
				return (Element) all.item(i);
			}
		}
		return null;
	}

	static boolean validDocumentId(String id) {
		return id != null && DOCUMENT_ID.matcher(id).matches();
	}

	/** The attachment's file name in Orbeon's database: the URL's last path segment. */
	static String attachmentName(String url) {
		if (url == null || url.isBlank()) {
			throw new IllegalArgumentException("nenhum arquivo anexado");
		}
		String u = url.trim();
		int q = u.indexOf('?');
		if (q >= 0) {
			u = u.substring(0, q);
		}
		if (u.startsWith("file:")) {
			// still a temporary upload: the form was not saved before send()
			throw new IllegalArgumentException("o anexo ainda não foi salvo pelo Orbeon (falta 'save' antes de 'send')");
		}
		String name = u.substring(u.lastIndexOf('/') + 1);
		if (!ATTACHMENT_NAME.matcher(name).matches()) {
			throw new IllegalArgumentException("referência de anexo inválida");
		}
		return name;
	}

	/** "csv" or "xlsx", from the user's file name; anything else is refused. */
	static String extension(String fileName) {
		String n = fileName == null ? "" : fileName.trim().toLowerCase(Locale.ROOT);
		if (n.endsWith(".csv")) {
			return "csv";
		}
		if (n.endsWith(".xlsx")) {
			return "xlsx";
		}
		throw new IllegalArgumentException("envie um arquivo .csv ou .xlsx");
	}

	/**
	 * A safe base name from what the user called the file: no folders, ASCII
	 * letters, digits, '-', '_' and '.', at most 60 characters, and no
	 * ".cascade" (the mode comes from the form, not from the name).
	 */
	static String safeBase(String fileName) {
		String n = fileName == null ? "" : fileName.trim();
		n = n.substring(Math.max(n.lastIndexOf('/'), n.lastIndexOf('\\')) + 1);
		int dot = n.lastIndexOf('.');
		if (dot > 0) {
			n = n.substring(0, dot);
		}
		n = Normalizer.normalize(n, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
		n = n.replaceAll("(?i)\\.cascade(?=\\.|$)", "");
		n = n.replaceAll("[^A-Za-z0-9._-]+", "_").replaceAll("_{2,}", "_").replaceAll("^[._]+|[._]+$", "");
		if (n.length() > 60) {
			n = n.substring(0, 60);
		}
		return n.isEmpty() ? "enderecos" : n;
	}

	/** {@code <jobId>__<base>[.cascade].<ext>}: the name dropped into the inbox. */
	static String inboxName(String jobId, String fileName, String mode) {
		return jobId + SEP + safeBase(fileName) + ("cascade".equals(mode) ? ".cascade" : "") + "." + extension(fileName);
	}

	/** The name offered on download: the stored name without the job id. */
	static String userName(String storedName) {
		int i = storedName.indexOf(SEP);
		return i >= 0 ? storedName.substring(i + SEP.length()) : storedName;
	}

	/** Constant-time comparison; an empty expected secret never matches. */
	static boolean secretMatches(String expected, String given) {
		if (expected == null || expected.isEmpty() || given == null) {
			return false;
		}
		return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), given.getBytes(StandardCharsets.UTF_8));
	}
}
