package fzlbpms.geocodificacao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

import org.postgresql.ds.PGSimpleDataSource;

/**
 * Reads the uploaded file from Orbeon's own PostgreSQL database and then
 * removes that Orbeon document.
 *
 * <p>Why the database and not Orbeon's persistence API: Orbeon 2025.1 answers
 * 403 to {@code /fr/service/persistence/...} calls from outside Orbeon itself
 * (services carry an internal token). The {@code orbeonforms} bundle already
 * reads this database the same way. Only rows of app {@code fzlbpms}, form
 * {@code geocodificacao} are ever read or deleted.
 *
 * <p>Why delete: the uploaded addresses may be personal data (§1.5 #4). Once
 * the file is in the inbox, the copy kept by Orbeon is not needed.
 */
public class OrbeonAttachments {

	private final PGSimpleDataSource dataSource = new PGSimpleDataSource();

	public OrbeonAttachments() {
		dataSource.setServerNames(new String[] { Env.get("ORBEON_DB_HOST", "fzl-postgresql") });
		dataSource.setPortNumbers(new int[] { Integer.parseInt(Env.get("ORBEON_DB_PORT", "5432")) });
		dataSource.setDatabaseName(Env.get("FZL_ORBEON_DB_NAME", "orbeon"));
		dataSource.setUser(Env.get("ORBEON_DB_USER", "postgres"));
		dataSource.setPassword(Env.get("ORBEON_DB_PASS", ""));
		dataSource.setConnectTimeout(10);
		dataSource.setSocketTimeout(60);
	}

	/** The attachment's bytes, or null when there is no such row. */
	public byte[] read(String documentId, String fileName) throws SQLException {
		String sql = "SELECT file_content FROM orbeon_form_data_attach"
				+ " WHERE app = ? AND form = ? AND document_id = ? AND file_name = ? AND deleted = 'N'"
				+ " ORDER BY last_modified_time DESC LIMIT 1";
		try (Connection c = dataSource.getConnection(); PreparedStatement ps = c.prepareStatement(sql)) {
			ps.setString(1, Upload.APP);
			ps.setString(2, Upload.FORM);
			ps.setString(3, documentId);
			ps.setString(4, fileName);
			try (ResultSet rs = ps.executeQuery()) {
				return rs.next() ? rs.getBytes(1) : null;
			}
		}
	}

	/** Deletes the Orbeon document (data, index rows, attachments) in one transaction. */
	public void purge(String documentId) throws SQLException {
		String ids = "(SELECT id FROM orbeon_form_data WHERE app = ? AND form = ? AND document_id = ?)";
		String[] sqls = {
				"DELETE FROM orbeon_i_control_text WHERE data_id IN " + ids,
				"DELETE FROM orbeon_i_current WHERE data_id IN " + ids,
				"DELETE FROM orbeon_form_data_attach WHERE app = ? AND form = ? AND document_id = ?",
				"DELETE FROM orbeon_form_data WHERE app = ? AND form = ? AND document_id = ?",
		};
		try (Connection c = dataSource.getConnection()) {
			c.setAutoCommit(false);
			try {
				for (String sql : sqls) {
					try (PreparedStatement ps = c.prepareStatement(sql)) {
						ps.setString(1, Upload.APP);
						ps.setString(2, Upload.FORM);
						ps.setString(3, documentId);
						ps.executeUpdate();
					}
				}
				c.commit();
			} catch (SQLException e) {
				c.rollback();
				throw e;
			}
		}
	}
}
