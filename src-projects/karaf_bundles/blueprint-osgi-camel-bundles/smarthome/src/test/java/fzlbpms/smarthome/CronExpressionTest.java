package fzlbpms.smarthome;

import static org.junit.Assert.*;

import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import org.junit.Test;

public class CronExpressionTest {

	@Test
	public void matchesDailyTime() {
		CronExpression cron = CronExpression.parse("30 18 * * *");
		assertTrue(cron.matches(ZonedDateTime.of(2026, 12, 28, 18, 30, 0, 0, ZoneId.of("America/Sao_Paulo"))));
		assertFalse(cron.matches(ZonedDateTime.of(2026, 12, 28, 18, 31, 0, 0, ZoneId.of("America/Sao_Paulo"))));
	}

	@Test
	public void matchesWeekdaysAndStepsAndSunday() {
		// 2026-12-28 is Monday (dow=1), 2026-12-27 is Sunday (dow=0/7)
		CronExpression weekdays = CronExpression.parse("*/15 7-9 * * 1-5");
		assertTrue(weekdays.matches(ZonedDateTime.of(2026, 12, 28, 7, 0, 0, 0, ZoneOffset.UTC)));
		assertTrue(weekdays.matches(ZonedDateTime.of(2026, 12, 28, 8, 45, 0, 0, ZoneOffset.UTC)));
		assertFalse(weekdays.matches(ZonedDateTime.of(2026, 12, 27, 7, 0, 0, 0, ZoneOffset.UTC)));

		CronExpression sundaySeven = CronExpression.parse("0 20 * * 7");
		assertTrue(sundaySeven.matches(ZonedDateTime.of(2026, 12, 27, 20, 0, 0, 0, ZoneOffset.UTC)));
		assertFalse(sundaySeven.matches(ZonedDateTime.of(2026, 12, 28, 20, 0, 0, 0, ZoneOffset.UTC)));
	}

	@Test(expected = IllegalArgumentException.class)
	public void rejectsInvalidFieldCount() {
		CronExpression.parse("0 12 * *");
	}

	@Test(expected = IllegalArgumentException.class)
	public void rejectsOutOfRangeHour() {
		CronExpression.parse("0 25 * * *");
	}
}
