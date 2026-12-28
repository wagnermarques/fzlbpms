# Slider / Controle Deslizante (`<fzl-slider>`)

> **Status:** Ready  
> **Category:** Forms & Standalone Controls (`forms`)  
> **Implementations:**
> - Lit: `<fzl-slider>` (`@fzl/webcomponents-lit/slider`)
> **Architecture Inspiration:** Dijit `dijit/form/HorizontalSlider`, `dijit/form/VerticalSlider`, `HorizontalRule`, `HorizontalRuleLabels`, and `dijit/typematic`.

---

## 1. Overview & Purpose

`<fzl-slider>` provides an accessible, themeable, keyboard- and pointer-friendly range slider built on `@fzl/core` (`FzlWidgetMixin`, `FzlTypematicController`) and `FzlLocaleController`.

It works seamlessly in two primary scenarios:

1. **Standalone outside forms:** Ideal for toolbars, GIS/map layer opacity controls (such as replacing a raw `<input type="range" id="rng-opacidade" min="5" max="80" step="5" value="35" disabled>`), media volume/zoom sliders, and interactive settings panels.
2. **Inside `<fzl-form>` or native HTML `<form>`:** Automatically discovered by `<fzl-form>` (`getValues()`, `setValues()`, `validate()`, `reset()`, `isDirty()`) and participates natively in standard HTML `<form>` / `FormData` submission and reset via Form-Associated Custom Elements (`ElementInternals`).

---

## 2. Usage Examples

### Standalone Map Opacity Control (Outside Forms)
```html
<fzl-slider
  id="rng-opacidade"
  label="Opacidade"
  min="5"
  max="80"
  step="5"
  value="35"
  suffix="%"
  show-value
  show-buttons
  disabled
  style="flex: 1"
></fzl-slider>

<script type="module">
  import '@fzl/webcomponents-lit/slider';

  const opacitySlider = document.getElementById('rng-opacidade');
  opacitySlider.addEventListener('fzl-input', (e) => {
    // Atualiza a opacidade da camada ao vivo durante o arraste
    layer.setOpacity(e.detail.value / 100);
  });
  opacitySlider.addEventListener('fzl-change', (e) => {
    console.log('Opacidade confirmada:', e.detail.formattedValue);
  });
</script>
```

### Inside `<fzl-form>` (Dijit Form Orchestration)
```html
<fzl-form id="filtro-mapa">
  <fzl-slider
    name="opacidade"
    label="Opacidade da camada"
    min="5"
    max="80"
    step="5"
    value="35"
    suffix="%"
    show-ticks
    tick-labels="5%, 25%, 50%, 80%"
    show-buttons
  ></fzl-slider>
</fzl-form>
```

### Inside Native HTML `<form>` (`ElementInternals`)
```html
<form id="native-form">
  <fzl-slider name="volume" label="Volume" min="0" max="100" value="60"></fzl-slider>
  <button type="submit">Aplicar</button>
</form>

<script>
  const form = document.getElementById('native-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    console.log(data.get('volume')); // "60"
  });
</script>
```

### Vertical Orientation with Discrete Steps & Tick Labels
```html
<fzl-slider
  label="Ganho (dB)"
  orientation="vertical"
  min="-12"
  max="12"
  discrete-values="5"
  value="0"
  suffix=" dB"
  show-buttons
  show-ticks
  show-tooltip
  tick-labels="-12, -6, 0, +6, +12"
></fzl-slider>
```

---

## 3. Accessibility & Keyboard Controls (WCAG 2.2 / ARC Toolkit)

- **ARIA Slider Role:** Thumb exposes `role="slider"`, `tabindex="0"` (`-1` when disabled), `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, locale-formatted `aria-valuetext`, `aria-orientation`, `aria-disabled`, `aria-readonly`, `aria-invalid`, and `aria-labelledby`/`aria-label`.
- **Keyboard Navigation:**
  - `ArrowRight` / `ArrowUp`: Increment by `step` (in horizontal RTL, `ArrowLeft` increments and `ArrowRight` decrements).
  - `ArrowLeft` / `ArrowDown`: Decrement by `step`.
  - `PageUp` / `PageDown`: Step by `page-increment` (or 10% of the range by default).
  - `Home` / `End`: Jump immediately to `min` / `max`.
- **Single Tab Stop:** Stepper (`−`/`+`) and tick-label buttons use `tabindex="-1"` so keyboard users navigate into and out of the slider in a single Tab stop.
- **High Contrast & Reduced Motion:** Supports `[data-fzl-hc]`, `@media (forced-colors: active)`, `[data-fzl-reduced-motion]`, and `@media (prefers-reduced-motion: reduce)`.

---

## 4. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-slider>` — Lit (`@fzl/webcomponents-lit`)

Accessible Slider Input Component inspired by Dijit `dijit/form/HorizontalSlider`
and `dijit/form/VerticalSlider`.

