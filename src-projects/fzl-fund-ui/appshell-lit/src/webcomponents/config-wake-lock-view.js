import { LitElement, html, css } from 'lit'
import { announce } from '../a11y/index.js'
import { wakeLockService } from '../services/wake-lock-service.js'
import { I18nController } from '../services/i18n-controller.js'

/**
 * Config > Tela ativa — controla a Screen Wake Lock API (`navigator.wakeLock`)
 * neste aparelho, mantendo a tela acesa enquanto o PWA estiver visível em
 * primeiro plano sem alterar configurações globais do sistema operacional.
 */
export class ConfigWakeLockView extends LitElement {
  static properties = {
    _state: { state: true },
    _busy: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 680px;
      margin: 0 auto;
      padding: 16px 24px 64px;
      color: var(--md-sys-color-on-surface, #1d1b20);
    }
    h1 {
      font-size: 1.5rem;
      margin: 0 0 8px;
    }
    h2 {
      font-size: 1.05rem;
      margin: 0 0 12px;
      color: var(--md-sys-color-primary, #6750a4);
    }
    .hint {
      margin: 0 0 20px;
      font-size: 0.9rem;
      line-height: 1.5;
      color: var(--md-sys-color-on-surface-variant, #49454f);
    }
    .switch-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 48px;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
      background: var(--md-sys-color-surface-container-low, #f7f2fa);
      font-size: 1rem;
      font-weight: 500;
      cursor: pointer;
    }
    .status-card {
      margin: 20px 0;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
      background: var(--md-sys-color-surface, #ffffff);
    }
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 8px 16px;
      margin: 0;
      font-size: 0.9rem;
      line-height: 1.45;
    }
    dt {
      color: var(--md-sys-color-on-surface-variant, #49454f);
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
    .ok {
      color: var(--md-sys-color-primary, #006a6a);
    }
    .warn {
      color: var(--md-sys-color-error, #b3261e);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 16px 0 24px;
    }
    .notes {
      margin: 0;
      padding-left: 20px;
      font-size: 0.875rem;
      line-height: 1.6;
      color: var(--md-sys-color-on-surface-variant, #49454f);
    }
    .notes li + li {
      margin-top: 6px;
    }
  `

  constructor() {
    super()
    this._state = wakeLockService.getState()
    this._busy = false
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._refresh()
    this._unsubscribe = wakeLockService.subscribe(() => this._refresh())
    this._onVisibility = () => this._refresh()
    document.addEventListener('visibilitychange', this._onVisibility)
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsubscribe?.()
    document.removeEventListener('visibilitychange', this._onVisibility)
  }

  _refresh() {
    this._state = wakeLockService.getState()
  }

  async _toggle(e) {
    const turnOn = e.target.selected ?? e.target.hasAttribute('selected')
    this._busy = true
    try {
      if (turnOn) {
        await wakeLockService.enable()
        announce(this._i18n.t('wakeLock.enabledAnnouncement'))
      } else {
        await wakeLockService.disable()
        announce(this._i18n.t('wakeLock.disabledAnnouncement'))
      }
    } finally {
      this._busy = false
      this._refresh()
    }
  }

  async _requestNow() {
    this._busy = true
    try {
      await wakeLockService.request()
      announce(this._i18n.t('wakeLock.requestedAnnouncement'))
    } finally {
      this._busy = false
      this._refresh()
    }
  }

  async _releaseNow() {
    this._busy = true
    try {
      await wakeLockService.release()
      announce(this._i18n.t('wakeLock.releasedAnnouncement'))
    } finally {
      this._busy = false
      this._refresh()
    }
  }

  async _reset() {
    this._busy = true
    try {
      await wakeLockService.reset()
      announce(this._i18n.t('wakeLock.resetAnnouncement'))
    } finally {
      this._busy = false
      this._refresh()
    }
  }

  _lockStatusText(state) {
    if (!state.supported) {
      return this._i18n.t('wakeLock.lockStatusUnsupported')
    }
    if (state.active) {
      return this._i18n.t('wakeLock.lockStatusActive')
    }
    if (state.desired && state.visibilityState !== 'visible') {
      return this._i18n.t('wakeLock.lockStatusWaiting')
    }
    if (state.error) {
      return this._i18n.t('wakeLock.lockStatusError', { name: state.error.name, message: state.error.message })
    }
    return this._i18n.t('wakeLock.lockStatusInactive')
  }

  render() {
    const state = this._state
    return html`
      <h1>${this._i18n.t('wakeLock.heading')}</h1>
      <p class="hint">
        ${this._i18n.t('wakeLock.introPrefix')}<strong>Screen Wake Lock API</strong>${this._i18n.t('wakeLock.introSuffix')}
      </p>

      <label class="switch-row">
        <span>${this._i18n.t('wakeLock.switchLabel')}</span>
        <md-switch
          .selected=${Boolean(state.enabled)}
          ?selected=${Boolean(state.enabled)}
          ?disabled=${this._busy || !state.configured}
          @change=${this._toggle}
        ></md-switch>
      </label>

      <section class="status-card" aria-labelledby="wl-diag-heading">
        <h2 id="wl-diag-heading">${this._i18n.t('wakeLock.diagnosticsHeading')}</h2>
        <dl>
          <dt>${this._i18n.t('wakeLock.apiSupportPrefix')}<code>navigator.wakeLock</code>${this._i18n.t('wakeLock.apiSupportSuffix')}</dt>
          <dd class=${state.supported ? 'ok' : 'warn'}>
            ${state.supported
              ? this._i18n.t('wakeLock.apiSupported')
              : this._i18n.t('wakeLock.apiUnsupported')}
          </dd>

          <dt>${this._i18n.t('wakeLock.devicePrefLabel')}</dt>
          <dd>${state.enabled ? this._i18n.t('wakeLock.devicePrefEnabled') : this._i18n.t('wakeLock.devicePrefDisabled')}</dd>

          <dt>${this._i18n.t('wakeLock.currentLockLabel')}</dt>
          <dd role="status" class=${state.active ? 'ok' : state.error ? 'warn' : ''}>
            ${this._lockStatusText(state)}
          </dd>
        </dl>
      </section>

      <div class="actions">
        ${state.active
          ? html`
              <md-outlined-button ?disabled=${this._busy} @click=${this._releaseNow}>
                ${this._i18n.t('wakeLock.releaseButton')}
              </md-outlined-button>
            `
          : state.supported
            ? html`
                <md-outlined-button ?disabled=${this._busy} @click=${this._requestNow}>
                  ${this._i18n.t('wakeLock.activateButton')}
                </md-outlined-button>
              `
            : ''}
        <md-text-button ?disabled=${this._busy} @click=${this._reset}>
          ${this._i18n.t('common.restoreDefaults')}
        </md-text-button>
      </div>

      <ul class="notes">
        <li>
          <strong>${this._i18n.t('wakeLock.notesReqTitle')}</strong> ${this._i18n.t('wakeLock.notesReqBody')}
        </li>
        <li>
          <strong>${this._i18n.t('wakeLock.notesReleaseTitle')}</strong> ${this._i18n.t('wakeLock.notesReleaseBodyPrefix')}<code>visibilitychange</code>${this._i18n.t('wakeLock.notesReleaseBodySuffix')}
        </li>
        <li>
          <strong>${this._i18n.t('wakeLock.notesRestrictionsTitle')}</strong> ${this._i18n.t('wakeLock.notesRestrictionsBody')}
        </li>
      </ul>
    `
  }
}

customElements.define('config-wake-lock-view', ConfigWakeLockView)
