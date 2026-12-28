import { LitElement, html, css } from 'lit'
import '@fzl/webcomponents-lit/invite-accept'
import { authService } from '../services/auth-service.js'
import { inviteService } from '../services/invite-service.js'
import { I18nController } from '../services/i18n-controller.js'
import { navigateToLogin, navigateToSignup } from '../router.js'

/**
 * Tela `#/convite/:token` do AppShell.
 *
 * Conecta `<fzl-invite-accept>` ao `inviteService`, `authService` e roteamento
 * de retorno pós-login/cadastro.
 */
export class InviteAcceptView extends LitElement {
  static properties = {
    token: { type: String },
    _invitation: { state: true },
    _user: { state: true },
    _loading: { state: true },
    _busy: { state: true },
    _error: { state: true },
    _redirectTo: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 640px;
      margin: 0 auto;
      padding: 20px 24px 64px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 1.5rem;
    }
    .subtitle {
      margin: 0 0 20px;
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.92rem;
    }
  `

  constructor() {
    super()
    this.token = ''
    this._invitation = null
    this._user = authService.getCurrentUser()
    this._loading = false
    this._busy = false
    this._error = ''
    this._redirectTo = ''
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._unsubAuth = authService.subscribe((user) => {
      this._user = user
    })
    if (this.token) {
      void this._loadToken(this.token)
    }
  }

  disconnectedCallback() {
    this._unsubAuth?.()
    super.disconnectedCallback()
  }

  willUpdate(changed) {
    if (changed.has('token') && this.token) {
      void this._loadToken(this.token)
    }
  }

  async _loadToken(token) {
    if (!token) return
    this._loading = true
    this._error = ''
    this._redirectTo = ''
    try {
      const inv = await inviteService.resolveToken(token)
      this._invitation = inv
      if (inv?.purpose) {
        const cfg = inviteService.getPurpose(inv.purpose)
        if (typeof cfg?.resolveRedirect === 'function') {
          this._redirectTo = cfg.resolveRedirect(inv) || ''
        } else if (cfg?.defaultRedirect) {
          this._redirectTo = cfg.defaultRedirect
        }
      }
    } catch (err) {
      this._error = err?.message || String(err)
      this._invitation = null
    } finally {
      this._loading = false
    }
  }

  _handleAuthRequest(e) {
    const { mode, token, email } = e.detail || {}
    inviteService.savePendingInvite({ token: token || this.token, email: email || '' })
    if (mode === 'signup') navigateToSignup()
    else navigateToLogin()
  }

  async _handleSwitchAccount(e) {
    const { token, expectedEmail } = e.detail || {}
    inviteService.savePendingInvite({ token: token || this.token, email: expectedEmail || '' })
    try {
      await authService.signOut()
    } finally {
      navigateToLogin()
    }
  }

  async _handleAccept(e) {
    const token = e.detail?.invitation?.token || this.token
    if (!token || this._busy) return
    this._busy = true
    this._error = ''
    try {
      const result = await inviteService.accept(token)
      this._invitation = result.invitation
      if (result.redirectTo) {
        this._redirectTo = result.redirectTo
        this._openRedirect(result.redirectTo)
      }
    } catch (err) {
      this._error = err?.message || String(err)
    } finally {
      this._busy = false
    }
  }

  async _handleDecline(e) {
    const token = e.detail?.invitation?.token || this.token
    if (!token || this._busy) return
    this._busy = true
    this._error = ''
    try {
      this._invitation = await inviteService.decline(token)
    } catch (err) {
      this._error = err?.message || String(err)
    } finally {
      this._busy = false
    }
  }

  _openRedirect(target) {
    if (!target || typeof window === 'undefined') return
    if (target.startsWith('#')) {
      window.location.hash = target
    } else {
      window.location.href = target
    }
  }

  render() {
    const cfg = inviteService.getConfig()
    const purposeCfg = this._invitation?.purpose ? inviteService.getPurpose(this._invitation.purpose) : null
    const strictEmailMatch =
      this._invitation?.strictEmailMatch ??
      purposeCfg?.strictEmailMatch ??
      cfg?.strictEmailMatch ??
      'warn'
    const requireAuth = this._invitation?.requireAuthToAccept ?? purposeCfg?.requireAuthToAccept ?? true

    return html`
      <h1>${this._i18n.t('invites.acceptHeading')}</h1>
      <p class="subtitle">${this._i18n.t('invites.acceptSubtitle')}</p>

      <fzl-invite-accept
        .token=${this.token}
        .invitation=${this._invitation}
        .currentUser=${this._user}
        ?require-auth=${requireAuth}
        strict-email-match=${strictEmailMatch}
        ?loading=${this._loading}
        ?busy=${this._busy}
        .error=${this._error}
        .redirectTo=${this._redirectTo}
        @fzl-invite-auth-request=${this._handleAuthRequest}
        @fzl-invite-switch-account=${this._handleSwitchAccount}
        @fzl-invite-accept=${this._handleAccept}
        @fzl-invite-decline=${this._handleDecline}
        @fzl-invite-open-resource=${(e) => this._openRedirect(e.detail?.redirectTo)}
      ></fzl-invite-accept>
    `
  }
}

if (!customElements.get('invite-accept-view')) {
  customElements.define('invite-accept-view', InviteAcceptView)
}
