# Select (`<fzl-select>`)

> **Status:** Ready  
> **Category:** Forms & Controls (`forms`)  
> **Implementations:**
> - Lit: `<fzl-select>` (`@fzl/webcomponents-lit/select` or `@fzl/webcomponents-lit/form`)
> **Architecture Inspiration:** Dijit `dijit/form/Select`.

---

## 1. Overview & Purpose

`<fzl-select>` provides an accessible dropdown selector supporting JSON/array `options` (`{ value, label }[]`), slotted `<option>` elements, placeholder text, `required` validation, helper/error text, and integration with `<fzl-form>`.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/select';
</script>

<fzl-select
  name="segmento"
  label="Segmento do fundo"
  placeholder="Selecione…"
  options='[{"value":"logistica","label":"Logística"},{"value":"renda","label":"Renda Urbana"},{"value":"papel","label":"Papel"}]'
  helper-text="Classificação principal da carteira."
  required
></fzl-select>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-select>` — Lit (`@fzl/webcomponents-lit`)

Dropdown Select Component inspired by Dijit `Select` / `FilteringSelect`.

Supports typed options array or slotted native options, with validation,
visual state indicators, and keyboard focus integration.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `name` | `string` | `''` |  |
| `label` | `label` | `string` | `''` |  |
| `value` | `value` | `string` | `''` |  |
| `options` | `options` | `FzlSelectOption[]` | `[]` |  |
| `placeholder` | `placeholder` | `string` | `'Selecione…'` |  |
| `required` | `required` | `boolean` | `false` |  |
| `disabled` | `disabled` | `boolean` | `false` |  |
| `error-message` | `errorMessage` | `string` | `''` |  |
| `helper-text` | `helperText` | `string` | `''` |  |
| `invalid` | `invalid` | `boolean` | `false` |  |

<!-- CEM:END -->
