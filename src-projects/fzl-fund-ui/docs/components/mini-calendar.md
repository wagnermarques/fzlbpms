# Mini Calendário Mensal (`<fzl-mini-calendar>`)

> **Status:** Ready  
> **Category:** Data Visualization & Date Navigation (`data`)  
> **Implementations:**
> - Lit: `<fzl-mini-calendar>` (`@fzl/webcomponents-lit/mini-calendar`)

---

## 1. Overview & Purpose

`<fzl-mini-calendar>` provides a compact, accessible monthly date picker used inside `<fzl-calendar>`'s sidebar or standalone in sidebars and scheduling panels.

Features:
- Highlights the current day and selected date (`value` in `YYYY-MM-DD` format).
- Renders optional event/task dot indicators per date via `indicators`.
- Synchronizes weekday names, month names, and week start (`0` = Sun, `1` = Mon, `6` = Sat) with `FzlLocaleController` (`pt-BR`, `en-US`, `es-ES`).
- Full keyboard grid navigation (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `PageUp`, `PageDown`, `Enter`, `Space`).

---

## 2. Usage Examples

```html
<fzl-mini-calendar id="mini" value="2026-12-04" compact></fzl-mini-calendar>

<script type="module">
  import '@fzl/webcomponents-lit/mini-calendar';

  const mini = document.getElementById('mini');
  mini.indicators = {
    '2026-12-04': { events: 2, tasks: 1, pendingTasks: 1 },
  };
  mini.addEventListener('fzl-mini-calendar-select', (e) => {
    console.log('Selected date:', e.detail.date);
  });
</script>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-mini-calendar>` — Lit (`@fzl/webcomponents-lit`)

Compact Monthly Navigator Web Component (`<fzl-mini-calendar>`).

Used inside `<fzl-calendar>`'s sidebar or standalone as a date picker with
event/task indicator dots, locale-aware week starts, and full ARIA grid keyboard navigation.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `value` | `value` | `string` | - | Selected date key in `YYYY-MM-DD` format. |
| `display-month` | `displayMonth` | `string` | `''` | Displayed month in `YYYY-MM` format; defaults to `value`'s month. |
| `first-day-of-week` | `firstDayOfWeek` | `number \| undefined` | `undefined` | First day of week override (`0` = Sun, `1` = Mon, `6` = Sat). |
| `indicators` | `indicators` | `Record<string, FzlCalendarDateIndicator>` | `{}` | Per-date event/task counters `{ 'YYYY-MM-DD': { events, tasks, pendingTasks } }`. |
| `compact` | `compact` | `boolean` | `false` | Compact padding variant for tight sidebars. |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-mini-calendar-month-change` | `CustomEvent<{ year: number; month: number; monthKey: string }>` | Dispatched when navigating between months |
| `fzl-mini-calendar-select` | `CustomEvent<{ date: string }>` | Dispatched when a date is clicked or chosen via keyboard |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer mini-calendar container |
| `header` | Month label and prev/next navigation row |
| `grid` | 7-column weekday and day matrix grid |
| `day` | Individual day button cell |

<!-- CEM:END -->

---

## 4. Related Documentation

- [`<fzl-calendar>` — Full Google Calendar–Style Tasks & Events Widget](./calendar.md)
- [`FzlCalendarController` — Headless Calendar Controller](../controllers/calendar.md)
