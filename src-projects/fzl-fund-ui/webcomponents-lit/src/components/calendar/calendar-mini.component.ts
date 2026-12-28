import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, type FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';
import {
  addDays,
  addMonths,
  buildMonthMatrix,
  formatDayHeader,
  formatLocalDateKey,
  formatMonthYear,
  formatWeekdayShort,
  normalizeWeekStart,
  parseLocalDateKey,
  todayDateKey,
} from './calendar-date';
import type { FzlCalendarDateIndicator } from './calendar.types';

const MINI_LOCALE: FzlLocaleDictionary<{
  prevMonth: string;
  nextMonth: string;
  calendarLabel: string;
  eventsCount: string;
  tasksCount: string;
}> = {
  'pt-BR': {
    prevMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    calendarLabel: 'Mini calendário mensal',
    eventsCount: 'eventos',
    tasksCount: 'tarefas',
  },
  'en-US': {
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    calendarLabel: 'Mini month calendar',
    eventsCount: 'events',
    tasksCount: 'tasks',
  },
  'es-ES': {
    prevMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    calendarLabel: 'Mini calendario mensual',
    eventsCount: 'eventos',
    tasksCount: 'tareas',
  },
};

function parseIndicators(
  raw: string | Record<string, FzlCalendarDateIndicator> | null | undefined
): Record<string, FzlCalendarDateIndicator> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, FzlCalendarDateIndicator>;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return {};
}

const optionalNumberConverter = {
  fromAttribute(value: string | null): number | undefined {
    if (value === null || value.trim() === '') return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  },
};

/**
 * Compact Monthly Navigator Web Component (`<fzl-mini-calendar>`).
 *
 * Used inside `<fzl-calendar>`'s sidebar or standalone as a date picker with
 * event/task indicator dots, locale-aware week starts, and full ARIA grid keyboard navigation.
 *
 * @customElement fzl-mini-calendar
 * @tag fzl-mini-calendar
 *
 * @fires {CustomEvent<{ date: string }>} fzl-mini-calendar-select - Dispatched when a date is clicked or chosen via keyboard
 * @fires {CustomEvent<{ year: number; month: number; monthKey: string }>} fzl-mini-calendar-month-change - Dispatched when navigating between months
 *
 * @csspart container - Outer mini-calendar container
 * @csspart header - Month label and prev/next navigation row
 * @csspart grid - 7-column weekday and day matrix grid
 * @csspart day - Individual day button cell
 */
