# Geo Map (`<fzl-geo-map>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-map>` (`@fzl/webcomponents-lit/geo-map`)

---

## 1. Overview & Purpose

`<fzl-geo-map>` encapsulates a Leaflet map viewport inside Shadow DOM with shared design tokens, reactive basemap switching (`carto-positron`, `carto-dark`, `osm`, `esri-satellite`, `opentopo`), optional Z/X/Y Slippy Map debug grid (`showGrid`), and IBGE GeoJSON polygon overlays emitting hover/selection events.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-map';
</script>

<fzl-geo-map
  center="[-14.235, -51.925]"
  zoom="4"
  basemap="carto-positron"
  showGrid
  style="height: 420px"
></fzl-geo-map>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-map>` — Lit (`@fzl/webcomponents-lit`)

Reactive Web Component encapsulating a Leaflet WebGIS Map with Slippy Tile Pyramid,
basemap layer switching, Z/X/Y debug grid, and IBGE GeoJSON vector layers.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `center` | `center` | `[number, number]` | `[-14.235, -51.925]` | Latitude & Longitude of map center |
| `zoom` | `zoom` | `number` | `4` | Integer zoom level |
| `minZoom` | `minZoom` | `number` | `0` |  |
| `maxZoom` | `maxZoom` | `number` | `18` |  |
| `basemap` | `basemap` | `string` | `DEFAULT_BASEMAP_KEY` | Active Basemap identifier |
| `showGrid` | `showGrid` | `boolean` | `true` | Whether to show the Z/X/Y tile debug grid |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-map-move` | `CustomEvent<FzlMapMoveEventDetail>` | Emitted when map pans or finishes moving |
| `fzl-map-zoom` | `CustomEvent<TilePyramidStats>` | Emitted when map zoom level changes |
| `fzl-feature-hover` | `CustomEvent<FzlFeatureEventDetail>` | Emitted when hovering over a vector polygon |
| `fzl-feature-select` | `CustomEvent<FzlFeatureEventDetail>` | Emitted when clicking on a polygon |

<!-- CEM:END -->
