/**
 * @license
 * FZL Software — FzlCalendarController
 * Reactive & Headless Controller for `<fzl-calendar>`, `<fzl-mini-calendar>`,
 * and custom scheduling workspaces (`fzl-tasktodayapp`).
 */
import type { FzlStore } from '@fzl/core';
import {
  addDays,
  addMonths,
  buildMonthMatrix,
  getItemDateSpan,
  getVisibleDays,
  normalizeWeekStart,
  parseLocalDateKey,
  startOfWeek,
  todayDateKey,
  type FzlWeekStartDay,
} from '../components/calendar/calendar-date';
import {
  computeDayColumnLayout,
  computeWeekSpanTracks,
  type WeekSpanLayout,
} from '../components/calendar/calendar-layout';
import {
  DEFAULT_CALENDAR_SOURCES,
  generateCalendarItemId,
  isAllDayOrDateOnlyItem,
  isUnscheduledTask,
  type FzlCalendarDateIndicator,
  type FzlCalendarItem,
  type FzlCalendarKindFilter,
  type FzlCalendarSource,
  type FzlCalendarTimedBlock,
  type FzlCalendarView,
} from '../components/calendar/calendar.types';
import { FzlBaseController, type FzlControllerHost } from './base.controller';

export interface FzlCalendarControllerOptions {
  view?: FzlCalendarView;
  anchorDate?: string;
  firstDayOfWeek?: number;
  locale?: string;
  items?: FzlCalendarItem[];
  store?: FzlStore<FzlCalendarItem> | null;
  sources?: FzlCalendarSource[];
  kindFilter?: FzlCalendarKindFilter;
  showCompletedTasks?: boolean;
  searchQuery?: string;
}

export interface FzlCalendarAgendaGroup {
  dateKey: string;
  items: FzlCalendarItem[];
}

/**
 * Headless / Lit ReactiveController encapsulating calendar view state, visible range computation,
 * `FzlStore` reactive synchronization (`store.observe()`), source/kind/search filtering,
 * Google Calendar–style overlap & multi-day layout computation, and task/event mutations.
 */
export class FzlCalendarController extends FzlBaseController {
  private _store: FzlStore<FzlCalendarItem> | null = null;
  private _storeUnsubscribe: (() => void) | null = null;
  private _rawItems: FzlCalendarItem[] = [];
  private _sources: FzlCalendarSource[] = [...DEFAULT_CALENDAR_SOURCES];
  private _hiddenSourceIds = new Set<string>();

  view: FzlCalendarView = 'week';
  anchorDate: string = todayDateKey();
  firstDayOfWeek: number | undefined = undefined;
  locale = 'pt-BR';
  kindFilter: FzlCalendarKindFilter = 'all';
  showCompletedTasks = true;
  searchQuery = '';

  constructor(host?: FzlControllerHost | null, options: FzlCalendarControllerOptions = {}) {
    super(host);
    if (options.view) this.view = options.view;
    if (options.anchorDate && parseLocalDateKey(options.anchorDate)) {
      this.anchorDate = options.anchorDate;
    }
    if (options.firstDayOfWeek !== undefined) {
      this.firstDayOfWeek = options.firstDayOfWeek;
    }
    if (options.locale) this.locale = options.locale;
    if (options.kindFilter) this.kindFilter = options.kindFilter;
    if (options.showCompletedTasks !== undefined) {
      this.showCompletedTasks = options.showCompletedTasks;
    }
    if (options.searchQuery !== undefined) {
      this.searchQuery = options.searchQuery;
    }
    if (options.sources) {
      this.setSources(options.sources, false);
    }
    if (options.items) {
      this._rawItems = [...options.items];
    }
    if (options.store) {
      this.bindStore(options.store, false);
    }
  }

  get store(): FzlStore<FzlCalendarItem> | null {
    return this._store;
  }

  get sources(): FzlCalendarSource[] {
    return this._sources;
  }

  get hiddenSourceIds(): ReadonlySet<string> {
    return this._hiddenSourceIds;
  }

  get allItems(): FzlCalendarItem[] {
    return this._store ? [...this._store.query()] : [...this._rawItems];
  }

  override hostConnected(): void {
    super.hostConnected();
    if (this._store && !this._storeUnsubscribe) {
      this._storeUnsubscribe = this._store.observe(() => {
        this.notifyChange();
      });
    }
  }

  override hostDisconnected(): void {
    this._storeUnsubscribe?.();
    this._storeUnsubscribe = null;
    super.hostDisconnected();
  }

  bindStore(store: FzlStore<FzlCalendarItem> | null | undefined, notify = true): void {
    this._storeUnsubscribe?.();
    this._storeUnsubscribe = null;
    this._store = store ?? null;
    if (this._store) {
      this._storeUnsubscribe = this._store.observe(() => {
        this.notifyChange();
      });
    }
    if (notify) this.notifyChange();
  }

