import { LitElement, html, css } from 'lit'
import { authService } from '../services/auth-service.js'
import { inviteService } from '../services/invite-service.js'
import { I18nController } from '../services/i18n-controller.js'
import {
  navigateHome,
  navigateToAccount,
  navigateToChangePassword,
  navigateToForgotPassword,
  navigateToInvite,
  navigateToLogin,
  navigateToSignup,
} from '../router.js'
import '@fzl/webcomponents-lit/social-login'
import './user-profile-view.js'

/** Conta do usuário. mode:
 *  - "signin" / "signup": login e cadastro;
 *  - "forgot": pede o link de redefinição de senha;
 *  - "reset": nova senha a partir do link (token vem da query ?token=);
 *  - "change": troca a senha de quem está logado.
 *  Com alguém logado, signin/signup/forgot mostram os dados da conta; sem
 *  ninguém, change mostra o login. reset vale nos dois casos (provedores
 *  como o Supabase já abrem o link com a sessão de recuperação ativa).
 *  O que o provedor do app não implementa não aparece. */
export class AuthView extends LitElement {
  static properties = {
    mode: { reflect: true },
    token: {},
    _user: { state: true },
    _done: { state: true },
    _error: { state: true },
    _busy: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 420px;
      margin: 0 auto;
      padding: 16px 24px 64px;
    }
    h1 {
      font-size: 1.5rem;
      margin: 0 0 4px;
    }
    .subtitle {
      color: var(--md-sys-color-on-surface-variant);
      margin: 0 0 24px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    md-outlined-text-field {
      width: 100%;
    }
    md-filled-button {
      margin-top: 4px;
    }
    .error {
      color: var(--md-sys-color-error);
      font-size: 0.875rem;
      margin: 0;
    }
    .switch {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 24px;
      font-size: 0.875rem;
      color: var(--md-sys-color-on-surface-variant);
    }
    .notice {
      margin-top: 32px;
      font-size: 0.8rem;
      color: var(--md-sys-color-on-surface-variant);
    }
    .profile {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 4px 16px;
      margin: 0 0 24px;
      padding: 16px;
      border: 1px solid var(--md-sys-color-outline);
      border-radius: 12px;
      background: var(--md-sys-color-surface-variant);
    }
    .profile dt {
      color: var(--md-sys-color-on-surface-variant);
      font-size: 0.85rem;
    }
    .profile dd {
      margin: 0;
      word-break: break-all;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .forgot {
      align-self: flex-end;
      margin-top: -4px;
    }
    .done a {
      color: var(--md-sys-color-primary);
      word-break: break-all;
    }
    .invite-banner {
      margin: 0 0 16px;
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--md-sys-color-primary-container, #eaddff);
      color: var(--md-sys-color-on-primary-container, #21005d);
      font-size: 0.875rem;
    }
  `

  constructor() {
    super()
    this.mode = 'signin'
    this.token = null
    this._user = null
    this._done = null
    this._error = null
    this._busy = false
    this._i18n = new I18nController(this)
  }

  connectedCallback() {
    super.connectedCallback()
    this._unsubscribe = authService.subscribe((user) => {
      this._user = user
      this.requestUpdate()
    })
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsubscribe?.()
  }

  willUpdate(changed) {
    // Trocar de tela não deve carregar o erro nem o sucesso da anterior.
    if (changed.has('mode')) {
      this._error = null
      this._done = null
    }
  }

  /** Qual formulário mostrar, dado o mode e se há alguém logado. */
  _screen() {
    if (this.mode === 'reset') return 'reset'
    if (this._user) return this.mode === 'change' ? 'change' : 'account'
    return this.mode === 'change' ? 'signin' : this.mode
  }

  async _submit(e) {
    e.preventDefault()
    const form = e.target
    if (!form.reportValidity()) return
    const data = Object.fromEntries(
      [...form.querySelectorAll('md-outlined-text-field')].map((f) => [f.name, f.value]),
    )

    const screen = this._screen()
    this._error = null
    if ('passwordConfirm' in data && data.password !== data.passwordConfirm) {
      this._error = this._i18n.t('auth.validation.passwordMismatch')
      return
    }

    this._busy = true
    try {
      switch (screen) {
        case 'signup':
          await authService.signUp(data)
          this._navigateAfterAuth()
          break
        case 'forgot':
          this._done = await authService.requestPasswordReset({ email: data.email })
          break
        case 'reset':
          this._done = { user: await authService.resetPassword({ token: this.token, password: data.password }) }
          break
        case 'change':
          await authService.changePassword({ currentPassword: data.currentPassword, newPassword: data.password })
          this._done = {}
          break
        default:
          await authService.signIn(data)
          this._navigateAfterAuth()
      }
    } catch (err) {
      this._error = err.message
    } finally {
      this._busy = false
    }
  }

  render() {
    const screen = this._screen()
    if (screen === 'account') return this._renderAccount()
    if (this._done) return this._renderDone(screen)
    if (['forgot', 'reset', 'change'].includes(screen) && !authService.supports(OPERATION_OF[screen])) {
      return html`
        <h1>${this._i18n.t('auth.passwordOperationTitle')}</h1>
        <p class="subtitle">${this._i18n.t('auth.passwordOperationUnsupported')}</p>
        <md-text-button @click=${navigateToLogin}>${this._i18n.t('auth.backToSignin')}</md-text-button>
      `
    }
    if (screen === 'forgot') return this._renderForgot()
    if (screen === 'reset' || screen === 'change') return this._renderNewPassword(screen)
    return this._renderForm(screen)
  }

  _passwordField({
    name = 'password',
    label = this._i18n.t('auth.password'),
    autocomplete = 'new-password',
    hint = true,
  } = {}) {
    const min = authService.passwordMinLength()
    return html`<md-outlined-text-field
      name=${name}
      label=${label}
      type="password"
      autocomplete=${autocomplete}
      minlength=${hint ? min : 0}
      supporting-text=${hint ? this._i18n.t('auth.passwordMinHint', { min }) : ''}
      required
    ></md-outlined-text-field>`
  }

  _renderError() {
    return this._error ? html`<p class="error" role="alert">${this._error}</p>` : ''
  }

  _renderForgot() {
    return html`
      <h1>${this._i18n.t('auth.forgotHeading')}</h1>
      <p class="subtitle">${this._i18n.t('auth.forgotHint')}</p>
      <form @submit=${this._submit} novalidate>
        <md-outlined-text-field
          name="email"
          label=${this._i18n.t('auth.email')}
          type="email"
          autocomplete="email"
          .value=${pendingInvite?.email || ''}
          required
        ></md-outlined-text-field>
        ${this._renderError()}
        <md-filled-button type="submit" ?disabled=${this._busy}>${this._i18n.t('auth.sendResetLink')}</md-filled-button>
      </form>
      <p class="switch">
        ${this._i18n.t('auth.rememberedPassword')}
        <md-text-button @click=${navigateToLogin}>${this._i18n.t('auth.login')}</md-text-button>
      </p>
    `
  }

  _renderNewPassword(screen) {
    const change = screen === 'change'
    return html`
      <h1>${change ? this._i18n.t('auth.changePasswordHeading') : this._i18n.t('auth.newPasswordHeading')}</h1>
      <p class="subtitle">
        ${change ? this._i18n.t('auth.changePasswordSubtitle') : this._i18n.t('auth.resetPasswordSubtitle')}
      </p>
      <form @submit=${this._submit} novalidate>
        ${change
          ? this._passwordField({
              name: 'currentPassword',
              label: this._i18n.t('auth.currentPassword'),
              autocomplete: 'current-password',
              hint: false,
            })
          : ''}
        ${this._passwordField({ label: this._i18n.t('auth.newPassword') })}
        ${this._passwordField({
          name: 'passwordConfirm',
          label: this._i18n.t('auth.confirmNewPassword'),
          hint: false,
        })}
        ${this._renderError()}
        <div class="actions">
          <md-filled-button type="submit" ?disabled=${this._busy}>${this._i18n.t('auth.savePasswordSubmit')}</md-filled-button>
          ${change ? html`<md-text-button type="button" @click=${navigateToAccount}>${this._i18n.t('common.cancel')}</md-text-button>` : ''}
        </div>
      </form>
    `
  }

  _renderDone(screen) {
    if (screen === 'forgot') {
      const { previewUrl } = this._done
      return html`
        <h1>${this._i18n.t('auth.checkEmailHeading')}</h1>
        <p class="subtitle">
          ${this._i18n.t('auth.forgotSent')}
        </p>
        ${previewUrl
          ? html`<p class="notice done">
              ${this._i18n.t('auth.resetLinkReady')}
              <a href=${previewUrl}>${previewUrl}</a>
            </p>`
          : ''}
        <md-text-button @click=${navigateToLogin}>${this._i18n.t('auth.backToSignin')}</md-text-button>
      `
    }
    const signedIn = screen === 'change' || this._done.user
    return html`
      <h1>${this._i18n.t('auth.passwordChangedHeading')}</h1>
      <p class="subtitle">
        ${signedIn ? this._i18n.t('auth.passwordChangedSignedIn') : this._i18n.t('auth.passwordChangedSignedOut')}
      </p>
      ${signedIn
        ? html`<md-filled-button @click=${navigateToAccount}>${this._i18n.t('auth.myAccount')}</md-filled-button>`
        : html`<md-filled-button @click=${navigateToLogin}>${this._i18n.t('auth.login')}</md-filled-button>`}
    `
  }

  _renderAccount() {
    return html`<user-profile-view></user-profile-view>`
  }

  /** Provedor com redirect (auth.redirect): o login é na página dele. */
  async _signInWithRedirect() {
    this._error = null
    this._busy = true
    try {
      await authService.signIn({})
    } catch (err) {
      this._error = err.message
      this._busy = false
    }
  }

  async _signUpWithRedirect() {
    this._error = null
    this._busy = true
    try {
      await authService.signUp({})
    } catch (err) {
      this._error = err.message
      this._busy = false
    }
  }

  _renderRedirect(screen) {
    const isSignup = screen === 'signup'
    return html`
      <h1>${isSignup ? this._i18n.t('auth.createAccountHeading') : this._i18n.t('auth.login')}</h1>
      <p class="subtitle">
        ${isSignup ? this._i18n.t('auth.redirectSignupSubtitle') : this._i18n.t('auth.redirectSigninSubtitle')}
      </p>
      ${this._renderError()}
      <md-filled-button ?disabled=${this._busy} @click=${isSignup ? this._signUpWithRedirect : this._signInWithRedirect}>
        <md-icon slot="icon">${isSignup ? 'person_add' : 'login'}</md-icon>
        ${isSignup ? this._i18n.t('auth.signupSubmit') : this._i18n.t('auth.signinSubmit')}
      </md-filled-button>

      ${isSignup
        ? html`<p class="switch">${this._i18n.t('auth.hasAccountPrompt')} <md-text-button @click=${navigateToLogin}>${this._i18n.t('auth.login')}</md-text-button></p>`
        : authService.supports('signUp')
          ? html`<p class="switch">
              ${this._i18n.t('auth.noAccountPrompt')} <md-text-button @click=${navigateToSignup}>${this._i18n.t('auth.signUp')}</md-text-button>
            </p>`
          : ''}
    `
  }

  _navigateAfterAuth() {
    const pending = inviteService.isConfigured() ? inviteService.getPendingInvite() : null
    if (pending?.token) {
      navigateToInvite(pending.token)
      return
    }
    navigateHome()
  }

  async _handleSocialSuccess(e) {
    const { provider, user, credential, accessToken } = e.detail
    this._error = null
    this._busy = true
    try {
      await authService.signInWithSocial({ provider, user, credential, accessToken })
      this._navigateAfterAuth()
    } catch (err) {
      this._error = err.message
      this._busy = false
    }
  }

  _handleSocialError(e) {
    this._error = e.detail?.error || this._i18n.t('auth.socialError')
    this._busy = false
  }

  _renderForm(screen) {
    if (authService.usesRedirect()) {
      return this._renderRedirect(screen)
    }
    const signup = screen === 'signup' && authService.supports('signUp')
    const socialAuth = authService.getSocialAuthConfig()
    const pendingInvite = inviteService.isConfigured() ? inviteService.getPendingInvite() : null
    return html`
      <h1>${signup ? this._i18n.t('auth.createAccountHeading') : this._i18n.t('auth.login')}</h1>
      <p class="subtitle">
        ${signup ? this._i18n.t('auth.signupSubtitle') : this._i18n.t('auth.signinSubtitle')}
      </p>

      ${pendingInvite
        ? html`<p class="invite-banner" role="status">${this._i18n.t('auth.invitePendingNotice')}</p>`
        : ''}

      ${authService.supports('signInWithSocial') && socialAuth.enabled !== false
        ? html`<fzl-social-login
            ?disabled=${this._busy}
            google-client-id=${socialAuth.googleClientId || ''}
            microsoft-client-id=${socialAuth.microsoftClientId || ''}
            microsoft-tenant-id=${socialAuth.microsoftTenantId || 'common'}
            providers=${socialAuth.providers || 'all'}
            .requestDriveScope=${socialAuth.requestDriveScope === true}
            google-scopes=${socialAuth.googleScopes ||
            (socialAuth.requestDriveScope === true
              ? 'https://www.googleapis.com/auth/drive.file openid profile email'
              : 'openid profile email')}
            microsoft-scopes=${socialAuth.microsoftScopes ||
            (socialAuth.requestDriveScope === true
              ? 'openid profile email User.Read Files.ReadWrite'
              : 'openid profile email User.Read')}
            divider-text=${this._i18n.t('auth.socialDivider')}
            @fzl-social-login-success=${this._handleSocialSuccess}
            @fzl-social-login-error=${this._handleSocialError}
          ></fzl-social-login>`
        : ''}

      <form @submit=${this._submit} novalidate>
        ${signup
          ? html`<md-outlined-text-field
              name="name"
              label=${this._i18n.t('auth.nameLabel')}
              autocomplete="name"
              required
            ></md-outlined-text-field>`
          : ''}
        <md-outlined-text-field
          name="email"
          label=${this._i18n.t('auth.email')}
          type="email"
          autocomplete="email"
          .value=${pendingInvite?.email || ''}
          required
        ></md-outlined-text-field>
        ${signup ? this._passwordField() : this._passwordField({ autocomplete: 'current-password', hint: false })}
        ${!signup && authService.supports('requestPasswordReset')
          ? html`<md-text-button class="forgot" type="button" @click=${navigateToForgotPassword}>
              ${this._i18n.t('auth.forgotPassword')}
            </md-text-button>`
          : ''}
        ${signup
          ? html`<md-outlined-text-field
              name="passwordConfirm"
              label=${this._i18n.t('auth.confirmPassword')}
              type="password"
              autocomplete="new-password"
              required
            ></md-outlined-text-field>`
          : ''}
        ${this._renderError()}
        <md-filled-button type="submit" ?disabled=${this._busy}>
          ${signup ? this._i18n.t('auth.signupSubmit') : this._i18n.t('auth.signinSubmit')}
        </md-filled-button>
      </form>

      ${signup
        ? html`<p class="switch">${this._i18n.t('auth.hasAccountPrompt')} <md-text-button @click=${navigateToLogin}>${this._i18n.t('auth.login')}</md-text-button></p>`
        : authService.supports('signUp')
          ? html`<p class="switch">
              ${this._i18n.t('auth.noAccountPrompt')} <md-text-button @click=${navigateToSignup}>${this._i18n.t('auth.signUp')}</md-text-button>
            </p>`
          : ''}
    `
  }
}

const OPERATION_OF = { forgot: 'requestPasswordReset', reset: 'resetPassword', change: 'changePassword' }

customElements.define('auth-view', AuthView)
