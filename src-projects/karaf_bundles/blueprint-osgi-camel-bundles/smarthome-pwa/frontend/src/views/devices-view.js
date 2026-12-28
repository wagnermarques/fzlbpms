import { LitElement, css, html } from 'lit'
import '@fzl/webcomponents-lit/button'
import { I18nController, backend, navigate } from 'fzl-fund-appshell--lit'

export class SmarthomeDevicesView extends LitElement {
  static properties = {
    devices: { state: true },
    loading: { state: true },
    error: { state: true },
    query: { state: true },
    selectedRoom: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 1040px;
      margin: 0 auto;
      padding: 16px 20px 64px;
    }
    .header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 18px;
    }
    h1 {
      margin: 0;
      font-size: 1.55rem;
    }
    .subtitle {
      margin: 4px 0 0;
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.92rem;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 18px;
    }
    input,
    select {
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
      color: var(--md-sys-color-on-surface, #0f172a);
      font: inherit;
      font-size: 0.9rem;
    }
    input {
      flex: 1 1 220px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 14px;
    }
    .card {
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-radius: 14px;
      padding: 16px;
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }
    .device-name {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
    }
    .meta {
      font-size: 0.82rem;
      color: var(--md-sys-color-on-surface-variant);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .badge {
      font-size: 0.72rem;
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
    .empty,
    .error-box {
      padding: 20px;
      border-radius: 12px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      text-align: center;
    }
    .error-box {
      border-color: var(--md-sys-color-error, #dc2626);
      color: var(--md-sys-color-error, #dc2626);
    }
    .actions {
      margin-top: 6px;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    a.link {
      font-size: 0.84rem;
      color: var(--md-sys-color-primary, #0284c7);
      text-decoration: none;
      font-weight: 500;
    }
    a.link:hover {
      text-decoration: underline;
    }
  `

  constructor() {
    super()
    this._i18n = new I18nController(this)
    this.devices = []
    this.loading = false
    this.error = ''
    this.query = ''
    this.selectedRoom = ''
  }

  connectedCallback() {
    super.connectedCallback()
    this.loadDevices()
  }

  async loadDevices() {
    this.loading = true
    this.error = ''
    try {
      const api = backend('api')
      const data = await api.get('/devices')
      this.devices = Array.isArray(data?.devices) ? data.devices : []
    } catch (e) {
      try {
        const res = await fetch('/smarthome/devices', { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        this.devices = Array.isArray(data?.devices) ? data.devices : []
      } catch (fallbackErr) {
        this.error = `${this._i18n.t('devices.error')}: ${fallbackErr.message || e.message}`
      }
    } finally {
      this.loading = false
    }
  }

  _rooms() {
    const set = new Set()
    this.devices.forEach((d) => {
      set.add((d.room || '').trim() || this._i18n.t('devices.unassigned'))
    })
    return Array.from(set).sort()
  }

  _filteredDevices() {
    const q = this.query.trim().toLowerCase()
    const unassigned = this._i18n.t('devices.unassigned')
    return this.devices.filter((d) => {
      const roomLabel = (d.room || '').trim() || unassigned
      if (this.selectedRoom && roomLabel !== this.selectedRoom) return false
      if (!q) return true
      return [d.name, d.room, d.brand, d.protocol, d.ipAddress, d.externalId]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }

  render() {
    const t = (k) => this._i18n.t(k)
    const rooms = this._rooms()
    const list = this._filteredDevices()

    return html`
      <div class="header">
        <div>
          <h1>${t('devices.title')}</h1>
          <p class="subtitle">${t('devices.subtitle')}</p>
        </div>
        <div class="actions">
          <fzl-lit-button variant="secondary" @click=${() => navigate('/discovery')}>
            ${t('devices.goDiscovery')}
          </fzl-lit-button>
          <fzl-lit-button variant="primary" ?disabled=${this.loading} @click=${this.loadDevices}>
            ${t('devices.refresh')}
          </fzl-lit-button>
        </div>
      </div>

      <div class="toolbar">
        <input
          type="search"
          .value=${this.query}
          @input=${(e) => (this.query = e.target.value)}
          placeholder=${t('devices.searchPlaceholder')}
          aria-label=${t('devices.searchPlaceholder')}
        />
        <select
          .value=${this.selectedRoom}
          @change=${(e) => (this.selectedRoom = e.target.value)}
          aria-label=${t('devices.allRooms')}
        >
          <option value="">${t('devices.allRooms')}</option>
          ${rooms.map((r) => html`<option value=${r}>${r}</option>`)}
        </select>
      </div>

      ${this.error ? html`<div class="error-box">${this.error}</div>` : ''}
      ${this.loading
        ? html`<div class="empty">${t('devices.loading')}</div>`
        : list.length === 0
          ? html`<div class="empty">${t('devices.empty')}</div>`
          : html`
              <div class="grid">
                ${list.map(
                  (d) => html`
                    <article class="card">
                      <div class="card-top">
                        <div>
                          <h2 class="device-name">${d.name}</h2>
                          <div class="subtitle">
                            ${(d.room || '').trim() || t('devices.unassigned')} ·
                            ${d.channels || 1} ${t('devices.channels')}
                          </div>
                        </div>
                        <span class="badge">${d.protocol || 'tuya_wifi'}</span>
                      </div>

                      <div class="meta">
                        IP: ${d.ipAddress || '—'}<br />
                        MAC: ${d.macAddress || '—'}<br />
                        ID: ${d.externalId || '—'}
                        ${d.protocolVersion ? ` (v${d.protocolVersion})` : ''}
                      </div>

                      <div class="badges">
                        <span class="badge ${d.hasLocalKey ? 'ok' : 'warn'}">
                          ${d.hasLocalKey ? t('devices.localKeyReady') : t('devices.localKeyMissing')}
                        </span>
                      </div>

                      <div class="actions">
                        <a class="link" href="/smarthome/admin" target="_blank" rel="noopener">
                          ${t('devices.openAdmin')} →
                        </a>
                      </div>
                    </article>
                  `,
                )}
              </div>
            `}
    `
  }
}

if (!customElements.get('smarthome-devices-view')) {
  customElements.define('smarthome-devices-view', SmarthomeDevicesView)
}
