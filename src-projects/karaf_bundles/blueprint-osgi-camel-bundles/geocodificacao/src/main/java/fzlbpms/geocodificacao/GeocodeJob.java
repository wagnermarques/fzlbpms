package fzlbpms.geocodificacao;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * State of one input file while it goes through the route (exchange property
 * "geocodeJob"). Split sub-exchanges share this object, so each batch response
 * is merged into the same instance.
 */
public class GeocodeJob {

	public static final String PROPERTY = "geocodeJob";

	final String fileName;
	final String mode;
	final char delimiter;
	final List<String> header;
	final List<List<String>> rows; // data rows, padded to the header width
	final List<Integer> refs; // spreadsheet row number of each data row
	final int headerRow; // spreadsheet row number of the header
	final Map<String, Integer> mapping;
	String runId;
	/** spreadsheet row number (header = 1) -> fzl-gis row answer */
	final Map<Integer, Map<String, Object>> results = Collections.synchronizedMap(new LinkedHashMap<>());

	GeocodeJob(String fileName, String mode, char delimiter, List<String> header, List<List<String>> rows,
			List<Integer> refs, Map<String, Integer> mapping, int headerRow) {
		this.fileName = fileName;
		this.mode = mode;
		this.delimiter = delimiter;
		this.header = header;
		this.rows = rows;
		this.refs = refs;
		this.headerRow = headerRow;
		this.mapping = mapping;
	}

	/** Row number as Excel shows it (title lines above the header and blank lines count). */
	int ref(int dataIndex) {
		return refs.get(dataIndex);
	}

	public String getFileName() {
		return fileName;
	}

	public String getMode() {
		return mode;
	}

	public String getRunId() {
		return runId;
	}

	public int getRowCount() {
		return rows.size();
	}

	public int getResultCount() {
		return results.size();
	}

	/** "enderecos.xlsx" -> "enderecos"; "x.cascade.csv" -> "x.cascade", so the two modes never overwrite each other. */
	public String getBaseName() {
		return fileName.replaceAll("(?i)\\.(csv|xlsx)$", "");
	}

	public int getHeaderRow() {
		return headerRow;
	}

	public List<String> mappedColumns() {
		List<String> out = new ArrayList<>();
		for (Map.Entry<String, Integer> e : mapping.entrySet()) {
			out.add(Table.label(header, e.getValue()) + " -> " + e.getKey());
		}
		return out;
	}
}
