# Number Input (`<fzl-number-input>`)

> **Status:** Ready  
> **Category:** Forms & Controls (`forms`)  
> **Implementations:**
> - Lit: `<fzl-number-input>` (`@fzl/webcomponents-lit/number-input` or `@fzl/webcomponents-lit/form`)
> **Architecture Inspiration:** Dijit `dijit/form/NumberSpinner` / `NumberTextBox` and `dijit/typematic`.

---

## 1. Overview & Purpose

`<fzl-number-input>` renders a numeric / currency input field with optional `prefix` and `suffix`, `min`/`max`/`step` validation, and hold-to-repeat typematic increment (`+`) and decrement (`-`) buttons powered by `addTypematicListener` from `@fzl/core`.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/number-input';
</script>

<fzl-number-input
  name="valor"
  label="Valor da cota"
  prefix="R$ "
  min="0"
  max="10000"
  step="50"
  value="250"
  helper-text="Use os botões +/- ou as setas para ajustar."
></fzl-number-input>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-number-input>` — Lit (`@fzl/webcomponents-lit`)

Number & Currency Input Component inspired by Dijit `NumberTextBox` / `CurrencyTextBox`.

Supports prefix/suffix formatting, min/max range limits, step increments,
and mouse/touch typematic repeat acceleration on +/- stepper buttons.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `name` | `string` | `''` |  |
| `label` | `label` | `string` | `''` |  |
| `value` | `value` | `number` | `0` |  |
| `min` | `min` | `number \| undefined` | - |  |
| `max` | `max` | `number \| undefined` | - |  |
| `step` | `step` | `number` | `1` |  |
| `prefix` | `prefix` | `string` | `''` |  |
| `suffix` | `suffix` | `string` | `''` |  |
| `required` | `required` | `boolean` | `false` |  |
| `disabled` | `disabled` | `boolean` | `false` |  |
| `readonly` | `readonly` | `boolean` | `false` |  |
| `error-message` | `errorMessage` | `string` | `''` |  |
| `helper-text` | `helperText` | `string` | `''` |  |
| `invalid` | `invalid` | `boolean` | `false` |  |

<!-- CEM:END -->
