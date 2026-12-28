import { LitElement, html, css } from 'lit'
import '@fzl/webcomponents-lit/button'
import { backendService } from '../src/services/backend-service.js'
import { I18nController } from '../src/services/i18n-controller.js'

/** Página inicial do app de demonstração deste próprio repositório: explica
 *  o propósito do appshell e resume os parâmetros de configuração atuais
 *  (lidos das variáveis de ambiente). Não faz parte do shell — é o exemplo
 *  de "home" que um app consumidor passa via createAppShell({ home }). */
export class HomeView extends LitElement {
  constructor() {
    super()
    this._i18n = new I18nController(this)
  }
  static styles = css`
    :host {
      display: block;
      max-width: 720px;
      margin: 0 auto;
      padding: 16px 24px 64px;
    }
    h1 {
      font-size: 1.6rem;
      margin: 0 0 4px;
    }
    .subtitle {
      color: var(--md-sys-color-on-surface-variant);
      margin: 0 0 24px;
    }
    h2 {
      font-size: 1.05rem;
      margin: 32px 0 8px;
    }
    p {
      line-height: 1.6;
      color: var(--md-sys-color-on-surface);
    }
    ul {
      line-height: 1.6;
      padding-left: 20px;
    }
    .config-card {
      margin-top: 12px;
      padding: 16px;
      border: 1px solid var(--md-sys-color-outline);
      border-radius: 12px;
      background: var(--md-sys-color-surface-variant);
    }
    .config-card dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 4px 16px;
      margin: 0;
    }
    .config-card dt {
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.85rem;
    }
    .config-card dd {
      margin: 0;
      font-family: monospace;
      word-break: break-all;
    }
    .config-card dd.unset {
      font-family: inherit;
      font-style: italic;
      color: var(--md-sys-color-error);
    }
    .config-card a {
      display: inline-block;
      margin-top: 12px;
    }
    code {
      background: var(--md-sys-color-surface-variant);
      color: var(--md-sys-color-on-surface-variant);
      padding: 1px 4px;
      border-radius: 4px;
    }
  `

  render() {
    const api = backendService.list().find((b) => b.name === 'api')
    const baseUrl = api?.url ?? ''
    const t = (k, p) => this._i18n.t(k, p)
    return html`
      <h1>${t('demo.home.title')}</h1>
      <p class="subtitle">${t('demo.home.subtitle')}</p>

      <p>
        ${t('demo.home.introPrefix')}<strong>appshell</strong>${t('demo.home.introMid')}<strong>fzlbpms-funds</strong>${t('demo.home.introSuffix')}
      </p>

      <p>
        ${t('demo.home.stackPrefix')}<strong>${t('demo.home.stackWebComponents')}</strong> (<a href="https://lit.dev" target="_blank" rel="noopener">Lit</a>
        + <a href="https://github.com/material-components/material-web" target="_blank" rel="noopener">Material Web</a>${t('demo.home.stackEmpacotado')}<a href="https://vitejs.dev" target="_blank" rel="noopener">Vite</a>${t('demo.home.stackInstallable')}<strong>PWA</strong>${t('demo.home.stackSuffix')}
      </p>

      <h2>${t('demo.home.configHeading')}</h2>
      <p>
        ${t('demo.home.configPrefix')}<code>appshell.config.js</code>${t('demo.home.configMid1')}<code>VITE_APPSHELL_*</code>${t('demo.home.configSee')}<code>.env.example</code>${t('demo.home.configMid2')}<em>${t('demo.home.configScreen')}</em>${t('demo.home.configMid3')}
      </p>

      <div class="config-card">
        <dl>
          <dt>${t('demo.home.backendAddrLabel')}</dt>
          <dd class=${baseUrl ? '' : 'unset'}>
            ${baseUrl || t('demo.home.backendUnset')}
          </dd>
        </dl>
        <a href="#/config/backend">${t('demo.home.backendViewLink')}</a>
      </div>

      <h2>${t('demo.home.componentsHeading')}</h2>
      <p>
        ${t('demo.home.compPrefix')}<code>@fzl/webcomponents-lit</code>${t('demo.home.compMid')}<code>fzl-fund-ui</code>${t('demo.home.compSuffix')}
      </p>
      <fzl-lit-button variant="primary">fzl-lit-button</fzl-lit-button>
      <p>
        ${t('demo.home.compDocsPrefix')}<a href="#/componentes">${t('demo.home.compDocsLink')}</a>${t('demo.home.compDocsSuffix')}
      </p>
    `
  }
}

customElements.define('home-view', HomeView)
