import { LitElement, html, css } from 'lit'
import { announce } from '../a11y/index.js'
import { networkService } from '../services/network-service.js'
import { I18nController } from '../services/i18n-controller.js'

/** Bolinha + rótulo com o estado de rede: online/offline e, quando o
 *  navegador informa, o tipo de conexão (wifi, cellular, 4g...) — ambos
 *  vindos do networkService.
 *
 *  Cair e voltar a conexão são anunciados a leitores de tela (WCAG 4.1.3)
 *  — só a mudança, não o estado inicial nem a troca de tipo de rede. */
export class ConnectionStatus extends LitElement {
  static properties = {
    _online: { state: true },
    _kind: { state: true },
  }

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    md-icon {
      --md-icon-size: 16px;
    }
    .offline {
      color: var(--md-sys-color-error);
    }
  `

  constructor() {
    super()
    this._online = networkService.isOnline()
    this._kind = networkService.kind()
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._online = networkService.isOnline()
    this._kind = networkService.kind()
    this._unsubscribe = networkService.subscribe(({ online, kind, change }) => {
      this._online = online
      this._kind = kind
      if (change === 'online') {
        announce(
          kind
            ? this._i18n.t('connection.onlineWithKindAnnounce', { kind })
            : this._i18n.t('connection.onlineAnnounce'),
        )
      }
      if (change === 'offline') announce(this._i18n.t('connection.offlineAnnounce'))
    })
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsubscribe?.()
  }

  render() {
    const label = this._online
      ? this._kind
        ? this._kind.toUpperCase()
        : this._i18n.t('connection.online')
      : this._i18n.t('connection.offline')
    const title = this._online
      ? this._kind
        ? this._i18n.t('connection.connectedWithKind', { kind: this._kind })
        : this._i18n.t('connection.connected')
      : this._i18n.t('connection.offlineTitle')
    return html`
      <span class=${this._online ? '' : 'offline'} title=${title}>
        <md-icon>${this._online ? 'wifi' : 'wifi_off'}</md-icon>
        ${label}
      </span>
    `
  }
}

customElements.define('connection-status', ConnectionStatus)
