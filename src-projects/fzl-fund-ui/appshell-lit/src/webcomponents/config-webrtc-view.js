import { LitElement, html, css } from 'lit'
import { announce } from '../a11y/index.js'
import { configSource } from '../app-config.js'
import { webrtcService } from '../services/webrtc-service.js'
import { I18nController } from '../services/i18n-controller.js'

/**
 * Config > Áudio, Vídeo & WebRTC — diagnóstico de capacidades WebRTC,
 * preferências de dispositivos locais (câmera, microfone e saída de áudio)
 * e configuração do modo de sinalização. Carrega `<fzl-webrtc-device-check>`
 * sob demanda apenas quando WebRTC está habilitado no app.
 */
export class ConfigWebRtcView extends LitElement {
  static properties = {
    _prefs: { state: true },
    _cfg: { state: true },
    _status: { state: true },
    _diag: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 760px;
      margin: 0 auto;
      padding: 16px 24px 64px;
      color: var(--md-sys-color-on-surface, #1d1b20);
    }
    h1 {
      font-size: 1.5rem;
      margin: 0 0 6px;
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
    .card {
      margin-bottom: 20px;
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
    }
    dt {
      color: var(--md-sys-color-on-surface-variant, #49454f);
    }
    dd {
      margin: 0;
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .ok {
      color: var(--md-sys-color-primary, #006a6a);
    }
    .warn {
      color: var(--md-sys-color-error, #b3261e);
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 14px;
    }
    .field label {
      font-size: 0.875rem;
      font-weight: 600;
    }
    .field select,
    .field input {
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid var(--md-sys-color-outline, #79747e);
      background: var(--md-sys-color-surface, #ffffff);
      color: inherit;
      font: inherit;
      font-size: 0.9rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }
    .links {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 8px;
    }
    .status {
      margin-top: 12px;
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--md-sys-color-primary-container, #e0f2f1);
      color: var(--md-sys-color-on-primary-container, #004d40);
      font-size: 0.875rem;
    }
    .brave-callout {
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 10px;
      background: #fff7ed;
      border: 1px solid #fdba74;
      color: #7c2d12;
      font-size: 0.875rem;
      line-height: 1.5;
    }
  `

  constructor() {
    super()
    this._prefs = webrtcService.getPreferences()
    this._cfg = webrtcService.getConfig()
    this._statusKey = ''
    this._diag = null
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._refresh()
    import('@fzl/webcomponents-lit/webrtc-device-check').catch(() => {})
    this._unsubscribe = webrtcService.subscribe(() => this._refresh())
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsubscribe?.()
  }

  _refresh() {
    this._prefs = webrtcService.getPreferences()
    this._cfg = webrtcService.getConfig()
    Promise.resolve(webrtcService.diagnoseBrowser())
      .then((diag) => {
        this._diag = diag
      })
      .catch(() => {})
  }

  _savePrefs(e) {
    e?.preventDefault()
    this._prefs = webrtcService.setPreferences({
      preferredSignalingMode: this._prefs.preferredSignalingMode,
      signalingUrlOverride: this._prefs.signalingUrlOverride,
    })
    this._statusKey = 'webrtc.prefsSaved'
    announce(this._i18n.t(this._statusKey))
  }

  _resetPrefs() {
    this._prefs = webrtcService.resetPreferences()
    this._statusKey = 'webrtc.prefsReset'
    announce(this._i18n.t(this._statusKey))
  }

  _onDeviceChange(e) {
    const { audioDeviceId = '', videoDeviceId = '', audioOutputId = '' } = e?.detail ?? {}
    this._prefs = webrtcService.setPreferences({
      audioDeviceId,
      videoDeviceId,
      audioOutputId,
    })
    this._statusKey = 'webrtc.devicesUpdated'
    announce(this._i18n.t(this._statusKey))
  }

  render() {
    const cfg = this._cfg
    const signalingSource = configSource('webrtc.signalingUrl')
    const iceList = Array.isArray(cfg?.iceServers) && cfg.iceServers.length > 0
      ? cfg.iceServers.join(', ')
      : 'stun:stun.l.google.com:19302'

    return html`
      <h1>${this._i18n.t('webrtc.heading')}</h1>
      <p class="hint">
        ${this._i18n.t('webrtc.introPrefix')}<code>appshell.config.js</code>${this._i18n.t('webrtc.introSuffix')}
      </p>

      <section class="card" aria-labelledby="webrtc-cap-heading">
        <h2 id="webrtc-cap-heading">${this._i18n.t('webrtc.capabilitiesHeading')}</h2>
        <dl>
          <dt>${this._i18n.t('webrtc.peerConnectionLabel')}:</dt>
          <dd class=${webrtcService.isSupported() ? 'ok' : 'warn'}>
            ${webrtcService.isSupported() ? this._i18n.t('webrtc.supported') : this._i18n.t('webrtc.peerUnsupported')}
          </dd>

          <dt>${this._i18n.t('webrtc.mediaLabel')}:</dt>
          <dd class=${webrtcService.isMediaSupported() ? 'ok' : 'warn'}>
            ${webrtcService.isMediaSupported() ? this._i18n.t('webrtc.supported') : this._i18n.t('webrtc.mediaUnavailable')}
          </dd>

          <dt>${this._i18n.t('webrtc.screenShareLabel')}:</dt>
          <dd class=${webrtcService.isScreenShareSupported() ? 'ok' : 'warn'}>
            ${webrtcService.isScreenShareSupported() ? this._i18n.t('webrtc.supported') : this._i18n.t('webrtc.screenUnavailable')}
          </dd>

          <dt>${this._i18n.t('webrtc.dataChannelLabel')}:</dt>
          <dd class=${webrtcService.isDataChannelSupported() ? 'ok' : 'warn'}>
            ${webrtcService.isDataChannelSupported() ? this._i18n.t('webrtc.supported') : this._i18n.t('webrtc.unavailable')}
          </dd>

          <dt>${this._i18n.t('webrtc.stunTurnLabel')}:</dt>
          <dd><code>${iceList}</code></dd>

          <dt>${this._i18n.t('webrtc.signalingLabel')}:</dt>
          <dd>
            ${cfg?.signalingUrl ? html`<code>${cfg.signalingUrl}</code>` : this._i18n.t('webrtc.signalingEmpty')}
            ${signalingSource ? html` <span style="font-weight: normal; font-size: 0.8rem;">(${this._i18n.t('webrtc.sourcePrefix')}: ${signalingSource})</span>` : ''}
          </dd>

          <dt>${this._i18n.t('webrtc.keepAwakeLabel')}:</dt>
          <dd>${cfg?.keepAwakeDuringCall !== false ? this._i18n.t('webrtc.keepAwakeOn') : this._i18n.t('webrtc.keepAwakeOff')}</dd>

          ${this._diag
            ? html`
                <dt>${this._i18n.t('webrtc.browserDetectedLabel')}:</dt>
                <dd>${this._diag.browserName}</dd>

                <dt>${this._i18n.t('webrtc.execModeLabel')}:</dt>
                <dd>${this._diag.isPwaStandalone ? this._i18n.t('webrtc.modePwaStandalone') : this._i18n.t('webrtc.modeBrowserTab')}</dd>

                <dt>${this._i18n.t('webrtc.secureContextLabel')}:</dt>
                <dd class=${this._diag.isSecureContext ? 'ok' : 'warn'}>
                  ${this._diag.isSecureContext
                    ? this._i18n.t('webrtc.secureYes', { origin: this._diag.origin || this._diag.protocol || 'https:' })
                    : this._i18n.t('webrtc.secureNo', { origin: this._diag.origin || 'HTTP' })}
                </dd>
              `
            : ''}
        </dl>
        ${this._diag?.isBrave && this._diag?.isPwaStandalone
          ? html`
              <div class="brave-callout" role="note">
                <strong>${this._i18n.t('webrtc.braveCalloutTitle')}</strong> ${this._i18n.t('webrtc.braveCalloutPart1')}<code>host</code>${this._i18n.t('webrtc.braveCalloutPart2')}<code>Ctrl + T</code>${this._i18n.t('webrtc.braveCalloutPart3')}<code>brave://settings/privacy</code>${this._i18n.t('webrtc.braveCalloutPart4')}<strong>${this._i18n.t('webrtc.braveCalloutPolicyName')}</strong>${this._i18n.t('webrtc.braveCalloutPart5')}<strong>${this._i18n.t('webrtc.braveCalloutPolicyValue')}</strong>${this._i18n.t('webrtc.braveCalloutPart6')}<em>${this._i18n.t('webrtc.braveCalloutEmAction')}</em>.
              </div>
            `
          : ''}
      </section>

      <section class="card" aria-labelledby="webrtc-prefs-heading">
        <h2 id="webrtc-prefs-heading">${this._i18n.t('webrtc.prefsHeading')}</h2>
        <form @submit=${this._savePrefs}>
          <div class="field">
            <label for="webrtc-pref-mode">${this._i18n.t('webrtc.modeSelectLabel')}</label>
            <select
              id="webrtc-pref-mode"
              .value=${this._prefs.preferredSignalingMode}
              @change=${(e) => (this._prefs = { ...this._prefs, preferredSignalingMode: e.target.value })}
            >
              <option value="broadcast">${this._i18n.t('webrtc.modeBroadcast')}</option>
              <option value="manual">${this._i18n.t('webrtc.modeManual')}</option>
              <option value="websocket">${this._i18n.t('webrtc.modeWebsocket')}</option>
            </select>
          </div>

          <div class="field">
            <label for="webrtc-pref-url">${this._i18n.t('webrtc.wsOverrideLabel')}</label>
            <input
              id="webrtc-pref-url"
              type="url"
              placeholder=${this._i18n.t('webrtc.wsOverridePlaceholder')}
              .value=${this._prefs.signalingUrlOverride || ''}
              @input=${(e) => (this._prefs = { ...this._prefs, signalingUrlOverride: e.target.value })}
            />
          </div>

          <div class="actions">
            <md-outlined-button type="submit">${this._i18n.t('webrtc.savePrefs')}</md-outlined-button>
            <md-text-button type="button" @click=${this._resetPrefs}>${this._i18n.t('common.restoreDefaults')}</md-text-button>
          </div>
        </form>
        ${this._statusKey ? html`<div class="status" role="status">${this._i18n.t(this._statusKey)}</div>` : ''}
      </section>

      <section class="card" aria-labelledby="webrtc-devices-heading">
        <h2 id="webrtc-devices-heading">${this._i18n.t('webrtc.devicesHeading')}</h2>
        <fzl-webrtc-device-check
          .iceServers=${iceList}
          .audioDeviceId=${this._prefs.audioDeviceId || ''}
          .videoDeviceId=${this._prefs.videoDeviceId || ''}
          .audioOutputId=${this._prefs.audioOutputId || ''}
          @fzl-device-change=${this._onDeviceChange}
        ></fzl-webrtc-device-check>
      </section>

      <section class="card" aria-labelledby="webrtc-demos-heading">
        <h2 id="webrtc-demos-heading">${this._i18n.t('webrtc.demosHeading')}</h2>
        <div class="links">
          <md-outlined-button href="#/componentes/webrtc-call">
            ${this._i18n.t('webrtc.openCallDemo')}
          </md-outlined-button>
          <md-outlined-button href="#/componentes/webrtc-data-channel">
            ${this._i18n.t('webrtc.openDataDemo')}
          </md-outlined-button>
        </div>
      </section>

      <section class="card" aria-labelledby="webrtc-tutorial-heading">
        <h2 id="webrtc-tutorial-heading">${this._i18n.t('webrtc.tutorialHeading')}</h2>
        <p class="hint" style="margin-bottom: 12px;">
          ${this._i18n.t('webrtc.tutorialIntro')}
        </p>
        <video
          controls
          preload="metadata"
          style="width: 100%; border-radius: 10px; background: #0f172a; display: block;"
          aria-label=${this._i18n.t('webrtc.tutorialAriaLabel')}
        >
          <source src="tutorials/webrtc-cross-device-tutorial.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="tutorials/webrtc-cross-device-tutorial.pt-BR.vtt"
            srclang="pt-BR"
            label="Português (Brasil)"
            default
          />
          <track
            kind="captions"
            src="tutorials/webrtc-cross-device-tutorial.en.vtt"
            srclang="en"
            label="English"
          />
          ${this._i18n.t('webrtc.tutorialUnsupported')}
        </video>
        <details style="margin-top: 12px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);">
          <summary style="font-weight: 600; cursor: pointer;">
            ${this._i18n.t('webrtc.tutorialTranscriptSummary')}
          </summary>
          <ol style="margin: 10px 0 0; padding-left: 20px; font-size: 0.875rem; line-height: 1.55;">
            <li><strong>${this._i18n.t('webrtc.tutorialStep1Title')} (<code>#/config/webrtc</code>):</strong> ${this._i18n.t('webrtc.tutorialStep1Body')}</li>
            <li><strong>${this._i18n.t('webrtc.tutorialStep2Title')}</strong> (<code>#/componentes/webrtc-call</code>) — ${this._i18n.t('webrtc.tutorialStep2Body')}</li>
            <li><strong>${this._i18n.t('webrtc.tutorialStep3Title')}</strong> ${this._i18n.t('webrtc.tutorialStep3Body')}</li>
            <li><strong>${this._i18n.t('webrtc.tutorialStep4Title')}</strong> ${this._i18n.t('webrtc.tutorialStep4Body')}</li>
            <li><strong>${this._i18n.t('webrtc.tutorialStep5Title')} (<code>wss://</code>):</strong> ${this._i18n.t('webrtc.tutorialStep5Body')}</li>
          </ol>
        </details>
      </section>
    `
  }
}

customElements.define('config-webrtc-view', ConfigWebRtcView)
