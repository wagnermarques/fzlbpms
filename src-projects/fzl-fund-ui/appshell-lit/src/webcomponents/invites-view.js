import { LitElement, html, css } from 'lit'
import '@fzl/webcomponents-lit/invite-composer'
import '@fzl/webcomponents-lit/invite-manager'
import { authService } from '../services/auth-service.js'
import { inviteService } from '../services/invite-service.js'
import { I18nController } from '../services/i18n-controller.js'
import { navigateToInvite, navigateToLogin } from '../router.js'

/**
 * Tela `#/convites` do AppShell — painel unificado para criar, compartilhar,
 * acompanhar, aceitar, recusar e revogar convites para qualquer finalidade.
 */
export class InvitesView extends LitElement {
  static properties = {
    _user: { state: true },
    _received: { state: true },
    _sent: { state: true },
    _loading: { state: true },
    _showComposer: { state: true },
    _statusMsg: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 920px;
      margin: 0 auto;
      padding: 20px 24px 64px;
    }
    .header-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 4px;
      font-size: 1.5rem;
    }
    .subtitle {
      margin: 0;
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.92rem;
    }
    .composer-section {
      margin-bottom: 24px;
    }
    .status-note {
      margin: 0 0 14px;
      padding: 10px 14px;
      border-radius: 8px;
      background: var(--md-sys-color-surface-variant);
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.875rem;
    }
  `

  constructor() {
    super()
    this._user = authService.getCurrentUser()
    this._received = []
    this._sent = []
    this._loading = false
    this._showComposer = true
    this._statusMsg = ''
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._unsubAuth = authService.subscribe((user) => {
      this._user = user
      void this._refresh()
    })
    this._unsubInvites = inviteService.onChange(() => {
      void this._refresh()
    })
    void this._refresh()
  }

  disconnectedCallback() {
    this._unsubAuth?.()
    this._unsubInvites?.()
    super.disconnectedCallback()
  }

  async _refresh() {
    this._loading = true
    try {
      const [received, sent] = await Promise.all([
        inviteService.listReceived(),
        inviteService.listSent(),
      ])
      this._received = received
      this._sent = sent
    } finally {
      this._loading = false
    }
  }

  async _handleAccept(e) {
    const token = e.detail?.invitation?.token
    if (!token) return
    const result = await inviteService.accept(token)
    this._statusMsg = this._i18n.t('invites.statusAccepted')
    if (result?.redirectTo && typeof window !== 'undefined') {
      if (result.redirectTo.startsWith('#')) window.location.hash = result.redirectTo
    }
  }

  async _handleDecline(e) {
    const token = e.detail?.invitation?.token
    if (!token) return
    await inviteService.decline(token)
    this._statusMsg = this._i18n.t('invites.statusDeclined')
  }

  async _handleRevoke(e) {
    const id = e.detail?.invitation?.id
    if (!id) return
    await inviteService.revoke(id)
    this._statusMsg = this._i18n.t('invites.statusRevoked')
  }

  async _handleResend(e) {
    const id = e.detail?.invitation?.id
    if (!id) return
    await inviteService.resend(id)
    this._statusMsg = this._i18n.t('invites.statusResent')
  }

  render() {
    const purposes = inviteService.getPurposes()
    const cfg = inviteService.getConfig()
    const provider = {
      create: (input) => inviteService.create(input),
      resolveToken: (token) => inviteService.resolveToken(token),
      accept: ({ token }) => inviteService.accept(token),
      decline: ({ token, reason }) => inviteService.decline(token, reason),
      revoke: ({ id }) => inviteService.revoke(id),
      resend: ({ id }) => inviteService.resend(id),
      listSent: () => inviteService.listSent(),
      listReceived: () => inviteService.listReceived(),
    }

    return html`
      <div class="header-row">
        <div>
          <h1>${this._i18n.t('invites.heading')}</h1>
          <p class="subtitle">${this._i18n.t('invites.subtitle')}</p>
        </div>
        ${!this._user
          ? html`<md-outlined-button @click=${navigateToLogin}>${this._i18n.t('auth.login')}</md-outlined-button>`
          : ''}
      </div>

      ${!this._user ? html`<p class="status-note">${this._i18n.t('invites.signInHint')}</p>` : ''}
      ${this._statusMsg ? html`<p class="status-note" role="status">${this._statusMsg}</p>` : ''}

      ${this._showComposer
        ? html`
            <div class="composer-section">
              <fzl-invite-composer
                .purposes=${purposes}
                .provider=${provider}
                .currentUser=${this._user}
                ?allow-multi-use=${cfg?.allowMultiUseLinks !== false}
                @fzl-invite-created=${() => void this._refresh()}
              ></fzl-invite-composer>
            </div>
          `
        : ''}

      <fzl-invite-manager
        .purposes=${purposes}
        .received=${this._received}
        .sent=${this._sent}
        ?loading=${this._loading}
        @fzl-invite-new=${() => (this._showComposer = !this._showComposer)}
        @fzl-invite-accept=${this._handleAccept}
        @fzl-invite-decline=${this._handleDecline}
        @fzl-invite-revoke=${this._handleRevoke}
        @fzl-invite-resend=${this._handleResend}
        @fzl-invite-open=${(e) => {
          const token = e.detail?.invitation?.token
          if (token) navigateToInvite(token)
        }}
      ></fzl-invite-manager>
    `
  }
}

if (!customElements.get('invites-view')) {
  customElements.define('invites-view', InvitesView)
}