Designed to work both standalone outside forms (e.g. map layer opacity, zoom, audio gain)
and inside `<fzl-form>` or native HTML `<form>` via Form-Associated Custom Elements (`ElementInternals`).
Supports horizontal and vertical orientations, RTL mirroring, typematic `−`/`+` buttons,
discrete tick rules and labels, live tooltips, WAI-ARIA `role="slider"` keyboard navigation,
high-contrast mode, reduced-motion preferences, and reactive i18n formatting.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `name` | `string` | `''` | Field name used when serialized by `<fzl-form>` or submitted via native `<form>` |
| `label` | `label` | `string` | `''` | Optional visible label associated with the slider |
| `aria-label` | `ariaLabel` | `string` | `''` | Accessible label fallback when no visible `label` is provided |
| `value` | `value` | `number` | `50` | Current numeric value of the slider |
| `min` | `min` | `number` | `0` | Minimum allowed value |
| `max` | `max` | `number` | `100` | Maximum allowed value |
| `step` | `step` | `number` | `1` | Increment step between values (`0` enables continuous movement) |
| `discrete-values` | `discreteValues` | `number \| undefined` | - | Optional number of evenly distributed discrete stops across `[min, max]` |
| `page-increment` | `pageIncrement` | `number \| undefined` | - | Optional PageUp/PageDown increment (defaults to max(step, 10% of range)) |
| `orientation` | `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Slider axis orientation (`'horizontal' \| 'vertical'`) |
| `show-buttons` | `showButtons` | `boolean` | `false` | Renders typematic `−` and `+` stepper buttons flanking the track |
| `show-value` | `showValue` | `boolean` | `true` | Displays the formatted numeric value readout next to the slider |
| `show-tooltip` | `showTooltip` | `boolean` | `false` | Displays a floating formatted value tooltip attached to the thumb |
| `show-ticks` | `showTicks` | `boolean` | `false` | Displays graduated tick marks along the track |
| `tick-count` | `tickCount` | `number` | `0` | Explicit number of tick marks (`>= 2`) to draw when set |
| `tick-labels` | `tickLabels` | `string[]` | `[]` | Labels rendered along the track (array, JSON array string, or comma/pipe-delimited) |
| `click-select` | `clickSelect` | `boolean` | `true` | Allows clicking directly on the track or tick labels to jump to that value |
| `intermediate-changes` | `intermediateChanges` | `boolean` | `false` | When true, dispatches `fzl-change` continuously during pointer drags as well as `fzl-input` |
| `prefix` | `prefix` | `string` | `''` | Text prefix prepended to the formatted value readout and `aria-valuetext` |
| `suffix` | `suffix` | `string` | `''` | Text suffix appended to the formatted value readout and `aria-valuetext` |
| `disabled` | `disabled` | `boolean` | `false` | Disables pointer, keyboard, and button interactions |
| `readonly` | `readonly` | `boolean` | `false` | Prevents changing the value while remaining focusable |
| `required` | `required` | `boolean` | `false` | Marks the slider as required for form validation |
| `error-message` | `errorMessage` | `string` | `''` | Custom validation error message |
| `helper-text` | `helperText` | `string` | `''` | Supplementary helper text displayed below the slider |
| `invalid` | `invalid` | `boolean` | `false` | Validation error state reflected onto the host |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-input` | `CustomEvent<FzlSliderEventDetail>` | Dispatched continuously while dragging, pressing keys, or holding stepper buttons |
| `fzl-change` | `CustomEvent<FzlSliderEventDetail>` | Dispatched when a slider value change is committed |
| `fzl-focus` | `CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>` | Dispatched when the widget gains focus |
| `fzl-blur` | `CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>` | Dispatched when the widget loses focus |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `root` | Outer wrapper container (`dir="ltr" \| "rtl"`) |
| `label` | Visible field `<label>` element |
| `control` | Control row or column grouping stepper buttons, track, and value display |
| `track-hitbox` | Pointer-interactive hitbox wrapping the slider track |
| `track` | Visual slider rail track |
| `fill` | Active filled region along the track |
| `thumb` | Focusable draggable slider handle (`role="slider"`) |
| `tooltip` | Floating formatted value bubble above/beside the thumb |
| `value` | Inline formatted value output badge |
| `decrement-button` | Typematic decrement stepper button (`-`) |
| `increment-button` | Typematic increment stepper button (`+`) |
| `ticks` | Tick rules container (`HorizontalRule` / `VerticalRule` equivalent) |
| `tick` | Individual tick mark |
| `tick-labels` | Tick labels container (`HorizontalRuleLabels` / `VerticalRuleLabels` equivalent) |
| `tick-label` | Individual clickable tick label button |
| `error` | Validation error alert message |
| `helper` | Helper text container |

#### CSS Custom Properties
| CSS Property | Default | Description |
| :--- | :--- | :--- |
| `--fzl-slider-track-size` | `6px` | Thickness of the slider rail track |
| `--fzl-slider-thumb-size` | `22px` | Diameter of the draggable slider thumb |
| `--fzl-slider-vertical-height` | `200px` | Track height when `orientation="vertical"` |

<!-- CEM:END -->
