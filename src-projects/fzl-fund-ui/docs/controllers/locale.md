# `FzlLocaleController` — Controller Reativo de Internacionalização (`i18n` / `l10n`)

> **Status:** Ready  
> **Arquivo:** `webcomponents-lit/src/controllers/locale.controller.ts`  
> **Herda de:** `FzlBaseController`

Controller headless/reativo da biblioteca `@fzl/webcomponents-lit/controllers` que mantém qualquer Web Component ou host Lit automaticamente sincronizado com:
- Atributos `[lang]` e `[dir]` ancestrais (atravessando fronteiras de Shadow DOM)
- `document.documentElement.lang` e `document.documentElement.dir`
- Eventos customizados `fzl:locale-change` disparados pelo `i18nService` do AppShell ou pela página hospedeira

---

## Importação

```ts
import { FzlLocaleController } from '@fzl/webcomponents-lit/controllers';
import type { FzlLocaleDictionary } from '@fzl/core';
```

---

## Exemplo de Uso em Componente Lit

```ts
import { LitElement, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import type { FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '@fzl/webcomponents-lit/controllers';

const DICT: FzlLocaleDictionary<{ greeting: string }> = {
  'pt-BR': { greeting: 'Olá!' },
  'en-US': { greeting: 'Hello!' },
  'es-ES': { greeting: '¡Hola!' },
};

@customElement('meu-widget-i18n')
export class MeuWidgetI18n extends LitElement {
  private readonly i18n = new FzlLocaleController(this, { dictionary: DICT });

  render() {
    return html`
      <div dir=${this.i18n.dir}>
        <p>${this.i18n.t('greeting')}</p>
        <small>${this.i18n.formatNumber(1234.56, { style: 'currency', currency: 'BRL' })}</small>
      </div>
    `;
  }
}
```

---

## API Principal

| Membro | Descrição |
| :--- | :--- |
| `locale` / `dir` | Idioma BCP-47 ativo (`'pt-BR'`, `'en-US'`, `'es-ES'`, etc.) e direção (`'ltr' \| 'rtl'`). |
| `t(key, dictionaryOverride?)` | Traduz chave tipada usando cadeia de fallback de idioma. |
| `formatNumber(value, options?)` | Formata números com `Intl.NumberFormat` no `locale` resolvido. |
| `formatDate(value, options?)` | Formata datas/horas com `Intl.DateTimeFormat` no `locale` resolvido. |
| `refresh(notifyIfChanged?)` | Reavalia `[lang]` / `[dir]` do DOM e dispara `requestUpdate()`. |

---

## Documentação Relacionada

- [ADR-004: Internationalization (i18n) & Localization (l10n) Architecture](../architecture/004-internationalization-and-localization.md)
- [Internationalization (i18n) & Localization Roadmap](../roadmap/i18n-roadmap.md)
- [`FzlBaseController`](./base.md)
