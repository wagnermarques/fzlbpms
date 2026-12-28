# Geo Feature Details (`<fzl-geo-feature-details>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-feature-details>` (`@fzl/webcomponents-lit/geo-feature-details`)

---

## 1. Overview & Purpose

`<fzl-geo-feature-details>` displays a tabular metadata inspector for the currently hovered or selected GeoJSON territorial feature (`properties`), including localized empty-state instructions when no feature is selected.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-feature-details';
</script>

<fzl-geo-feature-details
  properties='{"nome":"São Paulo","sigla":"SP","codigo_ibge":"35","regiao":"Sudeste","area_km2":248219}'
></fzl-geo-feature-details>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-feature-details>` — Lit (`@fzl/webcomponents-lit`)

Feature Inspector Widget displaying territorial metadata attributes on hover/click.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `properties` | `properties` | `any` | `null` |  |

<!-- CEM:END -->
