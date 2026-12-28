# Calendário e Agenda de Tarefas (`<fzl-calendar>`)

> **Status:** Ready  
> **Category:** Data Visualization & Task Scheduling (`data`)  
> **Implementations:**
> - Lit: `<fzl-calendar>` (`@fzl/webcomponents-lit/calendar`)
> **Related Controller:** [`FzlCalendarController`](../controllers/calendar.md)

---

## 1. Overview & Purpose

`<fzl-calendar>` is a Google Calendar–style composite scheduling widget designed for `fzl-tasktodayapp` and collaborative FZL applications, unifying **Events** (meetings, multi-day spans, location/meeting URLs) and **Tasks** (checkable due-date tasks, hourly timeboxed blocks, and an Unscheduled Tasks backlog) inside a single responsive workspace:

- **Six Views:** `day`, `3day`, `week`, `workweek`, `month`, and chronological `agenda`.
- **Dual Task Representation:** Date-only due tasks render in the All-Day/Due-Today strip, Month cells, and Agenda timeline with inline completion checkboxes, while timeboxed tasks occupy hourly grid slots alongside meetings.
- **Unscheduled Tasks Backlog Sidebar:** Displays unscheduled tasks sorted by completion & priority (`urgent` -> `low`) with quick completion checkboxes and a one-click **Schedule** trigger.
- **Overlap & Multi-Day Layout Engine:** Sweep-line column partitioning renders overlapping meetings/tasks side by side without collisions, and multi-day spans pack cleanly across horizontal tracks with `+N more` overflow popovers.
- **Data Binding (`FzlStore` or `items`):** Supports reactive `FzlStore` (`store.observe()`) or plain arrays/JSON strings.
- **Overrideable Quick Create/Edit Dialog:** Fires cancelable `fzl-calendar-create-request`, `fzl-calendar-edit-request`, and `fzl-calendar-schedule-request` events so host apps can either use the built-in modal or call `event.preventDefault()` / set `no-quick-dialog` to open their own custom editor.
- **i18n & Theming:** Synchronizes automatically with `FzlLocaleController` (`pt-BR`, `en-US`, `es-ES`), `12h`/`24h` time formats, and `--_fzl-*` design tokens.

---

## 2. Usage Examples

### HTML + Reactive `FzlMemoryStore` (`tasktodayapp`)

```html
<fzl-calendar id="schedule" view="week"></fzl-calendar>

<script type="module">
  import '@fzl/webcomponents-lit/calendar';
  import { FzlMemoryStore } from '@fzl/core';

  const today = new Date().toISOString().slice(0, 10);
  const store = new FzlMemoryStore({
    data: [
      {
        id: 'evt-standup',
        kind: 'event',
        title: 'Daily Standup',
        start: `${today}T09:00`,
        end: `${today}T09:30`,
        calendarId: 'meetings',
        meetingUrl: 'https://meet.example.com/standup',
      },
      {
        id: 'tsk-review',
        kind: 'task',
        title: 'Review PR #42',
        start: `${today}T10:00`,
        end: `${today}T11:00`,
        calendarId: 'work',
        priority: 'high',
        completed: false,
      },
      {
        id: 'tsk-backlog',
        kind: 'task',
        title: 'Prepare sprint retrospective',
        calendarId: 'personal',
        priority: 'medium',
        completed: false,
      },
    ],
  });

  const cal = document.getElementById('schedule');
  cal.store = store;
  cal.addEventListener('fzl-calendar-task-toggle', (e) => {
    console.log('Task toggled:', e.detail.item.title, e.detail.completed);
  });
</script>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-calendar>` — Lit (`@fzl/webcomponents-lit`)

Google Calendar–style Composite Scheduling Widget (`<fzl-calendar>`).

Unifies **Events** (meetings, multi-day spans, location/meeting URLs) and
**Tasks** (checkable due-date tasks, hourly timeboxed blocks, and an Unscheduled Tasks backlog)
for `fzl-tasktodayapp` and any host application.

