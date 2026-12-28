import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, type FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';
import {
  checkInvitationEmailMatch,
  getEffectiveInvitationStatus,
  parseInviteJsonObject,
  type FzlInvitation,
  type FzlInviteProvider,
  type FzlInviteUserRef,
} from './invite.types';

const ACCEPT_LOCALE: FzlLocaleDictionary<{
  loading: string;
  notFoundTitle: string;
  notFoundBody: string;
  titlePrefix: string;
  invitedBy: string;
  purposeLabel: string;
  resourceLabel: string;
  roleLabel: string;
  expiresLabel: string;
  recipientLabel: string;
  messageLabel: string;
  guestLinkNotice: string;
  authRequiredNotice: string;
  signInBtn: string;
  signUpBtn: string;
  mismatchWarning: string;
  mismatchBlocked: string;
  switchAccountBtn: string;
  acceptBtn: string;
  acceptingBtn: string;
  declineBtn: string;
  openResourceBtn: string;
  statusAccepted: string;
  statusDeclined: string;
  statusRevoked: string;
  statusExpired: string;
}> = {
  'pt-BR': {
    loading: 'Verificando convite...',
    notFoundTitle: 'Convite não encontrado',
    notFoundBody: 'Este link de convite não é válido ou foi removido.',
    titlePrefix: 'Você recebeu um convite',
    invitedBy: 'Enviado por',
    purposeLabel: 'Finalidade',
    resourceLabel: 'Recurso',
    roleLabel: 'Papel / Permissão',
    expiresLabel: 'Expira em',
    recipientLabel: 'Destinatário',
    messageLabel: 'Mensagem',
    guestLinkNotice: 'Este convite permite participação direta sem exigir login prévio.',
    authRequiredNotice: 'Entre na sua conta ou crie um cadastro gratuito para aceitar este convite.',
    signInBtn: 'Entrar para aceitar',
    signUpBtn: 'Criar conta',
    mismatchWarning: 'Este convite foi enviado para {expected}, mas você está conectado como {actual}. Você pode aceitar mesmo assim ou trocar de conta.',
    mismatchBlocked: 'Este convite é exclusivo para {expected}. Entre com a conta correspondente ({actual} atual).',
    switchAccountBtn: 'Trocar de conta',
    acceptBtn: 'Aceitar convite',
    acceptingBtn: 'Confirmando...',
    declineBtn: 'Recusar',
    openResourceBtn: 'Abrir destino',
    statusAccepted: 'Convite aceito com sucesso.',
    statusDeclined: 'Você recusou este convite.',
    statusRevoked: 'Este convite foi cancelado pelo remetente.',
    statusExpired: 'Este convite expirou e não pode mais ser utilizado.',
  },
  'en-US': {
    loading: 'Checking invitation...',
    notFoundTitle: 'Invitation not found',
    notFoundBody: 'This invitation link is invalid or has been removed.',
    titlePrefix: 'You received an invitation',
    invitedBy: 'Invited by',
    purposeLabel: 'Purpose',
    resourceLabel: 'Resource',
    roleLabel: 'Role / Permission',
    expiresLabel: 'Expires at',
    recipientLabel: 'Recipient',
    messageLabel: 'Message',
    guestLinkNotice: 'This invitation allows direct participation without requiring sign-in.',
    authRequiredNotice: 'Sign in or create a free account to respond to this invitation.',
    signInBtn: 'Sign in to accept',
    signUpBtn: 'Create account',
    mismatchWarning: 'This invite was sent to {expected}, while you are signed in as {actual}. You can still accept or switch accounts.',
    mismatchBlocked: 'This invite is restricted to {expected}. Please switch from {actual} to the invited account.',
    switchAccountBtn: 'Switch account',
    acceptBtn: 'Accept invite',
    acceptingBtn: 'Confirming...',
    declineBtn: 'Decline',
    openResourceBtn: 'Open destination',
    statusAccepted: 'Invitation accepted.',
    statusDeclined: 'You declined this invitation.',
    statusRevoked: 'This invitation was revoked by the sender.',
    statusExpired: 'This invitation has expired and can no longer be used.',
  },
  'es-ES': {
    loading: 'Verificando invitación...',
    notFoundTitle: 'Invitación no encontrada',
    notFoundBody: 'Este enlace de invitación no es válido o fue eliminado.',
    titlePrefix: 'Has recibido una invitación',
    invitedBy: 'Enviado por',
    purposeLabel: 'Propósito',
    resourceLabel: 'Recurso',
    roleLabel: 'Rol / Permiso',
    expiresLabel: 'Expira el',
    recipientLabel: 'Destinatario',
    messageLabel: 'Mensaje',
    guestLinkNotice: 'Esta invitación permite participar directamente sin iniciar sesión.',
    authRequiredNotice: 'Inicia sesión o crea una cuenta gratuita para responder a esta invitación.',
    signInBtn: 'Iniciar sesión para aceptar',
    signUpBtn: 'Crear cuenta',
    mismatchWarning: 'Esta invitación fue enviada a {expected}, pero iniciaste sesión como {actual}. Puedes aceptar igualmente o cambiar de cuenta.',
    mismatchBlocked: 'Esta invitación es exclusiva para {expected}. Cambia de {actual} a la cuenta invitada.',
    switchAccountBtn: 'Cambiar de cuenta',
    acceptBtn: 'Aceptar invitación',
    acceptingBtn: 'Confirmando...',
    declineBtn: 'Rechazar',
    openResourceBtn: 'Abrir destino',
    statusAccepted: 'Invitación aceptada correctamente.',
    statusDeclined: 'Rechazaste esta invitación.',
    statusRevoked: 'Esta invitación fue cancelada por el remitente.',
    statusExpired: 'Esta invitación ha expirado y ya no es válida.',
  },
};

