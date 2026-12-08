package fzlbpms.geocodificacao;

import java.util.ArrayList;
import java.util.List;

/**
 * The points of a finished job, for the map page (docs/features/geocodificacao-mapa.md):
 * the result CSV written by {@link WriteOutputProcessor} -> compact JSON.
 *
 * <pre>
 * {"campos":["CNPJ da Entidade","Nome da Entidade","UF",...],   original columns that have a name
 *  "uf":2,                                                     index in campos of the UF column, or -1
 *  "total":200, "sem":54,                                      rows, rows without coordinates
 *  "pontos":[[lat,lon,"numero","cnefe",14,["...","..."],"RUA X, 1 - BAIRRO"],...]}
 * </pre>
 *
 * Arrays instead of objects keep a 19k-row file to a few MB.
 */
final class MapData {

	private MapData() {
	}

	static String json(byte[] resultCsv) {
		String text = Csv.decode(resultCsv);
		List<List<String>> all = Csv.parse(text, Csv.sniffDelimiter(text));
		if (all.isEmpty()) {
			return "{\"campos\":[],\"uf\":-1,\"total\":0,\"sem\":0,\"pontos\":[]}";
		}
		List<String> head = all.get(0);
		int first = head.indexOf("gis_linha"); // the original columns end here
		if (first < 0) {
			throw new IllegalArgumentException("o arquivo não tem as colunas da geocodificação");
		}
		int lat = head.indexOf("gis_lat");
		int lon = head.indexOf("gis_lon");
		int prec = head.indexOf("gis_precisao");
		int fonte = head.indexOf("gis_fonte");
		int found = head.indexOf("gis_endereco_encontrado");

		List<Integer> cols = new ArrayList<>();
		List<String> names = new ArrayList<>();
		int uf = -1;
		for (int c = 0; c < first; c++) {
			String n = Table.oneLine(head.get(c));
			if (!n.isEmpty()) {
				if (uf < 0 && "uf".equals(ColumnMapper.key(n))) {
					uf = names.size();
				}
				cols.add(c);
				names.add(n);
			}
		}

		StringBuilder sb = new StringBuilder("{\"campos\":[");
		for (int i = 0; i < names.size(); i++) {
			sb.append(i > 0 ? "," : "").append(Json.str(names.get(i)));
		}
		sb.append("],\"uf\":").append(uf).append(",\"pontos\":[");
		int total = 0;
		int without = 0;
		boolean any = false;
		for (int r = 1; r < all.size(); r++) {
			List<String> row = all.get(r);
			if (Table.blank(row)) {
				continue;
			}
			total++;
			Double la = number(get(row, lat));
			Double lo = number(get(row, lon));
			if (la == null || lo == null) {
				without++;
				continue;
			}
			sb.append(any ? "," : "").append('[').append(Json.num(la)).append(',').append(Json.num(lo)).append(',')
					.append(Json.str(get(row, prec))).append(',').append(Json.str(get(row, fonte))).append(',')
					.append(Json.str(get(row, first))).append(",[");
			for (int i = 0; i < cols.size(); i++) {
				sb.append(i > 0 ? "," : "").append(Json.str(Table.oneLine(get(row, cols.get(i)))));
			}
			sb.append("],").append(Json.str(get(row, found))).append(']');
			any = true;
		}
		sb.append("],\"total\":").append(total).append(",\"sem\":").append(without).append('}');
		return sb.toString();
	}

	private static String get(List<String> row, int i) {
		return i >= 0 && i < row.size() ? row.get(i) : "";
	}

	/** A coordinate, or null when blank or not a finite number in range. */
	static Double number(String s) {
		if (s == null || s.trim().isEmpty()) {
			return null;
		}
		try {
			double d = Double.parseDouble(s.trim().replace(',', '.'));
			return Double.isFinite(d) && Math.abs(d) <= 180 ? d : null;
		} catch (NumberFormatException e) {
			return null;
		}
	}
}
