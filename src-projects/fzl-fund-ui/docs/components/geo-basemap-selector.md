# Geo Basemap Selector (`<fzl-geo-basemap-selector>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-basemap-selector>` (`@fzl/webcomponents-lit/geo-basemap-selector`)

---

## 1. Overview & Purpose

`<fzl-geo-basemap-selector>` lets users choose between built-in tile providers (`carto-positron`, `carto-dark`, `osm`, `esri-satellite`, `opentopo`), displays provider details, and previews the generated Slippy Map `{z}/{x}/{y}` tile URL for inspection.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-basemap-selector';
</script>

<fzl-geo-basemap-selector
  basemap="carto-positron"
  centerZoom="4"
  centerX="6"
  centerY="9"
></fzl-geo-basemap-selector>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-basemap-selector>` — Lit (`@fzl/webcomponents-lit`)

Basemap (TileLayer) Selector and URL Inspector Component.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `basemap` | `basemap` | `string` | `DEFAULT_BASEMAP_KEY` |  |
| `centerZoom` | `centerZoom` | `number` | `4` |  |
| `centerX` | `centerX` | `number` | `6` |  |
| `centerY` | `centerY` | `number` | `9` |  |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-basemap-change` | `CustomEvent<{ basemap: string }>` | Dispatched when the active basemap is changed |

<!-- CEM:END -->
