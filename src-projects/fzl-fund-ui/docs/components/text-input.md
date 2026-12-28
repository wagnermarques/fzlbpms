# Text Input (`<fzl-text-input>`)

> **Status:** Ready  
> **Category:** Forms & Controls (`forms`)  
> **Implementations:**
> - Lit: `<fzl-text-input>` (`@fzl/webcomponents-lit/text-input` or `@fzl/webcomponents-lit/form`)
> **Architecture Inspiration:** Dijit `dijit/form/ValidationTextBox`.

---

## 1. Overview & Purpose

`<fzl-text-input>` provides an accessible text input control with integrated label, placeholder, native input types (`text`, `email`, `password`, `url`, `tel`, `search`), declarative validation (`required`, `pattern`, `minlength`, `maxlength`), error/helper messages, and `validate()` / `reset()` / `focus()` methods recognized by `<fzl-form>`.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/text-input';
</script>

<fzl-text-input
  name="email"
  type="email"
  label="E-mail institucional"
  placeholder="nome@empresa.com"
  helper-text="Usado para notificações e convites."
  required
></fzl-text-input>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-text-input>` — Lit (`@fzl/webcomponents-lit`)

Text Input Component inspired by Dijit `ValidationTextBox`.

Provides integrated label, placeholder, validation rules (required, pattern, min/max length),
visual error states, helper text, and accessible ARIA attributes.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `name` | `string` | `''` |  |
| `label` | `label` | `string` | `''` |  |
| `value` | `value` | `string` | `''` |  |
| `placeholder` | `placeholder` | `string` | `''` |  |
| `type` | `type` | `string` | `'text'` |  |
| `required` | `required` | `boolean` | `false` |  |
| `pattern` | `pattern` | `string` | `''` |  |
| `minlength` | `minlength` | `number \| undefined` | - |  |
| `maxlength` | `maxlength` | `number \| undefined` | - |  |
| `disabled` | `disabled` | `boolean` | `false` |  |
| `readonly` | `readonly` | `boolean` | `false` |  |
| `error-message` | `errorMessage` | `string` | `''` |  |
| `helper-text` | `helperText` | `string` | `''` |  |
| `invalid` | `invalid` | `boolean` | `false` |  |

<!-- CEM:END -->