  setItems(items: FzlCalendarItem[], notify = true): void {
    this._rawItems = Array.isArray(items) ? [...items] : [];
    if (notify) this.notifyChange();
  }

  setSources(sources: FzlCalendarSource[], notify = true): void {
    const normalized = Array.isArray(sources) && sources.length > 0 ? [...sources] : [...DEFAULT_CALENDAR_SOURCES];
    this._sources = normalized;
    for (const src of normalized) {
      if (src.visible === false) {
        this._hiddenSourceIds.add(src.id);
      }
    }
    if (notify) this.notifyChange();
  }

  setLocale(locale: string, notify = true): void {
    if (locale && locale !== this.locale) {
      this.locale = locale;
      if (notify) this.notifyChange();
    }
  }

  setView(view: FzlCalendarView): void {
    if (this.view === view) return;
    this.view = view;
    this.notifyChange();
  }

  goToDate(dateKey: string): void {
    if (!parseLocalDateKey(dateKey)) return;
    this.anchorDate = dateKey;
    this.notifyChange();
  }

  today(): void {
    this.goToDate(todayDateKey());
  }

  prev(): void {
    this.anchorDate = this._stepAnchor(-1);
    this.notifyChange();
  }

  next(): void {
    this.anchorDate = this._stepAnchor(1);
    this.notifyChange();
  }

  private _stepAnchor(dir: -1 | 1): string {
    switch (this.view) {
      case 'day':
        return addDays(this.anchorDate, dir);
      case '3day':
        return addDays(this.anchorDate, dir * 3);
      case 'month':
        return addMonths(this.anchorDate, dir);
      case 'week':
      case 'workweek':
      case 'agenda':
      default:
        return addDays(this.anchorDate, dir * 7);
    }
  }

  isSourceVisible(sourceId?: string): boolean {
    if (!sourceId) return true;
    return !this._hiddenSourceIds.has(sourceId);
  }

  toggleSource(sourceId: string): boolean {
    if (this._hiddenSourceIds.has(sourceId)) {
      this._hiddenSourceIds.delete(sourceId);
    } else {
      this._hiddenSourceIds.add(sourceId);
    }
    this.notifyChange();
    return this.isSourceVisible(sourceId);
  }

  setKindFilter(kindFilter: FzlCalendarKindFilter): void {
    this.kindFilter = kindFilter;
    this.notifyChange();
  }

  setShowCompletedTasks(show: boolean): void {
    this.showCompletedTasks = show;
    this.notifyChange();
  }

  setSearchQuery(query: string): void {
    this.searchQuery = query ?? '';
    this.notifyChange();
  }

  getEffectiveWeekStart(): FzlWeekStartDay {
    return normalizeWeekStart(this.firstDayOfWeek, this.locale);
  }

  getVisibleDaysInfo(): { days: string[]; rangeStart: string; rangeEnd: string } {
    return getVisibleDays(this.anchorDate, this.view, this.getEffectiveWeekStart());
  }