function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => vars[key] ?? '');
}

/**
 * Invitation Acceptance & Preview Card Web Component (`<fzl-invite-accept>`).
 *
 * Renders the details of an invitation, handles expired/revoked/accepted/declined states,
 * supports optional authentication handoff (`fzl-invite-auth-request`), checks email mismatch
 * (`ignore` | `warn` | `block`), and allows accepting or declining invitations for any purpose.
 *
 * @customElement fzl-invite-accept
 * @tag fzl-invite-accept
 *
 * @fires {CustomEvent<{ invitation: FzlInvitation; redirectTo?: string }>} fzl-invite-accept - Dispatched when the user accepts the invite
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-decline - Dispatched when the user declines the invite
 * @fires {CustomEvent<{ mode: 'signin' | 'signup'; token: string; email?: string }>} fzl-invite-auth-request - Dispatched when unauthenticated user clicks Sign in / Create account
 * @fires {CustomEvent<{ token: string; expectedEmail?: string; currentEmail?: string }>} fzl-invite-switch-account - Dispatched when the user requests to switch account
 * @fires {CustomEvent<{ invitation: FzlInvitation; redirectTo: string }>} fzl-invite-open-resource - Dispatched when the user clicks Open destination after accepting
 * @fires {CustomEvent<{ message: string; error?: unknown }>} fzl-invite-error - Dispatched on resolution/accept/decline error
 *
 * @csspart container - Outer invite card element
 * @csspart header - Header showing title and status badge
 * @csspart details - Key/value metadata description list
 * @csspart notice - Notice/warning callout banner
 * @csspart actions - Action buttons footer
 */
