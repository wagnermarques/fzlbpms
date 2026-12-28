/**
 * DST-safe local date/time utilities and Intl formatters for `@fzl/webcomponents-lit` calendar modules.
 *
 * IMPORTANT: Date-only strings (`YYYY-MM-DD`) and local datetime strings (`YYYY-MM-DDTHH:mm`)
 * are ALWAYS parsed into local wall-clock `Date` instances rather than via `new Date('YYYY-MM-DD')`
 * to prevent UTC midnight timezone shift bugs (off-by-one days in Americas/Europe timezones).
 */
import type { FzlCalendarItem, FzlCalendarView } from './calendar.types';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const MS_PER_DAY = 86_400_000;

export type FzlWeekStartDay = 0 | 1 | 6;

export interface ParsedCalendarDateTime {
  date: Date;
  dateKey: string;
  dateOnly: boolean;
  minutes: number;
}

export interface ItemDateSpan {
  startKey: string;
  endKey: string;
  startDate: Date;
  endDate: Date;
  allDay: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a `Date` into local `YYYY-MM-DD`.
 */
export function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Returns today's local `YYYY-MM-DD` date key.
 */
export function todayDateKey(now: Date = new Date()): string {
  return formatLocalDateKey(now);
}

/**
 * Parses `YYYY-MM-DD` into local midnight (`00:00:00.000`).
 * Returns `null` for invalid format or nonexistent calendar dates (e.g. Feb 30).
 */
export function parseLocalDateKey(dateKey?: string | null): Date | null {
  if (typeof dateKey !== 'string') return null;
  const trimmed = dateKey.trim();
  const match = DATE_ONLY_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/**
 * Parses date-only (`YYYY-MM-DD`), local wall-clock datetime (`YYYY-MM-DDTHH:mm[:ss]`),
 * or timezone-aware ISO datetime strings into local wall-clock parts.
 */
export function parseCalendarDateTime(raw?: string | null): ParsedCalendarDateTime | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const localOnly = parseLocalDateKey(trimmed);
  if (localOnly) {
    return {
      date: localOnly,
      dateKey: trimmed,
      dateOnly: true,
      minutes: 0,
    };
  }

  const localDtMatch = LOCAL_DATETIME_RE.exec(trimmed);
  if (localDtMatch) {
    const year = Number(localDtMatch[1]);
    const month = Number(localDtMatch[2]);
    const day = Number(localDtMatch[3]);
    const hour = Number(localDtMatch[4]);
    const minute = Number(localDtMatch[5]);
    const second = Number(localDtMatch[6] ?? '0');
    const date = new Date(year, month - 1, day, hour, minute, second, 0);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day ||
      hour > 23 ||
      minute > 59 ||
      second > 59
    ) {
      return null;
    }
    return {
      date,
      dateKey: formatLocalDateKey(date),
      dateOnly: false,
      minutes: hour * 60 + minute,
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return {
    date: parsed,
    dateKey: formatLocalDateKey(parsed),
    dateOnly: false,
    minutes: parsed.getHours() * 60 + parsed.getMinutes(),
  };
}

/**
 * Formats a `Date` as local `YYYY-MM-DDTHH:mm`.
 */
export function formatLocalDateTime(date: Date): string {
  return `${formatLocalDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Adds `delta` calendar days to `dateKey` cleanly without DST drift.
 */
export function addDays(dateKey: string, delta: number): string {
  const base = parseLocalDateKey(dateKey) ?? parseLocalDateKey(todayDateKey())!;
  const noon = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta, 12, 0, 0, 0);
  return formatLocalDateKey(noon);
}

/**
 * Adds `delta` calendar months to `dateKey`, clamping end-of-month days (e.g. Jan 31 + 1m -> Feb 28/29).
 */
export function addMonths(dateKey: string, delta: number): string {
  const base = parseLocalDateKey(dateKey) ?? parseLocalDateKey(todayDateKey())!;
  const targetYear = base.getFullYear();
  const targetMonth = base.getMonth() + delta;
  const firstOfTarget = new Date(targetYear, targetMonth, 1, 12, 0, 0, 0);
  const daysInTargetMonth = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
    12,
    0,
    0,
    0
  ).getDate();
  const clampedDay = Math.min(base.getDate(), daysInTargetMonth);
  const resolved = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), clampedDay, 12, 0, 0, 0);
  return formatLocalDateKey(resolved);
}

/**
 * Whole calendar day difference (`endKey - startKey`), DST-safe via UTC noon subtraction.
 */
export function diffDays(startKey: string, endKey: string): number {
  const a = parseLocalDateKey(startKey);
  const b = parseLocalDateKey(endKey);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / MS_PER_DAY);
}

/**
 * Returns default week start weekday (`0` = Sunday, `1` = Monday) for a BCP-47 locale.
 */
export function getDefaultWeekStart(locale: string): FzlWeekStartDay {
  const lower = String(locale || 'pt-BR').toLowerCase();
  if (lower.startsWith('pt') || lower.startsWith('en-us') || lower === 'en') {
    return 0;
  }
  return 1;
}

/**
 * Normalizes an arbitrary week-start number into supported `0 | 1 | 6`.
 */
export function normalizeWeekStart(
  weekStart: number | undefined | null,
  locale: string
): FzlWeekStartDay {
  if (weekStart === 0 || weekStart === 1 || weekStart === 6) {
    return weekStart;
  }
  return getDefaultWeekStart(locale);
}

/**
 * Returns the first `YYYY-MM-DD` date key of the week containing `dateKey`.
 */
export function startOfWeek(dateKey: string, weekStart: FzlWeekStartDay = 0): string {
  const d = parseLocalDateKey(dateKey) ?? parseLocalDateKey(todayDateKey())!;
  const day = d.getDay();
  const offset = (day - weekStart + 7) % 7;
  return addDays(formatLocalDateKey(d), -offset);
}

/**
 * Builds a fixed 6-week × 7-day month matrix for `(year, monthIndex)` where `monthIndex` is 0..11.
 */
export function buildMonthMatrix(
  year: number,
  monthIndex: number,
  weekStart: FzlWeekStartDay = 0
): string[][] {
  const firstKey = formatLocalDateKey(new Date(year, monthIndex, 1, 12, 0, 0, 0));
  let cursor = startOfWeek(firstKey, weekStart);
  const weeks: string[][] = [];

  for (let w = 0; w < 6; w++) {
    const row: string[] = [];
    for (let d = 0; d < 7; d++) {
      row.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(row);
  }
  return weeks;
}

/**
 * Returns visible `YYYY-MM-DD` days and `[rangeStart, rangeEnd]` bounds for a given view & anchor date.
 */
export function getVisibleDays(
  anchorKey: string,
  view: FzlCalendarView,
  weekStart: FzlWeekStartDay = 0
): { days: string[]; rangeStart: string; rangeEnd: string } {
  const safeAnchor = parseLocalDateKey(anchorKey) ? anchorKey.trim() : todayDateKey();

  if (view === 'day') {
    return { days: [safeAnchor], rangeStart: safeAnchor, rangeEnd: safeAnchor };
  }

  if (view === '3day') {
    const days = [safeAnchor, addDays(safeAnchor, 1), addDays(safeAnchor, 2)];
    return { days, rangeStart: days[0], rangeEnd: days[2] };
  }

  if (view === 'workweek') {
    const mon = startOfWeek(safeAnchor, 1);
    const days = [0, 1, 2, 3, 4].map((i) => addDays(mon, i));
    return { days, rangeStart: days[0], rangeEnd: days[4] };
  }

  if (view === 'month') {
    const d = parseLocalDateKey(safeAnchor)!;
    const matrix = buildMonthMatrix(d.getFullYear(), d.getMonth(), weekStart);
    const days = matrix.flat();
    return { days, rangeStart: days[0], rangeEnd: days[days.length - 1] };
  }

  if (view === 'agenda') {
    const days = Array.from({ length: 30 }, (_, i) => addDays(safeAnchor, i));
    return { days, rangeStart: days[0], rangeEnd: days[days.length - 1] };
  }

  // Default: 'week'
  const start = startOfWeek(safeAnchor, weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { days, rangeStart: days[0], rangeEnd: days[6] };
}

/**
 * Computes effective start/end `Date` bounds and inclusive `[startKey, endKey]` date range for an item.
 */
export function getItemDateSpan(item: FzlCalendarItem): ItemDateSpan | null {
  if (item.kind === 'task' && (!item.start || !item.start.trim())) {
    return null;
  }

  const parsedStart = parseCalendarDateTime(item.start);
  if (!parsedStart) return null;

  const allDay = Boolean(item.allDay) || parsedStart.dateOnly;
  const parsedEnd = parseCalendarDateTime(item.end);

  if (allDay) {
    const startKey = parsedStart.dateKey;
    let endKey = startKey;
    if (parsedEnd) {
      if (!parsedEnd.dateOnly && parsedEnd.minutes === 0 && parsedEnd.dateKey > startKey) {
        // Treat exclusive midnight (e.g. 2026-12-05T00:00) as ending the day before.
        endKey = addDays(parsedEnd.dateKey, -1);
      } else {
        endKey = parsedEnd.dateKey;
      }
      if (endKey < startKey) endKey = startKey;
    }

    const startDate = parseLocalDateKey(startKey)!;
    const endLocal = parseLocalDateKey(endKey)!;
    const endDate = new Date(
      endLocal.getFullYear(),
      endLocal.getMonth(),
      endLocal.getDate(),
      23,
      59,
      59,
      999
    );
    return { startKey, endKey, startDate, endDate, allDay: true };
  }

  const startDate = parsedStart.date;
  let endDate: Date;
  if (parsedEnd && parsedEnd.date.getTime() > startDate.getTime()) {
    endDate = parsedEnd.date;
  } else {
    const fallbackMinutes =
      typeof item.estimatedMinutes === 'number' && item.estimatedMinutes > 0
        ? item.estimatedMinutes
        : item.kind === 'task'
          ? 30
          : 60;
    endDate = new Date(startDate.getTime() + fallbackMinutes * 60_000);
  }

  const startKey = parsedStart.dateKey;
  let endKey = formatLocalDateKey(endDate);
  if (
    endKey > startKey &&
    endDate.getHours() === 0 &&
    endDate.getMinutes() === 0 &&
    endDate.getSeconds() === 0
  ) {
    endKey = addDays(endKey, -1);
  }

  return { startKey, endKey, startDate, endDate, allDay: false };
}

/**
 * Formats an integer hour (`0..23`) for the time-grid gutter.
 */
export function formatTimeLabel(hour: number, locale: string, use24h?: boolean): string {
  const safeHour = ((hour % 24) + 24) % 24;
  const resolved24h =
    typeof use24h === 'boolean' ? use24h : !String(locale || '').toLowerCase().startsWith('en-us');
  const d = new Date(2026, 0, 1, safeHour, 0, 0, 0);
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: resolved24h ? '2-digit' : 'numeric',
      minute: resolved24h ? '2-digit' : undefined,
      hour12: !resolved24h,
    }).format(d);
  } catch {
    return `${pad2(safeHour)}:00`;
  }
}

/**
 * Formats an item's local start/end clock interval (e.g., `"09:00 – 10:30"`).
 */
export function formatTimeRange(item: FzlCalendarItem, locale: string): string {
  const span = getItemDateSpan(item);
  if (!span || span.allDay) return '';
  const hour12 = String(locale || '').toLowerCase().startsWith('en-us');
  try {
    const fmt = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    });
    return `${fmt.format(span.startDate)} – ${fmt.format(span.endDate)}`;
  } catch {
    return `${pad2(span.startDate.getHours())}:${pad2(span.startDate.getMinutes())} – ${pad2(span.endDate.getHours())}:${pad2(span.endDate.getMinutes())}`;
  }
}

/**
 * Formats a short weekday header (`dom.`, `seg.`, `Mon`, `Tue`).
 */
export function formatWeekdayShort(dateKey: string, locale: string): string {
  const d = parseLocalDateKey(dateKey);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d);
  } catch {
    return ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d.getDay()];
  }
}

/**
 * Formats day header details (`weekday`, `dayNum`, `fullLabel`).
 */
export function formatDayHeader(
  dateKey: string,
  locale: string
): { weekday: string; dayNum: number; fullLabel: string } {
  const d = parseLocalDateKey(dateKey) ?? new Date();
  let fullLabel = dateKey;
  try {
    fullLabel = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    fullLabel = dateKey;
  }
  return {
    weekday: formatWeekdayShort(dateKey, locale),
    dayNum: d.getDate(),
    fullLabel,
  };
}

/**
 * Formats Month + Year title (e.g., `"dezembro de 2026"`).
 */
export function formatMonthYear(year: number, monthIndex: number, locale: string): string {
  const d = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  try {
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d);
  } catch {
    return `${year}-${pad2(monthIndex + 1)}`;
  }
}

/**
 * Formats a toolbar heading for the active view & visible dates.
 */
export function formatRangeTitle(
  anchorKey: string,
  view: FzlCalendarView,
  days: string[],
  locale: string
): string {
  const anchorDate = parseLocalDateKey(anchorKey) ?? new Date();
  if (view === 'month') {
    return formatMonthYear(anchorDate.getFullYear(), anchorDate.getMonth(), locale);
  }

  if (view === 'day') {
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(anchorDate);
    } catch {
      return anchorKey;
    }
  }

  const first = parseLocalDateKey(days[0]);
  const last = parseLocalDateKey(days[days.length - 1]);
  if (!first || !last) {
    return formatMonthYear(anchorDate.getFullYear(), anchorDate.getMonth(), locale);
  }

  try {
    const sameYear = first.getFullYear() === last.getFullYear();
    const sameMonth = sameYear && first.getMonth() === last.getMonth();
    if (sameMonth) {
      const mY = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(first);
      return `${first.getDate()}–${last.getDate()} ${mY}`;
    }
    const fmt = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: sameYear ? undefined : 'numeric',
    });
    const yearSuffix = sameYear ? ` ${last.getFullYear()}` : '';
    return `${fmt.format(first)} – ${fmt.format(last)}${yearSuffix}`;
  } catch {
    return `${days[0]} – ${days[days.length - 1]}`;
  }
}