export class FzlMiniCalendar extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        width: 100%;
        font-family: var(--_fzl-font-family, system-ui, sans-serif);
        color: var(--_fzl-color-text, #0f172a);
        box-sizing: border-box;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      .mini-wrap {
        width: 100%;
        user-select: none;
        background: var(--_fzl-color-surface, #ffffff);
        border: 1px solid var(--_fzl-color-border, #e2e8f0);
        border-radius: var(--_fzl-radius-md, 10px);
        padding: 10px;
      }

      :host([compact]) .mini-wrap {
        padding: 8px;
      }

      .mini-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 8px;
      }

      .month-title {
        font-size: 0.86rem;
        font-weight: 600;
        text-transform: capitalize;
        color: var(--_fzl-color-text, #0f172a);
        padding-inline-start: 4px;
      }

      .nav-group {
        display: inline-flex;
        align-items: center;
        gap: 2px;
      }

      .nav-btn {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: var(--_fzl-color-text-muted, #475569);
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 0.9rem;
        transition: background-color 0.15s ease, color 0.15s ease;
      }

      .nav-btn:hover {
        background: var(--_fzl-color-surface-hover, #f1f5f9);
        color: var(--_fzl-color-text, #0f172a);
      }

      .nav-btn:focus-visible {
        outline: 2px solid var(--_fzl-color-primary, #0284c7);
        outline-offset: 1px;
      }

      .weekdays,
      .week-row {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 2px;
      }

      .weekdays {
        margin-bottom: 4px;
      }

      .weekday {
        text-align: center;
        font-size: 0.7rem;
        font-weight: 600;
        text-transform: uppercase;
        color: var(--_fzl-color-text-muted, #64748b);
        padding: 2px 0;
      }

      .weeks {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .day-cell {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: var(--_fzl-color-text, #0f172a);
        border-radius: 8px;
        min-height: 30px;
        padding: 2px 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-family: inherit;
        font-size: 0.76rem;
        font-weight: 500;
        cursor: pointer;
        position: relative;
        transition: background-color 0.12s ease, border-color 0.12s ease;
      }

      .day-cell:hover {
        background: var(--_fzl-color-surface-hover, #f1f5f9);
      }

      .day-cell:focus-visible {
        outline: 2px solid var(--_fzl-color-primary, #0284c7);
        outline-offset: 1px;
      }

      .day-cell.outside {
        color: var(--_fzl-color-text-muted, #94a3b8);
        opacity: 0.65;
      }

      .day-cell.today .day-num {
        border: 1.5px solid var(--_fzl-color-primary, #0284c7);
        color: var(--_fzl-color-primary, #0284c7);
        font-weight: 700;
      }

      .day-cell.selected {
        background: color-mix(in srgb, var(--_fzl-color-primary, #0284c7) 14%, transparent);
      }

      .day-cell.selected .day-num {
        background: var(--_fzl-color-primary, #0284c7);
        color: #ffffff;
        border-color: var(--_fzl-color-primary, #0284c7);
        font-weight: 700;
      }

      .day-num {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
      }

      .dots {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        min-height: 4px;
      }

      .dot {
        width: 4px;
        height: 4px;
        border-radius: 50%;
      }

      .dot-event {
        background: var(--_fzl-color-primary, #0284c7);
      }

      .dot-task {
        background: #0f766e;
      }

      .dot-task.pending {
        background: #d97706;
      }
    `,
  ];

  private readonly _locale = new FzlLocaleController(this, { dictionary: MINI_LOCALE });

  /** Selected date key in `YYYY-MM-DD` format. */
  @property({ type: String, reflect: true })
  value = todayDateKey();

  /** Displayed month in `YYYY-MM` format; defaults to `value`'s month. */
  @property({ type: String, attribute: 'display-month' })
  displayMonth = '';

  /** First day of week override (`0` = Sun, `1` = Mon, `6` = Sat). */
  @property({ converter: optionalNumberConverter, attribute: 'first-day-of-week' })
  firstDayOfWeek: number | undefined = undefined;

  /** Per-date event/task counters `{ 'YYYY-MM-DD': { events, tasks, pendingTasks } }`. */
  @property({
    converter: { fromAttribute: (val) => parseIndicators(val) },
  })
  indicators: Record<string, FzlCalendarDateIndicator> = {};

  /** Compact padding variant for tight sidebars. */
  @property({ type: Boolean, reflect: true })
  compact = false;

  @state()
  private _viewYear = new Date().getFullYear();

  @state()
  private _viewMonth = new Date().getMonth();

  override connectedCallback(): void {
    super.connectedCallback();
    this._syncMonthFromProps();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('displayMonth') && this.displayMonth) {
      this._applyMonthString(this.displayMonth);
    } else if (changed.has('value') && !changed.has('displayMonth')) {
      const parsed = parseLocalDateKey(this.value);
      if (parsed) {
        this._viewYear = parsed.getFullYear();
        this._viewMonth = parsed.getMonth();
      }
    }
  }

  private _syncMonthFromProps(): void {
    if (this.displayMonth && this._applyMonthString(this.displayMonth)) {
      return;
    }
    const parsed = parseLocalDateKey(this.value) ?? new Date();
    this._viewYear = parsed.getFullYear();
    this._viewMonth = parsed.getMonth();
  }

  private _applyMonthString(monthStr: string): boolean {
    const match = /^(\d{4})-(\d{2})$/.exec(monthStr.trim());
    if (!match) return false;
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    if (m < 0 || m > 11) return false;
    this._viewYear = y;
    this._viewMonth = m;
    return true;
  }

  private _shiftMonth(delta: number): void {
    const first = new Date(this._viewYear, this._viewMonth + delta, 1, 12, 0, 0, 0);
    this._viewYear = first.getFullYear();
    this._viewMonth = first.getMonth();
    const monthKey = `${this._viewYear}-${String(this._viewMonth + 1).padStart(2, '0')}`;
    this.displayMonth = monthKey;
    this.dispatchEvent(
      new CustomEvent('fzl-mini-calendar-month-change', {
        detail: { year: this._viewYear, month: this._viewMonth, monthKey },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _selectDate(dateKey: string): void {
    this.value = dateKey;
    const d = parseLocalDateKey(dateKey);
    if (d) {
      this._viewYear = d.getFullYear();
      this._viewMonth = d.getMonth();
    }
    this.dispatchEvent(
      new CustomEvent('fzl-mini-calendar-select', {
        detail: { date: dateKey },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _onDayKeyDown(e: KeyboardEvent, dateKey: string): void {
    let nextKey: string | null = null;
    if (e.key === 'ArrowRight') nextKey = addDays(dateKey, 1);
    else if (e.key === 'ArrowLeft') nextKey = addDays(dateKey, -1);
    else if (e.key === 'ArrowDown') nextKey = addDays(dateKey, 7);
    else if (e.key === 'ArrowUp') nextKey = addDays(dateKey, -7);
    else if (e.key === 'PageDown') nextKey = addMonths(dateKey, 1);
    else if (e.key === 'PageUp') nextKey = addMonths(dateKey, -1);
    else if (e.key === 'Home') {
      const d = parseLocalDateKey(dateKey)!;
      nextKey = formatLocalDateKey(new Date(d.getFullYear(), d.getMonth(), 1, 12, 0, 0, 0));
    } else if (e.key === 'End') {
      const d = parseLocalDateKey(dateKey)!;
      nextKey = formatLocalDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12, 0, 0, 0));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._selectDate(dateKey);
      return;
    }

    if (!nextKey) return;
    e.preventDefault();
    this._selectDate(nextKey);
    void this.updateComplete.then(() => {
      const target = this.shadowRoot?.querySelector<HTMLButtonElement>(
        `button.day-cell[data-date="${nextKey}"]`
      );
      target?.focus();
    });
  }

  protected override render() {
    const locale = this._locale.locale;
    const weekStart = normalizeWeekStart(this.firstDayOfWeek, locale);
    const weeks = buildMonthMatrix(this._viewYear, this._viewMonth, weekStart);
    const selectedKey = parseLocalDateKey(this.value) ? this.value : todayDateKey();
    const todayKey = todayDateKey();
    const monthTitle = formatMonthYear(this._viewYear, this._viewMonth, locale);
    const headerRow = weeks[0] ?? [];
    const safeIndicators = parseIndicators(this.indicators);

    return html`
      <div
        part="container"
        class="mini-wrap"
        role="application"
        aria-label=${this._locale.t('calendarLabel')}
      >
        <div part="header" class="mini-header">
          <span class="month-title">${monthTitle}</span>
          <div class="nav-group">
            <button
              type="button"
              class="nav-btn"
              aria-label=${this._locale.t('prevMonth')}
              title=${this._locale.t('prevMonth')}
              @click=${() => this._shiftMonth(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              class="nav-btn"
              aria-label=${this._locale.t('nextMonth')}
              title=${this._locale.t('nextMonth')}
              @click=${() => this._shiftMonth(1)}
            >
              ›
            </button>
          </div>
        </div>

        <div part="grid" role="grid" aria-label=${monthTitle}>
          <div class="weekdays" role="row">
            ${headerRow.map(
              (dayKey) => html`
                <div class="weekday" role="columnheader">
                  ${formatWeekdayShort(dayKey, locale).slice(0, 3)}
                </div>
              `
            )}
          </div>

          <div class="weeks">
            ${weeks.map(
              (row) => html`
                <div class="week-row" role="row">
                  ${row.map((dayKey) => {
                    const parsed = parseLocalDateKey(dayKey)!;
                    const inMonth =
                      parsed.getFullYear() === this._viewYear &&
                      parsed.getMonth() === this._viewMonth;
                    const isToday = dayKey === todayKey;
                    const isSelected = dayKey === selectedKey;
                    const ind = safeIndicators[dayKey];
                    const headerMeta = formatDayHeader(dayKey, locale);
                    const summarySuffix =
                      ind && (ind.events > 0 || ind.tasks > 0)
                        ? ` — ${ind.events} ${this._locale.t('eventsCount')}, ${ind.tasks} ${this._locale.t('tasksCount')}`
                        : '';

                    return html`
                      <button
                        type="button"
                        part="day"
                        role="gridcell"
                        class="day-cell ${inMonth ? '' : 'outside'} ${isToday ? 'today' : ''} ${isSelected
                          ? 'selected'
                          : ''}"
                        data-date=${dayKey}
                        tabindex=${isSelected ? '0' : '-1'}
                        aria-selected=${isSelected ? 'true' : 'false'}
                        aria-current=${isToday ? 'date' : nothing}
                        aria-label=${`${headerMeta.fullLabel}${summarySuffix}`}
                        @click=${() => this._selectDate(dayKey)}
                        @keydown=${(e: KeyboardEvent) => this._onDayKeyDown(e, dayKey)}
                      >
                        <span class="day-num">${parsed.getDate()}</span>
                        <span class="dots" aria-hidden="true">
                          ${ind?.events ? html`<span class="dot dot-event"></span>` : nothing}
                          ${ind?.tasks
                            ? html`<span
                                class="dot dot-task ${ind.pendingTasks > 0 ? 'pending' : ''}"
                              ></span>`
                            : nothing}
                        </span>
                      </button>
                    `;
                  })}
                </div>
              `
            )}
          </div>
        </div>
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-mini-calendar')) {
  customElements.define('fzl-mini-calendar', FzlMiniCalendar);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-mini-calendar': FzlMiniCalendar;
  }
}
