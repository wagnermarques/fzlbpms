package fzlbpms.smarthome;

import java.time.ZonedDateTime;
import java.util.BitSet;

/**
 * Pure-Java 5-field Cron expression parser and matcher:
 *   minute (0-59)  hour (0-23)  day-of-month (1-31)  month (1-12)  day-of-week (0-7, 0 and 7 = Sunday)
 *
 * Supports: *, exact values, lists (1,3,5), ranges (9-17), and steps (STAR/15, 8-20/2).
 */
public final class CronExpression {

	private final String raw;
	private final BitSet minutes;
	private final BitSet hours;
	private final BitSet daysOfMonth;
	private final BitSet months;
	private final BitSet daysOfWeek;
	private final boolean domWildcard;
	private final boolean dowWildcard;

	private CronExpression(String raw, BitSet minutes, BitSet hours, BitSet daysOfMonth,
			BitSet months, BitSet daysOfWeek, boolean domWildcard, boolean dowWildcard) {
		this.raw = raw;
		this.minutes = minutes;
		this.hours = hours;
		this.daysOfMonth = daysOfMonth;
		this.months = months;
		this.daysOfWeek = daysOfWeek;
		this.domWildcard = domWildcard;
		this.dowWildcard = dowWildcard;
	}

	public static CronExpression parse(String expression) {
		if (expression == null || expression.isBlank()) {
			throw new IllegalArgumentException("Cron expression cannot be empty.");
		}
		String trimmed = expression.trim();
		String[] parts = trimmed.split("\\s+");
		if (parts.length != 5) {
			throw new IllegalArgumentException(
				"Expected 5 fields (minute hour day-of-month month day-of-week), got " + parts.length + ": " + trimmed);
		}

		BitSet minutes = parseField(parts[0], 0, 59, false);
		BitSet hours = parseField(parts[1], 0, 23, false);
		BitSet daysOfMonth = parseField(parts[2], 1, 31, false);
		BitSet months = parseField(parts[3], 1, 12, false);
		BitSet daysOfWeek = parseField(parts[4], 0, 7, true);

		boolean domWildcard = "*".equals(parts[2]);
		boolean dowWildcard = "*".equals(parts[4]);

		return new CronExpression(trimmed, minutes, hours, daysOfMonth, months, daysOfWeek, domWildcard, dowWildcard);
	}

	public String getRaw() {
		return raw;
	}

	public boolean matches(ZonedDateTime dt) {
		int minute = dt.getMinute();
		int hour = dt.getHour();
		int dom = dt.getDayOfMonth();
		int month = dt.getMonthValue();
		// Java DayOfWeek: MONDAY=1..SUNDAY=7 -> cron: SUNDAY=0, MONDAY=1..SATURDAY=6
		int dow = dt.getDayOfWeek().getValue() % 7;

		if (!minutes.get(minute) || !hours.get(hour) || !months.get(month)) {
			return false;
		}
		boolean domMatch = daysOfMonth.get(dom);
		boolean dowMatch = daysOfWeek.get(dow);
		if (domWildcard && dowWildcard) return true;
		if (domWildcard) return dowMatch;
		if (dowWildcard) return domMatch;
		return domMatch || dowMatch;
	}

	private static BitSet parseField(String field, int min, int max, boolean normalizeSunday) {
		BitSet bits = new BitSet(max + 1);
		String[] segments = field.split(",");
		for (String segment : segments) {
			String part = segment.trim();
			if (part.isEmpty()) {
				throw new IllegalArgumentException("Empty element in cron field: " + field);
			}
			int step = 1;
			int slash = part.indexOf('/');
			if (slash >= 0) {
				String stepStr = part.substring(slash + 1);
				step = parseInt(stepStr, "step");
				if (step <= 0) {
					throw new IllegalArgumentException("Cron step must be positive: " + field);
				}
				part = part.substring(0, slash);
			}

			int start;
			int end;
			if ("*".equals(part)) {
				start = min;
				end = max;
			} else {
				int dash = part.indexOf('-');
				if (dash >= 0) {
					start = parseInt(part.substring(0, dash), "range start");
					end = parseInt(part.substring(dash + 1), "range end");
				} else {
					start = parseInt(part, "value");
					end = (slash >= 0) ? max : start;
				}
			}

			if (start < min || end > max || start > end) {
				throw new IllegalArgumentException(
					"Cron value out of range (" + min + "-" + max + ") in field: " + field);
			}
			for (int v = start; v <= end; v += step) {
				bits.set(normalizeSunday && v == 7 ? 0 : v);
			}
		}
		if (bits.isEmpty()) {
			throw new IllegalArgumentException("Cron field matched no values: " + field);
		}
		return bits;
	}

	private static int parseInt(String s, String label) {
		try {
			return Integer.parseInt(s.trim());
		} catch (NumberFormatException e) {
			throw new IllegalArgumentException("Invalid cron " + label + ": " + s);
		}
	}
}
