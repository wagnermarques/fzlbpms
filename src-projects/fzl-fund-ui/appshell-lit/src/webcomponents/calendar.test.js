// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  addDays,
  addMonths,
  buildMonthMatrix,
  computeDayColumnLayout,
  computeWeekSpanTracks,
  diffDays,
  formatLocalDateKey,
  getItemDateSpan,
  getVisibleDays,
  parseCalendarDateTime,
  parseLocalDateKey,
  startOfWeek,
} from '@fzl/webcomponents-lit/calendar';
import '@fzl/webcomponents-lit/mini-calendar';
import { FzlCalendarController } from '@fzl/webcomponents-lit/controllers';
import { FzlMemoryStore } from '@fzl/core';

describe('calendar-date utilities', () => {
  it('parses YYYY-MM-DD in local time without UTC timezone drift and rejects invalid dates', () => {
    const valid = parseLocalDateKey('2026-12-04');
    expect(valid).not.toBeNull();
    expect(valid.getFullYear()).toBe(2026);
    expect(valid.getMonth()).toBe(11);
    expect(valid.getDate()).toBe(4);
    expect(formatLocalDateKey(valid)).toBe('2026-12-04');

    expect(parseLocalDateKey('2026-02-30')).toBeNull();
    expect(parseLocalDateKey('invalid')).toBeNull();
  });

  it('parses date-only and local datetime strings accurately', () => {
    const dateOnly = parseCalendarDateTime('2026-12-04');
    expect(dateOnly?.dateOnly).toBe(true);
    expect(dateOnly?.dateKey).toBe('2026-12-04');
    expect(dateOnly?.minutes).toBe(0);

    const localDt = parseCalendarDateTime('2026-12-04T14:35');
    expect(localDt?.dateOnly).toBe(false);
    expect(localDt?.dateKey).toBe('2026-12-04');
    expect(localDt?.minutes).toBe(14 * 60 + 35);
  });

  it('handles addDays, addMonths month-end clamping, diffDays, and startOfWeek', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29'); // leap year
    expect(diffDays('2026-12-01', '2026-12-05')).toBe(4);

    // 2026-12-04 is Friday (day 5)
    expect(startOfWeek('2026-12-04', 0)).toBe('2026-11-29'); // Sunday start
    expect(startOfWeek('2026-12-04', 1)).toBe('2026-11-30'); // Monday start
  });

  it('builds 6x7 month matrix and computes visible ranges across all 6 view modes', () => {
    const matrix = buildMonthMatrix(2026, 11, 0);
    expect(matrix.length).toBe(6);
    expect(matrix.every((row) => row.length === 7)).toBe(true);

    expect(getVisibleDays('2026-12-04', 'day', 0).days).toEqual(['2026-12-04']);
    expect(getVisibleDays('2026-12-04', '3day', 0).days).toEqual([
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(getVisibleDays('2026-12-04', 'week', 0).days.length).toBe(7);
    expect(getVisibleDays('2026-12-04', 'workweek', 0).days).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(getVisibleDays('2026-12-04', 'month', 0).days.length).toBe(42);
    expect(getVisibleDays('2026-12-04', 'agenda', 0).days.length).toBe(30);
  });

  it('treats exclusive next-day midnight end on timed events as ending cleanly on the same day', () => {
    const span = getItemDateSpan({
      id: 'late',
      kind: 'event',
      title: 'Late Shift',
      start: '2026-12-04T22:00',
      end: '2026-12-05T00:00',
    });
    expect(span?.startKey).toBe('2026-12-04');
    expect(span?.endKey).toBe('2026-12-04');
  });
});

describe('calendar-layout algorithms', () => {
  it('assigns non-overlapping columns and expands free right columns for overlapping clusters', () => {
    const items = [
      { id: 'a', kind: 'event', title: 'A', start: '2026-12-04T09:00', end: '2026-12-04T12:00' },
      { id: 'b', kind: 'event', title: 'B', start: '2026-12-04T09:30', end: '2026-12-04T10:30' },
      { id: 'c', kind: 'event', title: 'C', start: '2026-12-04T10:00', end: '2026-12-04T11:30' },
      { id: 'd', kind: 'task', title: 'D (after B)', start: '2026-12-04T11:00', end: '2026-12-04T12:00' },
      { id: 'e', kind: 'event', title: 'Solo Afternoon', start: '2026-12-04T15:00', end: '2026-12-04T16:00' },
    ];

    const blocks = computeDayColumnLayout(items, '2026-12-04');
    expect(blocks.length).toBe(5);

    const byId = new Map(blocks.map((b) => [b.item.id, b]));
    expect(byId.get('a').totalCols).toBe(3);
    expect(byId.get('a').colIndex).toBe(0);
    expect(byId.get('b').colIndex).toBe(1);
    expect(byId.get('c').colIndex).toBe(2);
    // D starts at 11:00 (after B ended at 10:30), reuses col 1!
    expect(byId.get('d').colIndex).toBe(1);
    expect(byId.get('d').totalCols).toBe(3);
    // E is in its own cluster with totalCols = 1 and colSpan = 1
    expect(byId.get('e').totalCols).toBe(1);
    expect(byId.get('e').colSpan).toBe(1);
    expect(byId.get('e').topPct).toBeCloseTo((15 * 60 / 1440) * 100, 4);
  });

  it('clamps cross-midnight events across consecutive days', () => {
    const items = [
      { id: 'night', kind: 'event', title: 'Overnight Deploy', start: '2026-12-04T22:00', end: '2026-12-05T02:00' },
    ];
    const day1 = computeDayColumnLayout(items, '2026-12-04');
    const day2 = computeDayColumnLayout(items, '2026-12-05');

    expect(day1.length).toBe(1);
    expect(day1[0].startMinute).toBe(22 * 60);
    expect(day1[0].endMinute).toBe(1440);
    expect(day1[0].continuesAfter).toBe(true);

    expect(day2.length).toBe(1);
    expect(day2[0].startMinute).toBe(0);
    expect(day2[0].endMinute).toBe(120);
    expect(day2[0].continuesBefore).toBe(true);
  });

  it('packs multi-day spans and counts per day in computeWeekSpanTracks', () => {
    const weekDays = [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ];
    const items = [
      { id: 's1', kind: 'event', title: 'Sprint', start: '2026-12-01', end: '2026-12-03', allDay: true },
      { id: 's2', kind: 'task', title: 'Due Thu', start: '2026-12-03', completed: false },
      { id: 's3', kind: 'event', title: 'Fri Only', start: '2026-12-04', allDay: true },
    ];

    const layout = computeWeekSpanTracks(items, weekDays);
    // s1 occupies cols 1..3 on track 0; s3 (col 4) packs onto track 0; s2 (col 3) moves to track 1
    expect(layout.tracks.length).toBe(2);
    expect(layout.tracks[0].map((s) => s.item.id)).toEqual(['s1', 's3']);
    expect(layout.tracks[1].map((s) => s.item.id)).toEqual(['s2']);
    expect(layout.dayCounts[3]).toBe(2);
  });
});

describe('FzlCalendarController + FzlMemoryStore reactivity', () => {
  it('observes FzlStore mutations, filters sources/kind/search, extracts backlog, and toggles tasks', () => {
    const store = new FzlMemoryStore({
      data: [
        { id: 'e1', kind: 'event', title: 'Kickoff Meeting', start: '2026-12-04T09:00', end: '2026-12-04T10:00', calendarId: 'meetings' },
        { id: 't1', kind: 'task', title: 'Write release notes', start: '2026-12-04', calendarId: 'work', completed: false, priority: 'high' },
        { id: 't2', kind: 'task', title: 'Backlog Audit', calendarId: 'work', completed: false, priority: 'urgent' },
      ],
    });

    const onUpdate = vi.fn();
    const ctrl = new FzlCalendarController(null, { view: 'week', anchorDate: '2026-12-04', store });
    const unsub = ctrl.subscribe(onUpdate);

    expect(ctrl.getUnscheduledTasks().map((t) => t.id)).toEqual(['t2']);
    expect(ctrl.getDateIndicators()['2026-12-04']).toEqual({ events: 1, tasks: 1, pendingTasks: 1 });

    // Store add triggers reactive update
    store.add({ id: 't3', kind: 'task', title: 'Follow-up Backlog', calendarId: 'personal', completed: false, priority: 'low' });
    expect(onUpdate).toHaveBeenCalled();
    expect(ctrl.getUnscheduledTasks().map((t) => t.id)).toEqual(['t2', 't3']);

    // Toggle task completion persists back into FzlStore
    const toggled = ctrl.toggleTaskCompletion('t1');
    expect(toggled?.completed).toBe(true);
    expect(store.get('t1')?.completed).toBe(true);
    expect(ctrl.getDateIndicators()['2026-12-04'].pendingTasks).toBe(0);

    // Filter by kind and search
    ctrl.setKindFilter('event');
    expect(ctrl.getFilteredItems().length).toBe(1);
    ctrl.setKindFilter('all');
    ctrl.setSearchQuery('Kickoff');
    expect(ctrl.getFilteredItems().map((i) => i.id)).toEqual(['e1']);

    ctrl.setSearchQuery('');
    ctrl.toggleSource('meetings');
    expect(ctrl.getFilteredItems().some((i) => i.id === 'e1')).toBe(false);

    unsub();
  });
});

describe('<fzl-mini-calendar>', () => {
  let mini;

  beforeEach(async () => {
    mini = document.createElement('fzl-mini-calendar');
    mini.value = '2026-12-04';
    mini.indicators = { '2026-12-04': { events: 2, tasks: 1, pendingTasks: 1 } };
    document.body.appendChild(mini);
    await mini.updateComplete;
  });

  afterEach(() => {
    mini?.remove();
  });

  it('renders 42 grid cells, dots, and emits fzl-mini-calendar-select on click & ArrowRight', async () => {
    const cells = mini.shadowRoot.querySelectorAll('button.day-cell');
    expect(cells.length).toBe(42);

    const activeCell = mini.shadowRoot.querySelector('button.day-cell[data-date="2026-12-04"]');
    expect(activeCell?.classList.contains('selected')).toBe(true);
    expect(activeCell?.querySelectorAll('.dot').length).toBe(2);

    const selectedDates = [];
    mini.addEventListener('fzl-mini-calendar-select', (e) => selectedDates.push(e.detail.date));

    const targetCell = mini.shadowRoot.querySelector('button.day-cell[data-date="2026-12-10"]');
    targetCell.click();
    await mini.updateComplete;
    expect(mini.value).toBe('2026-12-10');

    targetCell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await mini.updateComplete;
    expect(selectedDates).toEqual(['2026-12-10', '2026-12-11']);
  });
});

describe('<fzl-calendar>', () => {
  let cal;
  let originalLang;

  beforeEach(async () => {
    originalLang = document.documentElement.lang;
    document.documentElement.lang = 'pt-BR';

    cal = document.createElement('fzl-calendar');
    cal.date = '2026-12-04';
    cal.view = 'week';
    cal.items = [
      {
        id: 'e-morning',
        kind: 'event',
        title: 'Weekly Review',
        start: '2026-12-04T09:00',
        end: '2026-12-04T10:00',
        calendarId: 'meetings',
        location: 'Room A',
      },
      {
        id: 'e-overlap',
        kind: 'event',
        title: 'Client Call',
        start: '2026-12-04T09:30',
        end: '2026-12-04T10:30',
        calendarId: 'work',
      },
      {
        id: 't-due',
        kind: 'task',
        title: 'Submit Report',
        start: '2026-12-04',
        calendarId: 'deadlines',
        completed: false,
        priority: 'high',
      },
      {
        id: 't-backlog',
        kind: 'task',
        title: 'Backlog Task',
        calendarId: 'work',
        completed: false,
        priority: 'medium',
      },
    ];
    document.body.appendChild(cal);
    await cal.updateComplete;
  });

  afterEach(() => {
    cal?.remove();
    document.documentElement.lang = originalLang;
  });

  it('registers custom elements and switches between Week, Day, Month, and Agenda views', async () => {
    expect(customElements.get('fzl-calendar')).toBeDefined();
    expect(customElements.get('fzl-mini-calendar')).toBeDefined();

    // Initial week view shows 7 day columns and timed overlapping items side by side
    expect(cal.shadowRoot.querySelectorAll('.tg-day-col').length).toBe(7);
    const timed = cal.shadowRoot.querySelectorAll('.timed-item');
    expect(timed.length).toBe(2);

    // Switch to Day view
    cal.shadowRoot.querySelector('button.view-btn[data-view="day"]').click();
    await cal.updateComplete;
    expect(cal.view).toBe('day');
    expect(cal.shadowRoot.querySelectorAll('.tg-day-col').length).toBe(1);

    // Switch to Month view
    cal.shadowRoot.querySelector('button.view-btn[data-view="month"]').click();
    await cal.updateComplete;
    expect(cal.view).toBe('month');
    expect(cal.shadowRoot.querySelectorAll('.month-day-bg').length).toBe(42);

    // Switch to Agenda view
    cal.shadowRoot.querySelector('button.view-btn[data-view="agenda"]').click();
    await cal.updateComplete;
    expect(cal.view).toBe('agenda');
    expect(cal.shadowRoot.querySelectorAll('.agenda-item-row').length).toBe(3);
  });

  it('toggles task completion via checkbox, renders Unscheduled Tasks backlog, and saves new item via Quick Dialog', async () => {
    const toggledEvents = [];
    cal.addEventListener('fzl-calendar-task-toggle', (e) => toggledEvents.push(e.detail));

    // Toggle due task in all-day strip
    const duePillCheckbox = cal.shadowRoot.querySelector('.allday-row input[type="checkbox"]');
    expect(duePillCheckbox).not.toBeNull();
    duePillCheckbox.click();
    await cal.updateComplete;
    expect(toggledEvents.length).toBe(1);
    expect(toggledEvents[0].completed).toBe(true);

    // Backlog sidebar displays unscheduled task
    const backlogCards = cal.shadowRoot.querySelectorAll('[data-section="unscheduled-tasks"] .backlog-card');
    expect(backlogCards.length).toBe(1);
    expect(backlogCards[0].textContent).toContain('Backlog Task');

    // Open Quick Create dialog via "+ Criar" button and submit new task
    const saved = [];
    cal.addEventListener('fzl-calendar-item-save', (e) => saved.push(e.detail));

    cal.shadowRoot.querySelector('button[data-action="create"]').click();
    await cal.updateComplete;

    const titleInput = cal.shadowRoot.querySelector('input[name="title"]');
    expect(titleInput).not.toBeNull();
    titleInput.value = 'New Timeboxed Task';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    const kindSelect = cal.shadowRoot.querySelector('select[name="kind"]');
    kindSelect.value = 'task';
    kindSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await cal.updateComplete;

    cal.shadowRoot.querySelector('form.form-grid').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true })
    );
    await cal.updateComplete;

    expect(saved.length).toBe(1);
    expect(saved[0].isNew).toBe(true);
    expect(saved[0].item.title).toBe('New Timeboxed Task');
    expect(cal.controller.allItems.length).toBe(5);
  });

  it('allows host apps to preventDefault on fzl-calendar-create-request to suppress built-in Quick Dialog', async () => {
    cal.addEventListener('fzl-calendar-create-request', (e) => {
      e.preventDefault();
    });

    cal.shadowRoot.querySelector('button[data-action="create"]').click();
    await cal.updateComplete;

    expect(cal.shadowRoot.querySelector('input[name="title"]')).toBeNull();
  });

  it('opens Quick-View popover on item click and responds to i18n locale changes', async () => {
    const firstBlock = cal.shadowRoot.querySelector('[data-item-id="e-morning"]');
    firstBlock.click();
    await cal.updateComplete;

    const popover = cal.shadowRoot.querySelector('[part="popover"]');
    expect(popover?.textContent).toContain('Weekly Review');
    expect(popover?.textContent).toContain('Room A');

    // Switch document locale to en-US
    document.documentElement.lang = 'en-US';
    window.dispatchEvent(new CustomEvent('fzl:locale-change', { detail: { locale: 'en-US' } }));
    await cal.updateComplete;

    expect(cal.shadowRoot.querySelector('.toolbar')?.textContent).toContain('Today');
    expect(cal.shadowRoot.querySelector('.toolbar')?.textContent).toContain('Create');
  });
});
