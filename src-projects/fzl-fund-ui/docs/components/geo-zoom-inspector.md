# Geo Zoom Inspector (`<fzl-geo-zoom-inspector>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-zoom-inspector>` (`@fzl/webcomponents-lit/geo-zoom-inspector`)

---

## 1. Overview & Purpose

`<fzl-geo-zoom-inspector>` provides an integer zoom slider (`0`–`18`), semantic presets (*Mundo*, *América*, *Brasil*, *Estado*, *Cidade*, *Rua*), and real-time Slippy Map / Web Mercator quadtree pyramid metrics ($2^Z \times 2^Z$ tiles, world tile count $4^Z$, central `Z/X/Y`, meters/pixel).

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-zoom-inspector';
</script>

<fzl-geo-zoom-inspector
  zoom="4"
  centerLat="-14.235"
  centerLng="-51.925"
></fzl-geo-zoom-inspector>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-zoom-inspector>` — Lit (`@fzl/webcomponents-lit`)

Zoom Inspector and Slippy Map Tile Pyramid Calculator Component.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `zoom` | `zoom` | `number` | `4` |  |
| `centerLat` | `centerLat` | `number` | `-14.235` |  |
| `centerLng` | `centerLng` | `number` | `-51.925` |  |
| `stats` | `stats` | `TilePyramidStats \| null` | `null` |  |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-zoom-change` | `CustomEvent<{ zoom: number }>` | Dispatched when zoom level is modified via slider or preset |

<!-- CEM:END -->
