# Checkbox (`<fzl-checkbox>`)

> **Status:** Ready  
> **Category:** Forms & Controls (`forms`)  
> **Implementations:**
> - Lit: `<fzl-checkbox>` (`@fzl/webcomponents-lit/checkbox` or `@fzl/webcomponents-lit/form`)
> **Architecture Inspiration:** Dijit `dijit/form/CheckBox`.

---

## 1. Overview & Purpose

`<fzl-checkbox>` renders an accessible checkbox control with clickable label, `delegatesFocus` support, high-contrast outlines, `fzl-change` events (`{ name, checked, value }`), and seamless discovery inside `<fzl-form>`.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/checkbox';
</script>

<fzl-checkbox
  name="aceite"
  label="Concordo com os termos de participação"
  checked
></fzl-checkbox>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-checkbox>` — Lit (`@fzl/webcomponents-lit`)

Checkbox Component inspired by Dijit `CheckBox`.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `name` | `string` | `''` |  |
| `label` | `label` | `string` | `''` |  |
| `checked` | `checked` | `boolean` | `false` |  |
| `disabled` | `disabled` | `boolean` | `false` |  |

<!-- CEM:END -->
