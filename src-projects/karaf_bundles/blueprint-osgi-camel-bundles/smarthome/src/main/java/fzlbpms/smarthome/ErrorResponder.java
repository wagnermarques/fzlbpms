package fzlbpms.smarthome;

import org.apache.camel.Exchange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class ErrorResponder {

	private static final Logger LOG = LoggerFactory.getLogger(ErrorResponder.class);

	public void handle(Exchange exchange) {
		Exception ex = exchange.getProperty(Exchange.EXCEPTION_CAUGHT, Exception.class);
		if (ex == null) {
			ex = exchange.getException();
		}

		if (ex instanceof Http.ApiError) {
			Http.sendError(exchange, (Http.ApiError) ex);
			return;
		}

		LOG.error("Internal error in Smart Home bundle: {}",
				ex != null ? ex.getMessage() : "unknown", ex);
		Http.sendError(exchange, Http.serverError(ex != null ? ex.getMessage() : "Internal server error"));
	}
}
