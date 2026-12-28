# Geo Layer Manager (`<fzl-geo-layer-manager>`)

> **Status:** Ready  
> **Category:** Geospatial & Maps (`geo`)  
> **Implementations:**
> - Lit: `<fzl-geo-layer-manager>` (`@fzl/webcomponents-lit/geo-layer-manager`)

---

## 1. Overview & Purpose

`<fzl-geo-layer-manager>` manages IBGE territorial GeoJSON layers (País, Grandes Regiões, Unidades Federativas, and Municípios) with **Auto-LOD (Level of Detail)** resolution switching by zoom level, manual layer toggles (`fzl-layer-toggle`, `fzl-auto-lod-toggle`), and active layer metrics.

---

## 2. Usage Examples

```html
<script type="module">
  import '@fzl/webcomponents-lit/geo-layer-manager';
</script>

<fzl-geo-layer-manager autoLod currentZoom="4"></fzl-geo-layer-manager>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-geo-layer-manager>` — Lit (`@fzl/webcomponents-lit`)

IBGE Territorial Meshes Layer Manager & Auto-LOD (Level of Detail) Widget.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `autoLod` | `autoLod` | `boolean` | `true` | Whether Auto-LOD (Level of Detail by Zoom) is enabled |
| `currentZoom` | `currentZoom` | `number` | `4` | Active map zoom level, used by Auto-LOD |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-layer-toggle` | `CustomEvent<FzlLayerToggleEventDetail>` | Dispatched when a layer is toggled on or off |
| `fzl-auto-lod-toggle` | `CustomEvent<FzlAutoLodToggleEventDetail>` | Dispatched when Auto-LOD is toggled |

<!-- CEM:END -->
