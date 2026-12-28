import { LitElement, css, html } from 'lit'
import { I18nController } from '../services/i18n-controller.js'
import { installService } from '../services/install-service.js'

/**
 * Banner não intrusivo que convida o usuário a instalar o PWA ao abrir o app.
 * Segue o padrão WCAG de `<consent-banner>` (em fluxo, sem trap de foco nem
 * backdrop modal bloqueante) e respeita a escolha de dispensa ou o modo iOS
 * Safari com instruções de "Adicionar à Tela de Início".
 */
export class InstallPromptBanner extends LitElement {
  static properties = {
    appName: { type: String },
    mode: { type: String },
    service: { attribute: false },
    _busy: { state: true },
  }

  static styles = css`
    :host {
      display: block;
    }

    .banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem 1.25rem;
      padding: 0.75rem 1.25rem;
      background: var(--md-sys-color-primary-container, #e0f2fe);
      color: var(--md-sys-color-on-primary-container, #0c4a6e);
      border-bottom: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      font-size: 0.9rem;
    }

    .info {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      flex: 1 1 260px;
      min-width: 0;
    }

    .icon-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--md-sys-color-primary, #0284c7);
      color: var(--md-sys-color-on-primary, #ffffff);
      flex: 0 0 auto;
    }

    .copy {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      min-width: 0;
    }

    .title {
      font-weight: 600;
      font-size: 0.95rem;
      line-height: 1.3;
    }

    .description {
      margin: 0;
      line-height: 1.4;
      opacity: 0.92;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      flex: 0 0 auto;
    }
  `

  constructor() {
    super()
    this.appName = 'App'
    this.mode = 'native'
    this.service = installService
    this._busy = false
    this._i18n = new I18nController(this)
  }

  async _onInstall() {
    if (this._busy) return
    this._busy = true
    try {
      const res = await this.service?.promptInstall?.()
      this.dispatchEvent(new CustomEvent('install-accept', { detail: res, bubbles: true, composed: true }))
    } finally {
      this._busy = false
    }
  }

  _onDismiss() {
    this.service?.dismiss?.()
    this.dispatchEvent(new CustomEvent('install-dismiss', { bubbles: true, composed: true }))
  }

  render() {
    const isIos = this.mode === 'ios'
    const appTitle = this.appName?.trim() || 'App'
    const title = this._i18n.t('pwa.installTitle', { appName: appTitle })
    const description = isIos ? this._i18n.t('pwa.installBodyIos') : this._i18n.t('pwa.installBodyNative')

    return html`
      <aside class="banner" role="region" aria-label=${this._i18n.t('pwa.installBannerAriaLabel')}>
        <div class="info">
          <span class="icon-badge" aria-hidden="true">
            <md-icon>${isIos ? 'ios_share' : 'install_mobile'}</md-icon>
          </span>
          <div class="copy">
            <span class="title">${title}</span>
            <p class="description">${description}</p>
          </div>
        </div>
        <div class="actions">
          ${isIos
            ? html`
                <md-filled-button @click=${this._onDismiss}>${this._i18n.t('pwa.installIosAcknowledge')}</md-filled-button>
              `
            : html`
                <md-text-button ?disabled=${this._busy} @click=${this._onDismiss}>
                  ${this._i18n.t('pwa.installDismiss')}
                </md-text-button>
                <md-filled-button ?disabled=${this._busy} @click=${this._onInstall}>
                  <md-icon slot="icon">download</md-icon>
                  ${this._i18n.t('pwa.installAction')}
                </md-filled-button>
              `}
        </div>
      </aside>
    `
  }
}

customElements.define('install-prompt-banner', InstallPromptBanner)
