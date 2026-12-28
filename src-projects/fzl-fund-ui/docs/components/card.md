# Standalone Card (`<fzl-*-card>`)

> **Status:** Ready  
> **Category:** Data Display (`data`)  
> **Implementations:**
> - Vanilla ES6: `<fzl-es6-card>` (`@fzl/webcomponents-es6`)
> - Lit: `<fzl-lit-card>` (`@fzl/webcomponents-lit/card`)
> - Angular Elements: `<fzl-ng-card>` (`@fzl/webcomponents-angular`)

---

## 1. Overview & Purpose

The **Card** (`<fzl-*-card>`) component renders a standalone structured card with title, subtitle, status badge, collapsible accordion variation, scrollable content body (`body-max-height`), named slots (`title`, `subtitle`, `header-actions`, default body slot, and `footer`), and action button.

Use `<fzl-*-card>` when you want full control over card composition or individual expandable cards outside `<fzl-*-card-list>`.

---

## 2. Usage Examples

### Lit (`<fzl-lit-card>`)
```html
<script type="module">
  import '@fzl/webcomponents-lit/card';
</script>

<fzl-lit-card
  title="Parecer Técnico #42"
  subtitle="Auditoria e Conformidade"
  badge="EM_ANDAMENTO"
  badge-variant="info"
  action-label="Abrir"
  collapsible
  expanded
  body-max-height="180px"
>
  Conteúdo detalhado do cartão com rolagem interna configurável.
</fzl-lit-card>
```

### Vanilla ES6 (`<fzl-es6-card>`) & Angular (`<fzl-ng-card>`)
```html
<fzl-es6-card
  title="Revisão de Contratos"
  subtitle="Jurídico"
  badge="ALTA"
  badge-variant="warning"
  action-label="Revisar"
  collapsible
>
  <p>Cláusulas e observações do processo.</p>
</fzl-es6-card>

<fzl-ng-card
  title="Deploy Appshell"
  badge="CONCLUIDO"
  badge-variant="success"
  action-label="Detalhes"
></fzl-ng-card>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-es6-card>` — Vanilla ES6 (`@fzl/webcomponents-es6`)

Pure ES6 Standalone Card Custom Element (`fzl-es6-card`)
Supports title, subtitle, badge, action button,
collapsible accordion variation and scrollable body for long content.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `title` | `title` | `string` | - |  |
| `subtitle` | `subtitle` | `string` | - |  |
| `badge` | `badge` | `string` | - |  |
| `badge-variant` | `badge-variant` | `string` | - |  |
| `action-label` | `action-label` | `string` | - |  |
| `collapsible` | `collapsible` | `string` | - |  |
| `expanded` | `expanded` | `string` | - |  |
| `body-max-height` | `body-max-height` | `string` | - |  |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-card-toggle` | `CustomEvent<{ expanded: boolean }>` | Dispatched when card expansion state toggles |
| `fzl-card-action` | `CustomEvent<{ action: string; originalEvent: MouseEvent }>` | Dispatched when action button is clicked |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `card` | The card container |
| `card-header` | The card header |
| `card-body` | The scrollable body |
| `card-footer` | The card footer |

---

### `<fzl-lit-card>` — Lit (`@fzl/webcomponents-lit`)

Standalone Card Component (`fzl-lit-card`)
Structured card supporting title, subtitle, badge, actions,
collapsible accordion variation and scrollable body for long content.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `title` | `title` | `string` | `''` |  |
| `subtitle` | `subtitle` | `string` | `''` |  |
| `badge` | `badge` | `string` | `''` |  |
| `badge-variant` | `badgeVariant` | `FzlBadgeVariant` | `'default'` |  |
| `action-label` | `actionLabel` | `string` | `''` |  |
| `collapsible` | `collapsible` | `boolean` | `false` |  |
| `expanded` | `expanded` | `boolean` | `false` |  |
| `body-max-height` | `bodyMaxHeight` | `string` | `'180px'` |  |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-card-toggle` | `CustomEvent<{ expanded: boolean }>` | Dispatched when card expansion state toggles |
| `fzl-card-title-click` | `CustomEvent<{ title: string; originalEvent: MouseEvent }>` | Dispatched when card title is clicked |
| `fzl-card-action` | `CustomEvent<{ action: string; originalEvent: MouseEvent }>` | Dispatched when action button is clicked |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `card` | The card container |
| `card-header` | The card header |
| `card-body` | The scrollable body |
| `card-footer` | The card footer |

---

### `<fzl-ng-card>` — Angular Elements (`@fzl/webcomponents-angular`)

Angular Elements Standalone Card Custom Element (`fzl-ng-card`)
Structured card supporting title, subtitle, badge, actions,
collapsible accordion variation and scrollable body for long content.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `title` | `title` | `string` | `''` | Card title |
| `subtitle` | `subtitle` | `string` | `''` | Card subtitle |
| `badge` | `badge` | `string` | `''` | Optional status/category badge |
| `badge-variant` | `badge-variant` | `string` | `'default'` | Badge style: 'default' \| 'success' \| 'warning' \| 'danger' \| 'info' |
| `action-label` | `action-label` | `string` | `''` | Label for the footer action button |
| `collapsible` | `collapsible` | `boolean` | `false` | Enables collapsible accordion header |
| `expanded` | `expanded` | `boolean` | `false` | Controls expanded state when collapsible |
| `body-max-height` | `body-max-height` | `string` | `'180px'` | Max height for scrollable card body |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-card-toggle` | `CustomEvent<{ expanded: boolean }>` | Dispatched when card expansion state toggles |
| `fzl-card-action` | `CustomEvent<{ action: string; originalEvent: MouseEvent }>` | Dispatched when action button is clicked |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `card` | The card container |
| `card-header` | The card header |
| `card-body` | The scrollable body |
| `card-footer` | The card footer |

<!-- CEM:END -->
