# Grade de Disponibilidade Semanal (`<fzl-lit-availability-grid>`)

> **Status:** Ready  
> **Category:** Data & Scheduling Matrix (`data`)  
> **Implementations:**
> - Lit: `<fzl-lit-availability-grid>` (`@fzl/webcomponents-lit/availability-grid`)

---

## 1. Overview & Purpose

`<fzl-lit-availability-grid>` renders an interactive weekly time-slot availability matrix supporting three modes:
- **`edit`:** Brush-based painting (`available`, `preferred`, `unavailable`), click-and-drag slot selection, period quick actions (Morning / Afternoon / Evening / Weekdays / Clear), and day/hour header toggles.
- **`readonly`:** Displays a user's saved weekly schedule without mutation controls.
- **`heatmap`:** Visualizes aggregated group availability counts (`count`, `preferredCount`, `total`, `names`) for scheduling meetings or class cohorts.

---

## 2. Usage Examples

```html
<fzl-lit-availability-grid
  mode="edit"
  active-state="available"
  include-weekend
  show-quick-actions
></fzl-lit-availability-grid>

<script type="module">
  import '@fzl/webcomponents-lit/availability-grid';
</script>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-es6-availability-grid>` — Vanilla ES6 (`@fzl/webcomponents-es6`)

Pure ES6 Custom Element (`fzl-es6-availability-grid`)
Weekly availability grid supporting edit, readonly, and heatmap modes.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `mode` | `mode` | `string` | - |  |
| `days` | `days` | `string` | - |  |
| `slots` | `slots` | `string` | - |  |
| `value` | `value` | `string` | - |  |
| `heatmap-data` | `heatmap-data` | `string` | - |  |
| `active-state` | `active-state` | `string` | - |  |
| `show-quick-actions` | `show-quick-actions` | `string` | - |  |
| `include-weekend` | `include-weekend` | `string` | - |  |
| `selected-key` | `selected-key` | `string` | - |  |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-availability-change` | `CustomEvent<{ value: FzlAvailabilityMap; changedKeys: string[]; activeState: FzlAvailabilityState }>` | Dispatched when availability map changes in edit mode |
| `fzl-cell-select` | `CustomEvent<{ key: string; dayId: string; slotId: string; day: FzlAvailabilityDay; slot: FzlAvailabilitySlot; state: FzlAvailabilityState; heatmap?: FzlHeatmapCell; originalEvent: Event }>` | Dispatched when a grid cell is clicked/selected |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer wrapper container |
| `toolbar` | Top brush & quick actions toolbar |
| `legend` | Heatmap legend bar |
| `grid-wrapper` | Horizontal scroll container for the grid |
| `grid` | The availability grid table element |
| `header-cell` | Day column header cell |
| `slot-cell` | Sticky time slot row header cell |
| `cell` | Individual availability slot cell |
| `summary` | Footer summary bar |

---

### `<fzl-lit-availability-grid>` — Lit (`@fzl/webcomponents-lit`)

Multi-Engine Weekly Availability Grid Custom Element (`fzl-lit-availability-grid`)
Supports interactive slot painting (`edit`), visualization (`readonly`), and aggregated student availability (`heatmap`).

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `mode` | `mode` | `FzlAvailabilityMode` | `'edit'` | Mode: 'edit' \| 'readonly' \| 'heatmap' |
| `days` | `days` | `FzlAvailabilityDay[] \| string` | `DEFAULT_AVAILABILITY_DAYS` | Days configuration array or JSON string |
| `slots` | `slots` | `FzlAvailabilitySlot[] \| string` | `DEFAULT_AVAILABILITY_SLOTS` | Time slots configuration array or JSON string |
| `value` | `value` | `FzlAvailabilityMap \| string` | `{}` | Map of "${dayId}:${slotId}" -> 'available' \| 'preferred' |
| `heatmap-data` | `heatmapData` | `FzlHeatmapData \| string` | `{}` | Aggregated heatmap data map or JSON string |
| `active-state` | `activeState` | `FzlAvailabilityState` | `'available'` | Active brush state in edit mode |
| `show-quick-actions` | `showQuickActions` | `boolean` | `true` | Whether to show the top quick actions toolbar in edit mode |
| `include-weekend` | `includeWeekend` | `boolean` | `true` | Whether to include weekend columns |
| `selected-key` | `selectedKey` | `string` | `''` | Selected cell key ("${dayId}:${slotId}") |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-availability-change` | `CustomEvent<{ value: FzlAvailabilityMap; changedKeys: string[]; activeState: FzlAvailabilityState }>` | Dispatched when availability map changes in edit mode |
| `fzl-cell-select` | `CustomEvent<{ key: string; dayId: string; slotId: string; day: FzlAvailabilityDay; slot: FzlAvailabilitySlot; state: FzlAvailabilityState; heatmap?: FzlHeatmapCell; originalEvent: Event }>` | Dispatched when a grid cell is clicked/selected |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer wrapper container |
| `toolbar` | Top brush & quick actions toolbar |
| `legend` | Heatmap legend bar |
| `grid-wrapper` | Horizontal scroll container for the grid |
| `grid` | The availability grid table element |
| `header-cell` | Day column header cell |
| `slot-cell` | Sticky time slot row header cell |
| `cell` | Individual availability slot cell |
| `summary` | Footer summary bar |

<!-- CEM:END -->

---

## 4. Related Documentation

- [`<fzl-calendar>` — Tasks & Events Calendar Widget](./calendar.md)
- [`<fzl-mini-calendar>` — Compact Month Picker](./mini-calendar.md)