  protected passesFilters(item: FzlCalendarItem): boolean {
    if (this.kindFilter !== 'all' && item.kind !== this.kindFilter) {
      return false;
    }
    if (item.calendarId && this._hiddenSourceIds.has(item.calendarId)) {
      return false;
    }
    if (!this.showCompletedTasks && item.kind === 'task' && item.completed) {
      return false;
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      const haystack = [
        item.title,
        item.description,
        item.location,
        ...(item.tags ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }

  getFilteredItems(): FzlCalendarItem[] {
    return this.allItems.filter((item) => this.passesFilters(item));
  }

  getUnscheduledTasks(): FzlCalendarItem[] {
    const priorityRank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    return this.getFilteredItems()
      .filter((item) => isUnscheduledTask(item))
      .sort((a, b) => {
        const doneA = a.completed ? 1 : 0;
        const doneB = b.completed ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        const pA = priorityRank[a.priority ?? 'medium'] ?? 2;
        const pB = priorityRank[b.priority ?? 'medium'] ?? 2;
        if (pA !== pB) return pA - pB;
        return a.title.localeCompare(b.title);
      });
  }

  getAllDayHeaderItems(weekDays: string[]): WeekSpanLayout {
    const allDayItems = this.getFilteredItems().filter((item) => isAllDayOrDateOnlyItem(item));
    return computeWeekSpanTracks(allDayItems, weekDays);
  }

  getDayTimedBlocks(dayKey: string): FzlCalendarTimedBlock[] {
    return computeDayColumnLayout(this.getFilteredItems(), dayKey);
  }

  getMonthMatrix(): string[][] {
    const anchor = parseLocalDateKey(this.anchorDate) ?? parseLocalDateKey(todayDateKey())!;
    return buildMonthMatrix(anchor.getFullYear(), anchor.getMonth(), this.getEffectiveWeekStart());
  }

  getMonthWeekTracks(weekDays: string[]): WeekSpanLayout {
    const scheduled = this.getFilteredItems().filter((item) => !isUnscheduledTask(item));
    return computeWeekSpanTracks(scheduled, weekDays);
  }

  getAgendaGroups(): FzlCalendarAgendaGroup[] {
    const { days, rangeStart, rangeEnd } = this.getVisibleDaysInfo();
    const byDay = new Map<string, FzlCalendarItem[]>();
    days.forEach((d) => byDay.set(d, []));

    for (const item of this.getFilteredItems()) {
      if (isUnscheduledTask(item)) continue;
      const span = getItemDateSpan(item);
      if (!span) continue;
      if (span.endKey < rangeStart || span.startKey > rangeEnd) continue;

      for (const dayKey of days) {
        if (dayKey >= span.startKey && dayKey <= span.endKey) {
          byDay.get(dayKey)?.push(item);
        }
      }
    }

    const groups: FzlCalendarAgendaGroup[] = [];
    for (const dayKey of days) {
      const list = byDay.get(dayKey) ?? [];
      if (list.length === 0) continue;
      list.sort((a, b) => {
        const allDayA = isAllDayOrDateOnlyItem(a) ? 0 : 1;
        const allDayB = isAllDayOrDateOnlyItem(b) ? 0 : 1;
        if (allDayA !== allDayB) return allDayA - allDayB;
        return String(a.start ?? '').localeCompare(String(b.start ?? ''));
      });
      groups.push({ dateKey: dayKey, items: list });
    }
    return groups;
  }

  getDateIndicators(): Record<string, FzlCalendarDateIndicator> {
    const map: Record<string, FzlCalendarDateIndicator> = {};
    for (const item of this.getFilteredItems()) {
      if (isUnscheduledTask(item)) continue;
      const span = getItemDateSpan(item);
      if (!span) continue;

      let cursor = span.startKey;
      // Guard against runaway multi-year spans in mini-calendar indicators
      for (let guard = 0; guard < 90 && cursor <= span.endKey; guard++) {
        const entry = map[cursor] ?? { events: 0, tasks: 0, pendingTasks: 0 };
        if (item.kind === 'task') {
          entry.tasks++;
          if (!item.completed) entry.pendingTasks++;
        } else {
          entry.events++;
        }
        map[cursor] = entry;
        cursor = addDays(cursor, 1);
      }
    }
    return map;
  }

  getItemById(id: string): FzlCalendarItem | undefined {
    if (this._store) {
      return this._store.get(id);
    }
    return this._rawItems.find((item) => item.id === id);
  }

  toggleTaskCompletion(id: string): FzlCalendarItem | null {
    const existing = this.getItemById(id);
    if (!existing || existing.kind !== 'task') return null;

    const completed = !existing.completed;
    const updated: FzlCalendarItem = {
      ...existing,
      completed,
      status: completed ? 'done' : existing.status === 'done' ? 'todo' : existing.status,
    };

    if (this._store) {
      this._store.put(updated);
    } else {
      this._rawItems = this._rawItems.map((item) => (item.id === id ? updated : item));
      this.notifyChange();
    }
    return updated;
  }

  upsertItem(input: Partial<FzlCalendarItem> & { title: string; kind: 'event' | 'task' }): {
    item: FzlCalendarItem;
    isNew: boolean;
  } {
    const id = input.id?.trim() || generateCalendarItemId(input.kind);
    const existing = this.getItemById(id);
    const isNew = !existing;
    const next: FzlCalendarItem = {
      ...(existing ?? {}),
      ...input,
      id,
      title: input.title.trim(),
    };

    if (this._store) {
      this._store.put(next);
    } else if (existing) {
      this._rawItems = this._rawItems.map((item) => (item.id === id ? next : item));
      this.notifyChange();
    } else {
      this._rawItems = [...this._rawItems, next];
      this.notifyChange();
    }

    return { item: next, isNew };
  }

  deleteItem(id: string): FzlCalendarItem | null {
    const existing = this.getItemById(id);
    if (!existing) return null;

    if (this._store) {
      this._store.remove(id);
    } else {
      this._rawItems = this._rawItems.filter((item) => item.id !== id);
      this.notifyChange();
    }
    return existing;
  }

  getStartOfWeekFor(dateKey: string): string {
    return startOfWeek(dateKey, this.getEffectiveWeekStart());
  }
}
