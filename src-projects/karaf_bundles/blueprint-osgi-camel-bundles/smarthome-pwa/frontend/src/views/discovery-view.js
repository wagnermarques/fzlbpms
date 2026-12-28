import { LitElement, css, html } from 'lit'
import '@fzl/webcomponents-lit/button'
import { I18nController } from 'fzl-fund-appshell--lit'

export class SmarthomeDiscoveryView extends LitElement {
  static properties = {
    durationSeconds: { state: true },
    autoCreate: { state: true },
    subnet: { state: true },
    busy: { state: true },
    statusText: { state: true },
    udpResult: { state: true },
    tcpResult: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 1040px;
      margin: 0 auto;
      padding: 16px 20px 64px;
    }
    h1 {
      margin: 0;
      font-size: 1.55rem;
    }
    .subtitle {
      margin: 4px 0 18px;
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.92rem;
    }
    .panel {
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-radius: 14px;
      padding: 16px 18px;
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      margin-bottom: 16px;
    }
    .panel h2 {
      margin: 0 0 12px;
      font-size: 1.05rem;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 10px;
      margin-bottom: 10px;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.8rem;
      color: var(--md-sys-color-on-surface-variant);
    }
    label.inline {
      flex-direction: row;
      align-items: center;
      gap: 6px;
      padding-bottom: 8px;
    }
    input[type='number'],
    input[type='text'] {
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
      color: var(--md-sys-color-on-surface, #0f172a);
      font: inherit;
    }
    .status {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.82rem;
      color: var(--md-sys-color-on-surface-variant);
      margin: 8px 0;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 8px 0;
    }
    .badge {
      font-size: 0.74rem;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--md-sys-color-secondary-container, #e0f2fe);
      color: var(--md-sys-color-on-secondary-container, #0c4a6e);
      font-weight: 600;
    }
    .badge.ok {
      background: #dcfce7;
      color: #14532d;
    }
    .badge.warn {
      background: #fef3c7;
      color: #78350f;
    }
    pre {
      margin: 10px 0 0;
      padding: 10px;
      border-radius: 8px;
      background: var(--md-sys-color-surface, #ffffff);
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      font-size: 0.78rem;
      overflow-x: auto;
    }
  `

  constructor() {
    super()
    this._i18n = new I18nController(this)
    this.durationSeconds = 8
    this.autoCreate = true
    this.subnet = '192.168.3.0/24'
    this.busy = false
    this.statusText = ''
    this.udpResult = null
    this.tcpResult = null
  }

  async _runUdp(sync) {
    this.busy = true
    this.statusText = this._i18n.t('discovery.scanning')
    this.udpResult = null
    try {
      const endpoint = sync ? '/smarthome/scan/sync' : '/smarthome/scan/udp'
      const body = sync
        ? { durationSeconds: Number(this.durationSeconds) || 8, autoCreate: this.autoCreate }
        : { durationSeconds: Number(this.durationSeconds) || 8 }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`)
      this.udpResult = data
      this.statusText = `${data.deviceCount || 0} ${this._i18n.t('discovery.foundDevices')} (${data.elapsedMs}ms)`
    } catch (e) {
      this.statusText = `Error: ${e.message}`
    } finally {
      this.busy = false
    }
  }

  async _runTcp() {
    this.busy = true
    this.statusText = this._i18n.t('discovery.scanning')
    this.tcpResult = null
    try {
      const res = await fetch('/smarthome/scan/tcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subnet: this.subnet, port: 6668, timeoutMs: 350 }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`)
      this.tcpResult = data
      this.statusText = `${data.deviceCount || 0} ${this._i18n.t('discovery.foundDevices')} (${data.elapsedMs}ms)`
    } catch (e) {
      this.statusText = `Error: ${e.message}`
    } finally {
      this.busy = false
    }
  }

  render() {
    const t = (k) => this._i18n.t(k)
    const sync = this.udpResult?.sync
    return html`
      <h1>${t('discovery.title')}</h1>
      <p class="subtitle">${t('discovery.subtitle')}</p>

      <section class="panel">
        <h2>${t('discovery.udpTitle')}</h2>
        <div class="row">
          <label>
            ${t('discovery.durationLabel')}
            <input
              type="number"
              min="2"
              max="30"
              .value=${String(this.durationSeconds)}
              @input=${(e) => (this.durationSeconds = Number(e.target.value) || 8)}
              style="width: 110px"
            />
          </label>
          <label class="inline">
            <input
              type="checkbox"
              .checked=${this.autoCreate}
              @change=${(e) => (this.autoCreate = e.target.checked)}
            />
            ${t('discovery.autoCreate')}
          </label>
          <fzl-lit-button variant="secondary" ?disabled=${this.busy} @click=${() => this._runUdp(false)}>
            ${t('discovery.scanOnly')}
          </fzl-lit-button>
          <fzl-lit-button variant="primary" ?disabled=${this.busy} @click=${() => this._runUdp(true)}>
            ${t('discovery.scanAndSync')}
          </fzl-lit-button>
        </div>

        ${sync
          ? html`
              <div class="badges">
                <span class="badge ok">${t('discovery.updated')}: ${sync.updatedCount}</span>
                <span class="badge ok">${t('discovery.created')}: ${sync.createdCount}</span>
                <span class="badge">${t('discovery.unchanged')}: ${sync.unchangedCount}</span>
                <span class="badge warn">${t('discovery.unregistered')}: ${sync.unregisteredCount}</span>
              </div>
            `
          : ''}
        ${this.udpResult
          ? html`<pre>${JSON.stringify(this.udpResult, null, 2)}</pre>`
          : ''}
      </section>

      <section class="panel">
        <h2>${t('discovery.tcpTitle')}</h2>
        <div class="row">
          <label>
            ${t('discovery.subnetLabel')}
            <input
              type="text"
              .value=${this.subnet}
              @input=${(e) => (this.subnet = e.target.value)}
              style="width: 180px"
            />
          </label>
          <fzl-lit-button variant="primary" ?disabled=${this.busy} @click=${this._runTcp}>
            ${t('discovery.scanTcp')}
          </fzl-lit-button>
        </div>
        ${this.tcpResult
          ? html`<pre>${JSON.stringify(this.tcpResult, null, 2)}</pre>`
          : ''}
      </section>

      ${this.statusText ? html`<div class="status">${this.statusText}</div>` : ''}
    `
  }
}

if (!customElements.get('smarthome-discovery-view')) {
  customElements.define('smarthome-discovery-view', SmarthomeDiscoveryView)
}
