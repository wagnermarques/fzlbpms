/**
 * Standardized types and pure helpers for `<fzl-calendar>`, `<fzl-mini-calendar>`,
 * and `FzlCalendarController`.
 */

export type FzlCalendarItemKind = 'event' | 'task';

export type FzlCalendarView = 'day' | '3day' | 'week' | 'workweek' | 'month' | 'agenda';

export type FzlCalendarPriority = 'low' | 'medium' | 'high' | 'urgent';

export type FzlCalendarTaskStatus = 'todo' | 'in-progress' | 'done' | 'cancelled';

export type FzlCalendarKindFilter = 'all' | 'event' | 'task';

/**
 * Logical calendar/category source (color-coded & toggleable in the sidebar).
 */
export interface FzlCalendarSource {
  id: string;
  label: string;
  color: string;
  visible?: boolean;
  kind?: 'event' | 'task' | 'mixed';
  description?: string;
}

/**
 * Unified Calendar Event or Task item.
 *
 * - Events typically define `start` and `end` (or `allDay: true`).
 * - Date-only due tasks use `YYYY-MM-DD` for `start`.
 * - Timeboxed tasks use ISO/local datetime (`YYYY-MM-DDTHH:mm`) for `start`/`end`.
 * - Unscheduled backlog tasks have `kind: 'task'` with empty/omitted `start`.
 */
export interface FzlCalendarItem {
  id: string;
  kind: FzlCalendarItemKind;
  title: string;
  description?: string;
  start?: string;
  end?: string;
  allDay?: boolean;
  calendarId?: string;
  color?: string;
  completed?: boolean;
  priority?: FzlCalendarPriority;
  status?: FzlCalendarTaskStatus;
  estimatedMinutes?: number;
  location?: string;
  meetingUrl?: string;
  attendees?: string[];
  tags?: string[];
  readOnly?: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * Computed visual placement for a timed event or timeboxed task in Day/Week views.
 */
export interface FzlCalendarTimedBlock {
  item: FzlCalendarItem;
  startMinute: number;
  endMinute: number;
  colIndex: number;
  colSpan: number;
  totalCols: number;
  topPct: number;
  heightPct: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

/**
 * Computed horizontal span bar for multi-day or all-day items in Month & Week headers.
 */
export interface FzlCalendarSpanSegment {
  item: FzlCalendarItem;
  startCol: number;
  spanCols: number;
  trackIndex: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

/**
 * Per-day summary counters rendered as indicators in `<fzl-mini-calendar>`.
 */
export interface FzlCalendarDateIndicator {
  events: number;
  tasks: number;
  pendingTasks: number;
}

/**
 * Built-in default calendar sources used when consumers do not supply `sources`.
 */
export const DEFAULT_CALENDAR_SOURCES: FzlCalendarSource[] = [
  { id: 'work', label: 'Trabalho', color: '#0284c7', visible: true, kind: 'mixed' },
  { id: 'meetings', label: 'Reuniões', color: '#7c3aed', visible: true, kind: 'event' },
  { id: 'personal', label: 'Pessoal', color: '#16a34a', visible: true, kind: 'mixed' },
  { id: 'deadlines', label: 'Prazos', color: '#dc2626', visible: true, kind: 'task' },
];

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns `true` when `value` is a strict `YYYY-MM-DD` calendar date without time.
 */
export function isDateOnlyString(value?: string | null): boolean {
  return typeof value === 'string' && DATE_ONLY_PATTERN.test(value.trim());
}

/**
 * Returns `true` when a task has no scheduled `start` date/time (belongs to unscheduled backlog).
 */
export function isUnscheduledTask(item: FzlCalendarItem): boolean {
  return item.kind === 'task' && (!item.start || item.start.trim() === '');
}

/**
 * Returns `true` when the item should be displayed in the All-Day / Due-Today section
 * instead of an hourly grid column.
 */
export function isAllDayOrDateOnlyItem(item: FzlCalendarItem): boolean {
  if (isUnscheduledTask(item)) return false;
  return Boolean(item.allDay) || isDateOnlyString(item.start);
}

/**
 * Resolves the display accent color for a calendar item from `item.color`, its matching source,
 * or kind defaults.
 */
export function resolveItemColor(
  item: Pick<FzlCalendarItem, 'color' | 'calendarId' | 'kind'>,
  sources: FzlCalendarSource[] = DEFAULT_CALENDAR_SOURCES
): string {
  if (item.color && item.color.trim()) {
    return item.color.trim();
  }
  if (item.calendarId) {
    const src = sources.find((s) => s.id === item.calendarId);
    if (src?.color) return src.color;
  }
  return item.kind === 'task' ? '#0f766e' : '#0284c7';
}

/**
 * Parses `items` passed either as an array or JSON string attribute.
 */
export function parseCalendarItems(raw: string | FzlCalendarItem[] | null | undefined): FzlCalendarItem[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is FzlCalendarItem => Boolean(item && typeof item === 'object' && item.id));
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is FzlCalendarItem => Boolean(item && typeof item === 'object' && item.id));
  } catch {
    return [];
  }
}

/**
 * Parses `sources` passed either as an array or JSON string attribute.
 */
export function parseCalendarSources(
  raw: string | FzlCalendarSource[] | null | undefined
): FzlCalendarSource[] {
  if (Array.isArray(raw)) {
    return raw.filter((src): src is FzlCalendarSource => Boolean(src && typeof src === 'object' && src.id));
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((src): src is FzlCalendarSource => Boolean(src && typeof src === 'object' && src.id));
  } catch {
    return [];
  }
}

/**
 * Generates a unique local ID for quick-created calendar items.
 */
export function generateCalendarItemId(kind: FzlCalendarItemKind = 'event'): string {
  const prefix = kind === 'task' ? 'task' : 'evt';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
