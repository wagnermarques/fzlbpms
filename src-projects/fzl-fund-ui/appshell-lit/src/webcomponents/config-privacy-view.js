import { LitElement, html, css } from 'lit'
import { consentService } from '../services/consent-service.js'
import { appConfig } from '../app-config.js'
import { I18nController } from '../services/i18n-controller.js'

/**
 * Config > Privacidade — Gestão de consentimento (LGPD / GDPR / Google Consent Mode v2).
 *
 * Permite ao usuário revisar e alternar o consentimento de telemetria e cookies.
 * Revogar desliga imediatamente o envio ao GA4 e expurga os cookies _ga.
 * Apresenta a declaração transparente de cookies e armazenamento local utilizados pelo app.
 * Caso integrado a uma CMP externa (como Cookiebot), disponibiliza a reabertura do diálogo.
 */
export class ConfigPrivacyView extends LitElement {
  static properties = {
    privacyUrl: {},
    _consent: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 720px;
      margin: 0 auto;
      padding: 16px 24px 64px;
    }
    h1 {
      font-size: 1.5rem;
      margin: 0 0 4px;
      color: var(--md-sys-color-on-surface);
    }
    .breadcrumb {
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.85rem;
      margin: 0 0 24px;
    }
    .card {
      padding: 16px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-radius: 8px;
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      margin-bottom: 24px;
    }
    label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      font-size: 1rem;
      font-weight: 500;
      color: var(--md-sys-color-on-surface);
      cursor: pointer;
    }
    .hint {
      margin-top: 10px;
      font-size: 0.875rem;
      color: var(--md-sys-color-on-surface-variant);
      line-height: 1.4;
    }
    .cmp-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 4px;
      background: var(--md-sys-color-secondary-container, #e2e8f0);
      color: var(--md-sys-color-on-secondary-container, #1e293b);
      margin-bottom: 12px;
    }
    h2 {
      font-size: 1.15rem;
      margin: 28px 0 12px;
      color: var(--md-sys-color-on-surface);
    }
    .cookie-table-container {
      overflow-x: auto;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-radius: 8px;
      margin-top: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.85rem;
    }
    th,
    td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
    }
    th {
      background: var(--md-sys-color-surface-container, #f1f5f9);
      color: var(--md-sys-color-on-surface);
      font-weight: 600;
    }
    tr:last-child td {
      border-bottom: none;
    }
    td code {
      font-size: 0.8rem;
      background: rgba(0, 0, 0, 0.05);
      padding: 2px 4px;
      border-radius: 4px;
    }
    a {
      color: var(--md-sys-color-primary);
    }
    .cookiebot-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px;
      border: 1px dashed var(--md-sys-color-outline, #94a3b8);
      border-radius: 6px;
      margin-top: 16px;
      background: var(--md-sys-color-surface, #ffffff);
    }
  `

  constructor() {
    super()
    this._consent = consentService.get()
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._unsubscribe = consentService.subscribe((value) => (this._consent = value))
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsubscribe?.()
  }

  _statusText() {
    if (this._consent === 'granted') return this._i18n.t('privacy.statusGranted')
    if (this._consent === 'denied') return this._i18n.t('privacy.statusDenied')
    return this._i18n.t('privacy.statusUnanswered')
  }

  _getCmpProvider() {
    const cmp = appConfig.config?.analytics?.cmp
    if (cmp === 'cookiebot') return this._i18n.t('privacy.cmpCookiebot')
    if (cmp === 'custom') return this._i18n.t('privacy.cmpCustom')
    return this._i18n.t('privacy.cmpInternal')
  }

  _openCookiebot() {
    if (typeof window !== 'undefined' && window.Cookiebot) {
      window.Cookiebot.renew()
    }
  }

  render() {
    const isCookiebot = appConfig.config?.analytics?.cmp === 'cookiebot' || (typeof window !== 'undefined' && Boolean(window.Cookiebot))

    return html`
      <h1>${this._i18n.t('privacy.heading')}</h1>
      <p class="breadcrumb">${this._i18n.t('nav.configDrawer')} &gt; ${this._i18n.t('nav.privacyDrawer')}</p>

      <div class="cmp-badge">
        <span>${this._i18n.t('privacy.cmpBadgePrefix')} ${this._getCmpProvider()}</span>
      </div>

      <div class="card">
        <label>
          ${this._i18n.t('privacy.analyticsToggleLabel')}
          <md-switch
            ?selected=${this._consent === 'granted'}
            @change=${(e) => consentService.set(e.target.selected ? 'granted' : 'denied')}
          ></md-switch>
        </label>
        <p class="hint">
          ${this._statusText()} ${this._i18n.t('privacy.analyticsDetail')}
          ${this.privacyUrl
            ? html`<br /><a href=${this.privacyUrl} target="_blank" rel="noopener">${this._i18n.t('privacy.fullPolicy')}</a>`
            : ''}
        </p>

        ${isCookiebot
          ? html`
              <div class="cookiebot-box">
                <span style="font-size: 0.85rem;">${this._i18n.t('privacy.cookiebotManage')}</span>
                <md-outlined-button type="button" @click=${this._openCookiebot}>
                  ${this._i18n.t('privacy.cookiebotOpen')}
                </md-outlined-button>
              </div>
            `
          : ''}
      </div>

      <h2>${this._i18n.t('privacy.cookiesHeading')}</h2>
      <p class="hint">
        ${this._i18n.t('privacy.cookiesHint')}
      </p>

      <div class="cookie-table-container">
        <table>
          <thead>
            <tr>
              <th>${this._i18n.t('privacy.colIdentifier')}</th>
              <th>${this._i18n.t('privacy.colType')}</th>
              <th>${this._i18n.t('privacy.colCategory')}</th>
              <th>${this._i18n.t('privacy.colDuration')}</th>
              <th>${this._i18n.t('privacy.colPurpose')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>_ga</code>, <code>_ga_*</code></td>
              <td>${this._i18n.t('privacy.typeCookie')}</td>
              <td>${this._i18n.t('privacy.catStats')}</td>
              <td>${this._i18n.t('privacy.dur2Years')}</td>
              <td>${this._i18n.t('privacy.purpGa')}</td>
            </tr>
            <tr>
              <td><code>*:auth:session</code></td>
              <td>${this._i18n.t('privacy.typeLocalStorage')}</td>
              <td>${this._i18n.t('privacy.catEssential')}</td>
              <td>${this._i18n.t('privacy.durSession')}</td>
              <td>${this._i18n.t('privacy.purpAuth')}</td>
            </tr>
            <tr>
              <td><code>*:a11y:preferences</code></td>
              <td>${this._i18n.t('privacy.typeLocalStorage')}</td>
              <td>${this._i18n.t('privacy.catPreferences')}</td>
              <td>${this._i18n.t('privacy.durPersistent')}</td>
              <td>${this._i18n.t('privacy.purpA11y')}</td>
            </tr>
            <tr>
              <td><code>*:i18n:locale</code></td>
              <td>${this._i18n.t('privacy.typeLocalStorage')}</td>
              <td>${this._i18n.t('privacy.catPreferences')}</td>
              <td>${this._i18n.t('privacy.durPersistent')}</td>
              <td>${this._i18n.t('privacy.purpI18n')}</td>
            </tr>
            <tr>
              <td><code>*:consent:analytics</code></td>
              <td>${this._i18n.t('privacy.typeLocalStorage')}</td>
              <td>${this._i18n.t('privacy.catEssential')}</td>
              <td>${this._i18n.t('privacy.durPersistent')}</td>
              <td>${this._i18n.t('privacy.purpConsent')}</td>
            </tr>
            <tr>
              <td><code>*:organization:config</code></td>
              <td>${this._i18n.t('privacy.typeLocalStorage')}</td>
              <td>${this._i18n.t('privacy.catPreferences')}</td>
              <td>${this._i18n.t('privacy.durPersistent')}</td>
              <td>${this._i18n.t('privacy.purpOrg')}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>${this._i18n.t('privacy.oauthHeading')}</h2>
      <p class="hint">
        ${this._i18n.t('privacy.oauthIntroPrefix')}<code>&lt;fzl-document-picker&gt;</code>${this._i18n.t('privacy.oauthIntroSuffix')}
      </p>

      <div class="cookie-table-container">
        <table>
          <thead>
            <tr>
              <th>${this._i18n.t('privacy.colFeature')}</th>
              <th>${this._i18n.t('privacy.colScope')}</th>
              <th>${this._i18n.t('privacy.colData')}</th>
              <th>${this._i18n.t('privacy.colGuarantee')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>${this._i18n.t('privacy.oauthGoogleFeature')}</td>
              <td><code>openid profile email</code></td>
              <td>${this._i18n.t('privacy.oauthGoogleData')}</td>
              <td>${this._i18n.t('privacy.oauthGoogleGuarantee')}</td>
            </tr>
            <tr>
              <td>${this._i18n.t('privacy.oauthDriveFeature')}</td>
              <td><code>https://www.googleapis.com/auth/drive.file</code></td>
              <td>${this._i18n.t('privacy.oauthDriveData')}</td>
              <td>
                <strong>${this._i18n.t('privacy.oauthDriveGuaranteeStrong')}</strong>
                ${this._i18n.t('privacy.oauthDriveGuaranteeRest')}
              </td>
            </tr>
            <tr>
              <td>${this._i18n.t('privacy.oauthMsFeature')}</td>
              <td><code>User.Read</code> / <code>Files.ReadWrite</code></td>
              <td>${this._i18n.t('privacy.oauthMsData')}</td>
              <td>${this._i18n.t('privacy.oauthMsGuarantee')}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `
  }
}

customElements.define('config-privacy-view', ConfigPrivacyView)