export class FzlInviteAccept extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        width: 100%;
        font-family: var(--_fzl-font-family);
        color: var(--_fzl-color-text);
        box-sizing: border-box;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      .card {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-4);
        padding: var(--_fzl-space-6);
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-lg);
        background: var(--_fzl-color-surface);
      }

      .header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--_fzl-space-2);
      }

      h2 {
        margin: 0;
        font-size: var(--_fzl-font-size-lg);
        font-weight: var(--_fzl-font-weight-semibold);
      }

      .badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 10px;
        border-radius: 999px;
        font-size: var(--_fzl-font-size-xs);
        font-weight: var(--_fzl-font-weight-semibold);
        border: 1px solid var(--_fzl-color-border);
        background: var(--_fzl-color-surface-muted);
      }

      .badge.pending {
        border-color: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary);
      }

      .badge.accepted {
        border-color: var(--_fzl-color-success);
        color: var(--_fzl-color-success);
      }

      .badge.declined,
      .badge.revoked,
      .badge.expired {
        border-color: var(--_fzl-color-danger);
        color: var(--_fzl-color-danger);
      }

      dl {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: 8px 16px;
        margin: 0;
        padding: var(--_fzl-space-3);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface-muted);
        font-size: var(--_fzl-font-size-sm);
      }

      dt {
        color: var(--_fzl-color-text-muted);
      }

      dd {
        margin: 0;
        font-weight: var(--_fzl-font-weight-medium);
        overflow-wrap: anywhere;
      }

      .message-box {
        margin: 0;
        padding: var(--_fzl-space-3);
        border-left: 3px solid var(--_fzl-color-primary);
        background: var(--_fzl-color-surface-muted);
        border-radius: var(--_fzl-radius-sm);
        font-size: var(--_fzl-font-size-sm);
        font-style: italic;
      }

      .notice {
        margin: 0;
        padding: 10px 12px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid var(--_fzl-color-border);
        background: var(--_fzl-color-surface-muted);
        font-size: var(--_fzl-font-size-sm);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .notice.warn {
        border-color: var(--_fzl-color-warning);
        color: var(--_fzl-color-warning);
        background: rgba(180, 83, 9, 0.08);
      }

      .notice.error {
        border-color: var(--_fzl-color-danger);
        color: var(--_fzl-color-danger);
        background: rgba(185, 28, 28, 0.08);
      }

      .notice.success {
        border-color: var(--_fzl-color-success);
        color: var(--_fzl-color-success);
        background: rgba(21, 128, 61, 0.08);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_fzl-space-2);
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 16px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid transparent;
        font-family: inherit;
        font-size: var(--_fzl-font-size-sm);
        font-weight: var(--_fzl-font-weight-semibold);
        cursor: pointer;
      }

      .btn:focus-visible {
        outline: none;
        box-shadow: var(--_fzl-focus-ring);
      }

      .btn-primary {
        background: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary-contrast);
      }

      .btn-primary:hover:not(:disabled) {
        background: var(--_fzl-color-primary-hover);
      }

      .btn-outline {
        background: var(--_fzl-color-surface);
        border-color: var(--_fzl-color-border);
        color: var(--_fzl-color-text);
      }

      .btn-danger-outline {
        background: var(--_fzl-color-surface);
        border-color: var(--_fzl-color-danger);
        color: var(--_fzl-color-danger);
      }

      .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      @media (forced-colors: active) {
        .card,
        .notice {
          border: 2px solid CanvasText;
        }
      }
    `,
  ];

  /** Invitation token to resolve via `provider` when `invitation` is not directly passed */
  @property({ type: String, reflect: true })
  token = '';

  /** Resolved invitation object or JSON string */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseInviteJsonObject<FzlInvitation>(value),
    },
  })
  invitation: FzlInvitation | null = null;

  /** Currently signed-in user (null when unauthenticated / guest) */
  @property({ attribute: false })
  currentUser: FzlInviteUserRef | null = null;

  /** Default requirement for authenticated account when invitation omits `requireAuthToAccept` */
  @property({ type: Boolean, attribute: 'require-auth' })
  requireAuth = true;

  /** Email mismatch policy for nominal invites (`'ignore' | 'warn' | 'block'`) */
  @property({ type: String, attribute: 'strict-email-match', reflect: true })
  strictEmailMatch: 'ignore' | 'warn' | 'block' = 'warn';

  /** Loading state */
  @property({ type: Boolean, reflect: true })
  loading = false;

  /** Busy state during accept/decline calls */
  @property({ type: Boolean, reflect: true })
  busy = false;

  /** Explicit error message to display */
  @property({ type: String })
  error = '';

  /** Target URL/hash surfaced after accepting */
  @property({ type: String, attribute: 'redirect-to' })
  redirectTo = '';

  /** Optional `FzlInviteProvider` for automatic resolution and persistence */
  @property({ attribute: false })
  provider: FzlInviteProvider | null = null;

  @state() private _resolvedByProvider = false;
  private _lastResolvedKey = '';

  private _locale = new FzlLocaleController(this, { dictionary: ACCEPT_LOCALE });

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);

    if (
      (changed.has('token') || changed.has('provider')) &&
      this.provider &&
      this.token &&
      (!this.invitation || this.invitation.token !== this.token)
    ) {
      const key = `${this.token}:${this.provider ? '1' : '0'}`;
      if (key !== this._lastResolvedKey) {
        this._lastResolvedKey = key;
        void this._resolveFromProvider(this.token);
      }
    }
  }

  private async _resolveFromProvider(token: string): Promise<void> {
    if (!this.provider || !token) return;
    this.loading = true;
    this.error = '';
    try {
      const resolved = await this.provider.resolveToken(token);
      if (this.token === token) {
        this.invitation = resolved;
        this._resolvedByProvider = true;
      }
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emit('fzl-invite-error', { message: this.error, error: err });
    } finally {
      this.loading = false;
    }
  }

  private async _handleAccept(): Promise<void> {
    if (!this.invitation || this.busy) return;
    this.error = '';

    if (this.provider) {
      this.busy = true;
      try {
        const result = await this.provider.accept({
          token: this.invitation.token,
          user: this.currentUser,
        });
        this.invitation = result.invitation;
        if (result.redirectTo) {
          this.redirectTo = result.redirectTo;
        }
        this.emit('fzl-invite-accept', {
          invitation: result.invitation,
          redirectTo: this.redirectTo || result.redirectTo,
        });
      } catch (err: unknown) {
        this.error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this.error, error: err });
      } finally {
        this.busy = false;
      }
      return;
    }

    const updated: FzlInvitation = {
      ...this.invitation,
      status: 'accepted',
      usesCount: (this.invitation.usesCount ?? 0) + 1,
      respondedAt: new Date().toISOString(),
    };
    this.invitation = updated;
    this.emit('fzl-invite-accept', {
      invitation: updated,
      redirectTo: this.redirectTo || undefined,
    });
  }

  private async _handleDecline(): Promise<void> {
    if (!this.invitation || this.busy) return;
    this.error = '';

    if (this.provider) {
      this.busy = true;
      try {
        const declined = await this.provider.decline({
          token: this.invitation.token,
          user: this.currentUser,
        });
        this.invitation = declined;
        this.emit('fzl-invite-decline', { invitation: declined });
      } catch (err: unknown) {
        this.error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this.error, error: err });
      } finally {
        this.busy = false;
      }
      return;
    }

    const updated: FzlInvitation = {
      ...this.invitation,
      status: 'declined',
      respondedAt: new Date().toISOString(),
    };
    this.invitation = updated;
    this.emit('fzl-invite-decline', { invitation: updated });
  }

  private _handleAuthRequest(mode: 'signin' | 'signup'): void {
    this.emit('fzl-invite-auth-request', {
      mode,
      token: this.invitation?.token || this.token,
      email: this.invitation?.invitee?.email || undefined,
    });
  }

  private _handleSwitchAccount(): void {
    this.emit('fzl-invite-switch-account', {
      token: this.invitation?.token || this.token,
      expectedEmail: this.invitation?.invitee?.email,
      currentEmail: this.currentUser?.email,
    });
  }

  override render() {
    if (this.loading) {
      return html`
        <div part="container" class="card" dir=${this._locale.dir}>
          <p role="status">${this._locale.t('loading')}</p>
        </div>
      `;
    }

    if (!this.invitation) {
      return html`
        <div part="container" class="card" dir=${this._locale.dir}>
          <h2>${this._locale.t('notFoundTitle')}</h2>
          <p class="notice error" role="alert">${this.error || this._locale.t('notFoundBody')}</p>
        </div>
      `;
    }

    const inv = this.invitation;
    const status = getEffectiveInvitationStatus(inv);
    const needsAuth = inv.requireAuthToAccept ?? this.requireAuth;
    const strictMode = inv.strictEmailMatch ?? this.strictEmailMatch;
    const mismatch = checkInvitationEmailMatch(inv, this.currentUser?.email) === 'mismatch';
    const isBlockedByMismatch = Boolean(this.currentUser && mismatch && strictMode === 'block');
    const isPending = status === 'pending';

    return html`
      <div part="container" class="card" dir=${this._locale.dir} data-resolved-provider=${this._resolvedByProvider}>
        <div part="header" class="header">
          <h2>${inv.resourceName || this._locale.t('titlePrefix')}</h2>
          <span class="badge ${status}">${status}</span>
        </div>

        <dl part="details">
          <dt>${this._locale.t('invitedBy')}</dt>
          <dd>${inv.inviter?.name || inv.inviter?.email || '—'}</dd>

          <dt>${this._locale.t('purposeLabel')}</dt>
          <dd>${inv.purpose}</dd>

          ${inv.resourceName
            ? html`
                <dt>${this._locale.t('resourceLabel')}</dt>
                <dd>${inv.resourceName}</dd>
              `
            : nothing}

          ${inv.role
            ? html`
                <dt>${this._locale.t('roleLabel')}</dt>
                <dd>${inv.role}</dd>
              `
            : nothing}

          ${inv.invitee?.email || inv.invitee?.name
            ? html`
                <dt>${this._locale.t('recipientLabel')}</dt>
                <dd>${inv.invitee.name || inv.invitee.email}</dd>
              `
            : nothing}

          ${inv.expiresAt
            ? html`
                <dt>${this._locale.t('expiresLabel')}</dt>
                <dd>
                  ${this._locale.formatDate(inv.expiresAt, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </dd>
              `
            : nothing}
        </dl>

        ${inv.message
          ? html`
              <blockquote class="message-box" aria-label=${this._locale.t('messageLabel')}>
                ${inv.message}
              </blockquote>
            `
          : nothing}

        ${this.error
          ? html`<p part="notice" class="notice error" role="alert">${this.error}</p>`
          : nothing}

        ${status === 'accepted'
          ? html`
              <div part="notice" class="notice success" role="status">
                <span>${this._locale.t('statusAccepted')}</span>
                ${this.redirectTo
                  ? html`
                      <button
                        type="button"
                        class="btn btn-primary"
                        @click=${() =>
                          this.emit('fzl-invite-open-resource', {
                            invitation: inv,
                            redirectTo: this.redirectTo,
                          })}
                      >
                        ${this._locale.t('openResourceBtn')}
                      </button>
                    `
                  : nothing}
              </div>
            `
          : status === 'declined'
            ? html`<p part="notice" class="notice error" role="status">${this._locale.t('statusDeclined')}</p>`
            : status === 'revoked'
              ? html`<p part="notice" class="notice error" role="alert">${this._locale.t('statusRevoked')}</p>`
              : status === 'expired'
                ? html`<p part="notice" class="notice error" role="alert">${this._locale.t('statusExpired')}</p>`
                : nothing}

        ${isPending && !this.currentUser && !needsAuth
          ? html`<p part="notice" class="notice">${this._locale.t('guestLinkNotice')}</p>`
          : nothing}

        ${isPending && needsAuth && !this.currentUser
          ? html`
              <div part="notice" class="notice warn">
                <span>${this._locale.t('authRequiredNotice')}</span>
                <div part="actions" class="actions">
                  <button
                    type="button"
                    class="btn btn-primary"
                    @click=${() => this._handleAuthRequest('signin')}
                  >
                    ${this._locale.t('signInBtn')}
                  </button>
                  <button
                    type="button"
                    class="btn btn-outline"
                    @click=${() => this._handleAuthRequest('signup')}
                  >
                    ${this._locale.t('signUpBtn')}
                  </button>
                </div>
              </div>
            `
          : nothing}

        ${isPending && this.currentUser && mismatch && strictMode !== 'ignore'
          ? html`
              <div
                part="notice"
                class="notice ${strictMode === 'block' ? 'error' : 'warn'}"
                role=${strictMode === 'block' ? 'alert' : 'status'}
              >
                <span>
                  ${interpolate(
                    strictMode === 'block'
                      ? this._locale.t('mismatchBlocked')
                      : this._locale.t('mismatchWarning'),
                    {
                      expected: inv.invitee?.email || '',
                      actual: this.currentUser.email || '',
                    }
                  )}
                </span>
                <button
                  type="button"
                  class="btn btn-outline"
                  @click=${this._handleSwitchAccount}
                >
                  ${this._locale.t('switchAccountBtn')}
                </button>
              </div>
            `
          : nothing}

        ${isPending && (!needsAuth || this.currentUser)
          ? html`
              <div part="actions" class="actions">
                <button
                  type="button"
                  class="btn btn-primary"
                  ?disabled=${this.busy || isBlockedByMismatch}
                  @click=${this._handleAccept}
                >
                  ${this.busy ? this._locale.t('acceptingBtn') : this._locale.t('acceptBtn')}
                </button>
                <button
                  type="button"
                  class="btn btn-danger-outline"
                  ?disabled=${this.busy}
                  @click=${this._handleDecline}
                >
                  ${this._locale.t('declineBtn')}
                </button>
              </div>
            `
          : nothing}
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-invite-accept')) {
  customElements.define('fzl-invite-accept', FzlInviteAccept);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-invite-accept': FzlInviteAccept;
  }
}
