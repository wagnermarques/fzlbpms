package fzlbpms.geocodificacao;

import java.nio.file.Paths;

import org.apache.camel.Exchange;
import org.apache.camel.Processor;

/**
 * Removes the column choice side file once the inbox route is done with a file,
 * successfully or not (see {@link ColumnChoice#read}).
 */
public class ColumnChoiceCleanup implements Processor {

	@Override
	public void process(Exchange exchange) throws Exception {
		String path = exchange.getIn().getHeader(Exchange.FILE_PATH, String.class);
		if (path != null) {
			ColumnChoice.discard(Paths.get(path));
		}
	}
}