Supports Day, 3-Day, Week, Work-Week, Month, and Agenda views, overlapping column layout,
multi-day spanning tracks, reactive `FzlStore` binding, i18n (`pt-BR`, `en-US`, `es-ES`),
quick-view popover, and an overrideable Quick Create/Edit dialog.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `view` | `view` | `'day' \| '3day' \| 'week' \| 'workweek' \| 'month' \| 'agenda'` | `'week'` | Active view mode (`'day' \| '3day' \| 'week' \| 'workweek' \| 'month' \| 'agenda'`). |
| `date` | `date` | `string` | - | Anchor date (`YYYY-MM-DD`). Defaults to today. |
| `items` | `items` | `FzlCalendarItem[]` | `[]` | Items array (events and tasks) or JSON string. |
| `sources` | `sources` | `FzlCalendarSource[]` | `[...DEFAULT_CALENDAR_SOURCES]` | Calendar/category sources array or JSON string. |
| `first-day-of-week` | `firstDayOfWeek` | `number \| undefined` | `undefined` | First day of week override (`0` = Sun, `1` = Mon, `6` = Sat). |
| `hour-height` | `hourHeight` | `number` | `48` | Hour row height in pixels for Day/Week time grid. |
| `workday-start` | `workdayStart` | `number` | `8` | Working day start hour (`0..23`) shaded differently from off-hours. |
| `workday-end` | `workdayEnd` | `number` | `18` | Working day end hour (`1..24`). |
| `show-sidebar` | `showSidebar` | `boolean` | `true` | Shows left sidebar with mini-calendar, source filters, and unscheduled tasks. |
| `show-unscheduled-tasks` | `showUnscheduledTasks` | `boolean` | `true` | Shows collapsible Unscheduled Tasks backlog panel inside sidebar. |
| `show-completed-tasks` | `showCompletedTasks` | `boolean` | `true` | Includes completed tasks (`completed: true`) in views & backlog. |
| `kind-filter` | `kindFilter` | `'all' \| 'event' \| 'task'` | `'all'` | Active entity filter (`'all' \| 'event' \| 'task'`). |
| `editable` | `editable` | `boolean` | `true` | Enables interactive create, edit, delete, and task completion actions. |
| `no-quick-dialog` | `noQuickDialog` | `boolean` | `false` | Disables built-in Quick Create/Edit dialog so host apps always handle modals themselves. |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-calendar-item-click` | `CustomEvent<{ item: FzlCalendarItem }>` | Dispatched when clicking an event or task |
| `fzl-calendar-slot-select` | `CustomEvent<{ date: string; start?: string; end?: string; allDay: boolean }>` | Dispatched when clicking an empty slot or month day |
| `fzl-calendar-create-request` | `CustomEvent<{ date?: string; start?: string; end?: string; allDay?: boolean; kind?: 'event' \| 'task' }>` | Cancelable event before opening Quick Create dialog |
| `fzl-calendar-edit-request` | `CustomEvent<{ item: FzlCalendarItem }>` | Cancelable event before opening Quick Edit dialog |
| `fzl-calendar-schedule-request` | `CustomEvent<{ item: FzlCalendarItem; date: string }>` | Cancelable event before scheduling an unscheduled task |
| `fzl-calendar-delete-request` | `CustomEvent<{ item: FzlCalendarItem }>` | Cancelable event before deleting an item |
| `fzl-calendar-item-save` | `CustomEvent<{ item: FzlCalendarItem; isNew: boolean }>` | Dispatched after creating or updating an item |
| `fzl-calendar-item-delete` | `CustomEvent<{ item: FzlCalendarItem }>` | Dispatched after deleting an item |
| `fzl-calendar-task-toggle` | `CustomEvent<{ item: FzlCalendarItem; completed: boolean }>` | Dispatched when toggling a task completion checkbox |
| `fzl-calendar-view-change` | `CustomEvent<{ view: string; rangeStart: string; rangeEnd: string }>` | Dispatched when changing calendar view mode |
| `fzl-calendar-date-change` | `CustomEvent<{ date: string; rangeStart: string; rangeEnd: string }>` | Dispatched when navigating dates |
| `fzl-calendar-filter-change` | `CustomEvent<{ kindFilter: string; hiddenSourceIds: string[]; showCompletedTasks: boolean; searchQuery: string }>` | Dispatched when filters change |

#### Slots
| Slot Name | Description |
| :--- | :--- |
| `toolbar-end` | Extra controls aligned at the end of the top toolbar |
| `sidebar-footer` | Custom content below the sidebar lists |
| `empty-state` | Custom empty placeholder in Agenda view |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer calendar shell |
| `toolbar` | Top navigation and view-switcher bar |
| `sidebar` | Left sidebar containing mini-calendar, source filters, and unscheduled tasks |
| `mini-calendar` | Embedded `<fzl-mini-calendar>` element |
| `time-grid` | Day / 3-Day / Week / Work-Week hourly time grid |
| `month-grid` | Month 7-column matrix view |
| `agenda-list` | Agenda timeline list view |
| `event-block` | Rendered event card inside any view |
| `task-item` | Rendered task card/pill inside any view |
| `now-line` | Current-time horizontal indicator bar |
| `popover` | Item quick-view / day overflow popover dialog |

<!-- CEM:END -->

---

## 4. Related Documentation

- [`<fzl-mini-calendar>` — Compact Month Picker](./mini-calendar.md)
- [`FzlCalendarController` — Headless Calendar Controller](../controllers/calendar.md)
- [`FzlLocaleController` — Reactive i18n Controller](../controllers/locale.md)
