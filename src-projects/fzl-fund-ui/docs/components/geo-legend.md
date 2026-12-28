# Geo Legend (`<fzl-geo-legend>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-legend>` (`@fzl/webcomponents-lit/geo-legend`)

---

## 1. Overview & Purpose

`<fzl-geo-legend>` renders a thematic color legend for geospatial maps. By default it uses `DEFAULT_REGION_LEGEND_ITEMS` for Brazil's 5 IBGE macro-regions (Norte, Nordeste, Centro-Oeste, Sudeste, Sul), and accepts custom `items` (`{ label, color, id? }[]`).

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-legend';
</script>

<fzl-geo-legend
  items='[{"label":"Norte (N)","color":"#16a34a"},{"label":"Nordeste (NE)","color":"#ea580c"},{"label":"Sudeste (SE)","color":"#2563eb"}]'
></fzl-geo-legend>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-legend>` — Lit (`@fzl/webcomponents-lit`)

Thematic Map Legend Component.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `items` | `items` | `LegendItem[]` | `DEFAULT_REGION_LEGEND_ITEMS` |  |

<!-- CEM:END -->
