import { LitElement, html, svg, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, type FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';
import '../contact-picker/contact-picker.component';
import type { FzlContactSelectDetail } from '../contact-picker/contact-picker.component';
import {
  DEFAULT_INVITE_CHANNELS,
  buildInviteShareUrls,
  buildInviteUrl,
  generateInviteToken,
  parseInviteJsonList,
  type FzlCreateInviteInput,
  type FzlInvitation,
  type FzlInviteChannel,
  type FzlInviteProvider,
  type FzlInvitePurpose,
  type FzlInviteUserRef,
} from './invite.types';
import { generateQrMatrix } from './qr-svg';

const COMPOSER_LOCALE: FzlLocaleDictionary<{
  heading: string;
  purposeLabel: string;
  resourceLabel: string;
  modePersonal: string;
  modeLink: string;
  recipientSection: string;
  pickContact: string;
  hideContacts: string;
  recipientName: string;
  recipientEmail: string;
  recipientPhone: string;
  roleLabel: string;
  ttlLabel: string;
  maxUsesLabel: string;
  unlimitedUses: string;
  singleUse: string;
  requireAuthLabel: string;
  messageLabel: string;
  messagePlaceholder: string;
  createButton: string;
  creatingButton: string;
  createAnother: string;
  readyTitle: string;
  copyLink: string;
  copied: string;
  shareWhatsapp: string;
  shareTelegram: string;
  shareEmail: string;
  shareQr: string;
  hideQr: string;
  shareNative: string;
  qrAlt: string;
  validationRecipient: string;
  ttlHoursOption: string;
  ttlDaysOption: string;
}> = {
  'pt-BR': {
    heading: 'Convidar participante',
    purposeLabel: 'Finalidade do convite',
    resourceLabel: 'Recurso / Contexto',
    modePersonal: 'Convite nominal',
    modeLink: 'Link compartilhável',
    recipientSection: 'Destinatário',
    pickContact: 'Selecionar contato',
    hideContacts: 'Ocultar contatos',
    recipientName: 'Nome (opcional)',
    recipientEmail: 'E-mail do convidado',
    recipientPhone: 'Telefone / WhatsApp (opcional)',
    roleLabel: 'Papel / Permissão',
    ttlLabel: 'Validade',
    maxUsesLabel: 'Limite de usos do link',
    unlimitedUses: 'Múltiplos usos (ilimitado)',
    singleUse: 'Uso único (1 pessoa)',
    requireAuthLabel: 'Exigir conta autenticada para aceitar',
    messageLabel: 'Mensagem personalizada (opcional)',
    messagePlaceholder: 'Escreva uma breve apresentação ou orientação...',
    createButton: 'Gerar convite',
    creatingButton: 'Gerando...',
    createAnother: 'Criar novo convite',
    readyTitle: 'Convite pronto para envio',
    copyLink: 'Copiar link',
    copied: 'Link copiado!',
    shareWhatsapp: 'WhatsApp',
    shareTelegram: 'Telegram',
    shareEmail: 'E-mail',
    shareQr: 'Mostrar QR Code',
    hideQr: 'Ocultar QR Code',
    shareNative: 'Compartilhar...',
    qrAlt: 'QR Code do link de convite',
    validationRecipient: 'Informe ao menos o e-mail ou telefone do destinatário para convite nominal.',
    ttlHoursOption: '{hours} horas',
    ttlDaysOption: '{days} dias',
  },
  'en-US': {
    heading: 'Invite participant',
    purposeLabel: 'Invitation purpose',
    resourceLabel: 'Resource / Context',
    modePersonal: 'Personal invite',
    modeLink: 'Shareable link',
    recipientSection: 'Recipient',
    pickContact: 'Pick contact',
    hideContacts: 'Hide contacts',
    recipientName: 'Name (optional)',
    recipientEmail: 'Recipient email',
    recipientPhone: 'Phone / WhatsApp (optional)',
    roleLabel: 'Role / Permission',
    ttlLabel: 'Expiration',
    maxUsesLabel: 'Link usage limit',
    unlimitedUses: 'Multi-use (unlimited)',
    singleUse: 'Single-use (1 person)',
    requireAuthLabel: 'Require authenticated account to accept',
    messageLabel: 'Personal message (optional)',
    messagePlaceholder: 'Add a short note or instructions...',
    createButton: 'Create invite',
    creatingButton: 'Creating...',
    createAnother: 'Create another invite',
    readyTitle: 'Invite ready to share',
    copyLink: 'Copy link',
    copied: 'Link copied!',
    shareWhatsapp: 'WhatsApp',
    shareTelegram: 'Telegram',
    shareEmail: 'Email',
    shareQr: 'Show QR Code',
    hideQr: 'Hide QR Code',
    shareNative: 'Share...',
    qrAlt: 'QR Code for invitation link',
    validationRecipient: 'Provide an email address or phone number for a personal invite.',
    ttlHoursOption: '{hours} hours',
    ttlDaysOption: '{days} days',
  },
  'es-ES': {
    heading: 'Invitar participante',
    purposeLabel: 'Propósito de la invitación',
    resourceLabel: 'Recurso / Contexto',
    modePersonal: 'Invitación nominal',
    modeLink: 'Enlace compartible',
    recipientSection: 'Destinatario',
    pickContact: 'Seleccionar contacto',
    hideContacts: 'Ocultar contactos',
    recipientName: 'Nombre (opcional)',
    recipientEmail: 'Correo del invitado',
    recipientPhone: 'Teléfono / WhatsApp (opcional)',
    roleLabel: 'Rol / Permiso',
    ttlLabel: 'Validez',
    maxUsesLabel: 'Límite de usos del enlace',
    unlimitedUses: 'Múltiples usos (ilimitado)',
    singleUse: 'Uso único (1 persona)',
    requireAuthLabel: 'Requerir cuenta autenticada para aceptar',
    messageLabel: 'Mensaje personalizado (opcional)',
    messagePlaceholder: 'Escribe una nota breve o instrucciones...',
    createButton: 'Generar invitación',
    creatingButton: 'Generando...',
    createAnother: 'Crear nueva invitación',
    readyTitle: 'Invitación lista para compartir',
    copyLink: 'Copiar enlace',
    copied: '¡Enlace copiado!',
    shareWhatsapp: 'WhatsApp',
    shareTelegram: 'Telegram',
    shareEmail: 'Correo',
    shareQr: 'Mostrar QR Code',
    hideQr: 'Ocultar QR Code',
    shareNative: 'Compartir...',
    qrAlt: 'Código QR del enlace de invitación',
    validationRecipient: 'Indica al menos el correo o teléfono del destinatario para una invitación nominal.',
    ttlHoursOption: '{hours} horas',
    ttlDaysOption: '{days} días',
  },
};

function parseChannels(raw: string | FzlInviteChannel[] | null | undefined): FzlInviteChannel[] {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return [...DEFAULT_INVITE_CHANNELS];
  }
  const items = raw
    .split(/[|,]/)
    .map((s) => s.trim().toLowerCase() as FzlInviteChannel)
    .filter((s) => DEFAULT_INVITE_CHANNELS.includes(s));
  return items.length > 0 ? items : [...DEFAULT_INVITE_CHANNELS];
}

/**
 * Multi-purpose User Invitation Composer Web Component (`<fzl-invite-composer>`).
 *
 * Allows apps using the AppShell (or standalone pages) to create personal nominal
 * invites or single/multi-use shareable invite links with role selection, expiration,
 * `<fzl-contact-picker>` integration, WhatsApp/Telegram/Email/Web Share actions,
 * and an offline CSP-safe client-side QR Code SVG.
 *
 * @customElement fzl-invite-composer
 * @tag fzl-invite-composer
 *
 * @fires {CustomEvent<{ invitation: FzlInvitation; url: string }>} fzl-invite-created - Dispatched when an invite is generated
 * @fires {CustomEvent<{ invitation: FzlInvitation; channel: FzlInviteChannel; url: string }>} fzl-invite-share - Dispatched when a share action is clicked
 * @fires {CustomEvent<{ message: string; error?: unknown }>} fzl-invite-error - Dispatched when validation or provider creation fails
 *
 * @csspart container - Outer composer card container
 * @csspart header - Header row with title and mode toggle
 * @csspart form - Invitation form element
 * @csspart share-panel - Result panel showing link, share buttons, and QR code
 * @csspart qr-code - Rendered SVG QR Code element
 */
export class FzlInviteComposer extends FzlWidgetMixin(LitElement) {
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
        padding: var(--_fzl-space-4);
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-lg);
        background-color: var(--_fzl-color-surface);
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

      .mode-tabs {
        display: inline-flex;
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        overflow: hidden;
      }

      .mode-btn {
        border: none;
        background: var(--_fzl-color-surface);
        color: var(--_fzl-color-text-muted);
        padding: 6px 12px;
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs);
        font-weight: var(--_fzl-font-weight-semibold);
        cursor: pointer;
      }

      .mode-btn[aria-pressed='true'] {
        background: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary-contrast);
      }

      .mode-btn:focus-visible,
      .btn:focus-visible,
      .share-btn:focus-visible {
        outline: none;
        box-shadow: var(--_fzl-focus-ring);
      }

      form {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-3);
      }

      .grid-2 {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: var(--_fzl-space-3);
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      label {
        font-size: var(--_fzl-font-size-sm);
        font-weight: var(--_fzl-font-weight-medium);
      }

      input,
      select,
      textarea {
        width: 100%;
        padding: 8px 10px;
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface);
        color: var(--_fzl-color-text);
        font-family: inherit;
        font-size: var(--_fzl-font-size-sm);
      }

      input:focus,
      select:focus,
      textarea:focus {
        outline: none;
        border-color: var(--_fzl-color-primary);
        box-shadow: var(--_fzl-focus-ring);
      }

      .recipient-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--_fzl-space-2);
        flex-wrap: wrap;
      }

      .picker-wrap {
        padding: var(--_fzl-space-3);
        border: 1px dashed var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface-muted);
      }

      .checkbox-row {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: var(--_fzl-font-size-sm);
        cursor: pointer;
      }

      .checkbox-row input[type='checkbox'] {
        width: 16px;
        height: 16px;
        accent-color: var(--_fzl-color-primary);
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid transparent;
        font-family: inherit;
        font-size: var(--_fzl-font-size-sm);
        font-weight: var(--_fzl-font-weight-semibold);
        cursor: pointer;
        transition: background-color var(--_fzl-transition-fast);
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

      .btn-outline:hover:not(:disabled) {
        background: var(--_fzl-color-surface-muted);
        border-color: var(--_fzl-color-border-hover);
      }

      .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .error-alert {
        margin: 0;
        padding: 8px 12px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid var(--_fzl-color-danger);
        color: var(--_fzl-color-danger);
        background: rgba(185, 28, 28, 0.08);
        font-size: var(--_fzl-font-size-sm);
      }

      .share-panel {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-3);
        padding: var(--_fzl-space-3);
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface-muted);
      }

      .share-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: var(--_fzl-space-2);
      }

      .share-title {
        font-weight: var(--_fzl-font-weight-semibold);
        font-size: var(--_fzl-font-size-sm);
        color: var(--_fzl-color-success);
      }

      .link-row {
        display: flex;
        gap: var(--_fzl-space-2);
        flex-wrap: wrap;
      }

      .link-row input {
        flex: 1 1 220px;
        font-family: monospace;
        font-size: var(--_fzl-font-size-xs);
      }

      .share-actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_fzl-space-2);
      }

      .share-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid var(--_fzl-color-border);
        background: var(--_fzl-color-surface);
        color: var(--_fzl-color-text);
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs);
        font-weight: var(--_fzl-font-weight-medium);
        cursor: pointer;
      }

      .share-btn:hover {
        border-color: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary);
      }

      .qr-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: var(--_fzl-space-3);
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: #ffffff;
        align-self: flex-start;
      }

      :host([data-fzl-hc]) .card {
        border-width: 2px;
      }

      @media (prefers-reduced-motion: reduce) {
        .btn {
          transition: none;
        }
      }

      @media (forced-colors: active) {
        .card,
        .share-panel,
        .mode-tabs {
          border: 2px solid CanvasText;
        }
      }
    `,
  ];

  /** Default or locked purpose identifier (e.g. 'workspace-member', 'webrtc-call') */
  @property({ type: String })
  purpose = '';

  /** Prevents switching `purpose` when opened from a specific resource context */
  @property({ type: Boolean, attribute: 'lock-purpose', reflect: true })
  lockPurpose = false;

  /** Purpose definitions array or JSON array string */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseInviteJsonList<FzlInvitePurpose>(value),
    },
  })
  purposes: FzlInvitePurpose[] = [];

  /** Target resource ID (room ID, document ID, workspace ID, etc.) */
  @property({ type: String, attribute: 'resource-id' })
  resourceId = '';

  /** Human-readable target resource name displayed to the invitee */
  @property({ type: String, attribute: 'resource-name' })
  resourceName = '';

  /** Invitation delivery mode (`'personal' | 'link'`) */
  @property({ type: String, reflect: true })
  mode: 'personal' | 'link' = 'personal';

  /** Allows switching between personal invite and shareable link modes */
  @property({ type: Boolean, attribute: 'allow-mode-switch', reflect: true })
  allowModeSwitch = true;

  /** Enables choosing multi-use links when `mode="link"` */
  @property({ type: Boolean, attribute: 'allow-multi-use', reflect: true })
  allowMultiUse = true;

  /** Enables inline `<fzl-contact-picker>` selection for personal invites */
  @property({ type: Boolean, attribute: 'allow-contact-picker', reflect: true })
  allowContactPicker = true;

  /** Shows QR Code immediately once an invite link is created */
  @property({ type: Boolean, attribute: 'show-qr', reflect: true })
  showQr = true;

  /** Enabled sharing channels (`'copy,whatsapp,telegram,email,qr,native'`) */
  @property({ type: String })
  channels = 'copy,whatsapp,telegram,email,qr,native';

  /** Base URL used when building `#/convite/:token` share links */
  @property({ type: String, attribute: 'base-url' })
  baseUrl = '';

  /** Disables interaction */
  @property({ type: Boolean, reflect: true })
  disabled = false;

  /** Optional invite provider (`inviteService.getProvider()` or custom adapter) */
  @property({ attribute: false })
  provider: FzlInviteProvider | null = null;

  /** Optional currently signed-in user reference */
  @property({ attribute: false })
  currentUser: FzlInviteUserRef | null = null;

  @state() private _selectedPurpose = '';
  @state() private _role = '';
  @state() private _ttlHours = 72;
  @state() private _maxUses = 1;
  @state() private _requireAuth = true;
  @state() private _recipientName = '';
  @state() private _recipientEmail = '';
  @state() private _recipientPhone = '';
  @state() private _message = '';
  @state() private _showContactPicker = false;
  @state() private _busy = false;
  @state() private _error = '';
  @state() private _created: FzlInvitation | null = null;
  @state() private _createdUrl = '';
  @state() private _qrVisible = true;
  @state() private _copied = false;

  private _locale = new FzlLocaleController(this, { dictionary: COMPOSER_LOCALE });
  private _copyTimer: ReturnType<typeof setTimeout> | null = null;

  override disconnectedCallback(): void {
    if (this._copyTimer !== null) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);

    if (changed.has('purpose') || changed.has('purposes')) {
      const list = Array.isArray(this.purposes) ? this.purposes : [];
      const candidate = this.purpose || this._selectedPurpose || list[0]?.id || 'default';
      if (candidate !== this._selectedPurpose || changed.has('purposes')) {
        this._selectedPurpose = candidate;
        this._applyPurposeDefaults(candidate);
      }
    }

    if (changed.has('showQr')) {
      this._qrVisible = this.showQr;
    }
  }

  private _activePurposeConfig(): FzlInvitePurpose | undefined {
    const list = Array.isArray(this.purposes) ? this.purposes : [];
    return list.find((p) => p.id === this._selectedPurpose);
  }

  private _applyPurposeDefaults(purposeId: string): void {
    const list = Array.isArray(this.purposes) ? this.purposes : [];
    const cfg = list.find((p) => p.id === purposeId);
    if (!cfg) return;
    if (cfg.defaultRole !== undefined) {
      this._role = cfg.defaultRole;
    } else if (cfg.roles?.length) {
      this._role = cfg.roles[0].value;
    } else {
      this._role = '';
    }
    if (typeof cfg.defaultTtlHours === 'number' && cfg.defaultTtlHours > 0) {
      this._ttlHours = cfg.defaultTtlHours;
    }
    if (typeof cfg.requireAuthToAccept === 'boolean') {
      this._requireAuth = cfg.requireAuthToAccept;
    }
    if (this.mode === 'link') {
      this._maxUses = cfg.allowMultiUse === false ? 1 : this._maxUses;
    }
  }

  private _resolvedChannels(): FzlInviteChannel[] {
    const cfg = this._activePurposeConfig();
    if (cfg?.channels?.length) {
      return cfg.channels;
    }
    return parseChannels(this.channels);
  }

  private _handleContactSelected(e: CustomEvent<FzlContactSelectDetail>): void {
    const contact = e.detail?.contacts?.[0];
    if (!contact) return;
    if (contact.name?.[0]) this._recipientName = contact.name[0];
    if (contact.email?.[0]) this._recipientEmail = contact.email[0];
    if (contact.tel?.[0]) this._recipientPhone = contact.tel[0];
    this._showContactPicker = false;
    this._error = '';
  }

  private async _handleSubmit(e: Event): Promise<void> {
    e.preventDefault();
    if (this.disabled || this._busy) return;

    this._error = '';
    if (this.mode === 'personal' && !this._recipientEmail.trim() && !this._recipientPhone.trim()) {
      this._error = this._locale.t('validationRecipient');
      this.emit('fzl-invite-error', { message: this._error });
      return;
    }

    const purposeCfg = this._activePurposeConfig();
    const purposeId = this._selectedPurpose || this.purpose || 'default';
    const inviter = this.currentUser ?? { id: 'local-user', name: 'Usuário' };
    const maxUses = this.mode === 'link' ? this._maxUses : 1;

    const payload: FzlCreateInviteInput & { inviter: FzlInviteUserRef } = {
      purpose: purposeId,
      resourceId: this.resourceId.trim() || undefined,
      resourceName: this.resourceName.trim() || undefined,
      role: this._role || undefined,
      mode: this.mode,
      inviter,
      invitee:
        this.mode === 'personal'
          ? {
              name: this._recipientName.trim() || undefined,
              email: this._recipientEmail.trim() || undefined,
              phone: this._recipientPhone.trim() || undefined,
            }
          : undefined,
      message: this._message.trim() || undefined,
      maxUses,
      ttlHours: this._ttlHours,
      requireAuthToAccept: this._requireAuth,
      strictEmailMatch: purposeCfg?.strictEmailMatch ?? 'warn',
    };

    this._busy = true;
    try {
      let invitation: FzlInvitation;
      if (this.provider) {
        invitation = await this.provider.create(payload);
      } else {
        const now = Date.now();
        invitation = {
          id: `inv_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          token: generateInviteToken(),
          purpose: payload.purpose,
          resourceId: payload.resourceId,
          resourceName: payload.resourceName,
          role: payload.role,
          mode: this.mode,
          inviter,
          invitee: payload.invitee,
          message: payload.message,
          status: 'pending',
          maxUses,
          usesCount: 0,
          createdAt: new Date(now).toISOString(),
          expiresAt:
            this._ttlHours > 0 ? new Date(now + this._ttlHours * 3600 * 1000).toISOString() : undefined,
          requireAuthToAccept: payload.requireAuthToAccept,
          strictEmailMatch: payload.strictEmailMatch,
        };
      }

      const url = buildInviteUrl(invitation.token, {
        baseUrl: this.baseUrl || undefined,
      });
      this._created = invitation;
      this._createdUrl = url;
      this._qrVisible = this.showQr;
      this._copied = false;

      this.emit('fzl-invite-created', { invitation, url });
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emit('fzl-invite-error', { message: this._error, error: err });
    } finally {
      this._busy = false;
    }
  }

  private async _handleShare(channel: FzlInviteChannel): Promise<void> {
    if (!this._created || !this._createdUrl) return;
    const invitation = this._created;
    const url = this._createdUrl;

    this.emit('fzl-invite-share', { invitation, channel, url });

    if (channel === 'copy') {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          this._copied = true;
          if (this._copyTimer !== null) clearTimeout(this._copyTimer);
          this._copyTimer = setTimeout(() => {
            this._copied = false;
            this._copyTimer = null;
          }, 2000);
        } catch {
          // Clipboard permission may be restricted in headless contexts
        }
      }
      return;
    }

    if (channel === 'qr') {
      this._qrVisible = !this._qrVisible;
      return;
    }

    const title = invitation.resourceName || this._activePurposeConfig()?.label || invitation.purpose;
    const text = invitation.message || title;

    if (channel === 'native') {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title, text, url });
        } catch {
          // User cancelled native share sheet
        }
      }
      return;
    }

    const shareUrls = buildInviteShareUrls({
      url,
      title,
      text,
      email: invitation.invitee?.email,
      phone: invitation.invitee?.phone,
    });
    const href = shareUrls[channel as 'whatsapp' | 'telegram' | 'email'];
    if (href && typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(href, '_blank', 'noopener,noreferrer');
    }
  }

  private _renderQrSvg() {
    if (!this._createdUrl || !this._qrVisible) return nothing;
    try {
      const matrix = generateQrMatrix(this._createdUrl);
      const count = matrix.length;
      const margin = 2;
      const total = count + margin * 2;
      let pathData = '';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (matrix[r][c]) {
            pathData += `M${c + margin},${r + margin}h1v1h-1z`;
          }
        }
      }
      return html`
        <div class="qr-box">
          <svg
            part="qr-code"
            role="img"
            aria-label=${this._locale.t('qrAlt')}
            width="160"
            height="160"
            viewBox="0 0 ${total} ${total}"
            shape-rendering="crispEdges"
          >
            ${svg`<rect width="${total}" height="${total}" fill="#ffffff" /><path d="${pathData}" fill="#0f172a" />`}
          </svg>
        </div>
      `;
    } catch {
      return nothing;
    }
  }

  override render() {
    const purposes = Array.isArray(this.purposes) ? this.purposes : [];
    const activePurpose = this._activePurposeConfig();
    const roles = activePurpose?.roles ?? [];
    const channels = this._resolvedChannels();
    const hasNativeShare =
      typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    const showMultiUseOption =
      this.mode === 'link' && this.allowMultiUse && activePurpose?.allowMultiUse !== false;

    return html`
      <div part="container" class="card" dir=${this._locale.dir}>
        <div part="header" class="header">
          <h2>${this._locale.t('heading')}</h2>
          ${this.allowModeSwitch
            ? html`
                <div class="mode-tabs" role="group" aria-label=${this._locale.t('heading')}>
                  <button
                    type="button"
                    class="mode-btn"
                    aria-pressed=${this.mode === 'personal' ? 'true' : 'false'}
                    ?disabled=${this.disabled}
                    @click=${() => {
                      this.mode = 'personal';
                      this._error = '';
                    }}
                  >
                    ${this._locale.t('modePersonal')}
                  </button>
                  <button
                    type="button"
                    class="mode-btn"
                    aria-pressed=${this.mode === 'link' ? 'true' : 'false'}
                    ?disabled=${this.disabled}
                    @click=${() => {
                      this.mode = 'link';
                      this._error = '';
                    }}
                  >
                    ${this._locale.t('modeLink')}
                  </button>
                </div>
              `
            : nothing}
        </div>

        <form part="form" @submit=${this._handleSubmit} novalidate>
          ${purposes.length > 0 && !this.lockPurpose
            ? html`
                <div class="field">
                  <label for="fzl-inv-purpose">${this._locale.t('purposeLabel')}</label>
                  <select
                    id="fzl-inv-purpose"
                    .value=${this._selectedPurpose}
                    ?disabled=${this.disabled}
                    @change=${(e: Event) => {
                      const val = (e.target as HTMLSelectElement).value;
                      this._selectedPurpose = val;
                      this._applyPurposeDefaults(val);
                    }}
                  >
                    ${purposes.map(
                      (p) => html`<option value=${p.id}>${p.label || p.id}</option>`
                    )}
                  </select>
                </div>
              `
            : nothing}

          ${this.resourceName
            ? html`
                <div class="field">
                  <label>${this._locale.t('resourceLabel')}</label>
                  <input type="text" .value=${this.resourceName} readonly />
                </div>
              `
            : nothing}

          ${this.mode === 'personal'
            ? html`
                <div class="recipient-bar">
                  <strong>${this._locale.t('recipientSection')}</strong>
                  ${this.allowContactPicker
                    ? html`
                        <button
                          type="button"
                          class="btn btn-outline"
                          ?disabled=${this.disabled}
                          @click=${() => (this._showContactPicker = !this._showContactPicker)}
                        >
                          ${this._showContactPicker
                            ? this._locale.t('hideContacts')
                            : this._locale.t('pickContact')}
                        </button>
                      `
                    : nothing}
                </div>

                ${this._showContactPicker
                  ? html`
                      <div class="picker-wrap">
                        <fzl-contact-picker
                          properties="name,tel,email"
                          button-label=${this._locale.t('pickContact')}
                          @fzl-contact-select=${this._handleContactSelected}
                        ></fzl-contact-picker>
                      </div>
                    `
                  : nothing}

                <div class="grid-2">
                  <div class="field">
                    <label for="fzl-inv-email">${this._locale.t('recipientEmail')}</label>
                    <input
                      id="fzl-inv-email"
                      type="email"
                      .value=${this._recipientEmail}
                      ?disabled=${this.disabled}
                      placeholder="pessoa@exemplo.com"
                      @input=${(e: Event) =>
                        (this._recipientEmail = (e.target as HTMLInputElement).value)}
                    />
                  </div>
                  <div class="field">
                    <label for="fzl-inv-name">${this._locale.t('recipientName')}</label>
                    <input
                      id="fzl-inv-name"
                      type="text"
                      .value=${this._recipientName}
                      ?disabled=${this.disabled}
                      @input=${(e: Event) =>
                        (this._recipientName = (e.target as HTMLInputElement).value)}
                    />
                  </div>
                </div>

                <div class="field">
                  <label for="fzl-inv-phone">${this._locale.t('recipientPhone')}</label>
                  <input
                    id="fzl-inv-phone"
                    type="tel"
                    .value=${this._recipientPhone}
                    ?disabled=${this.disabled}
                    placeholder="+55 11 99999-9999"
                    @input=${(e: Event) =>
                      (this._recipientPhone = (e.target as HTMLInputElement).value)}
                  />
                </div>
              `
            : nothing}

          <div class="grid-2">
            ${roles.length > 0
              ? html`
                  <div class="field">
                    <label for="fzl-inv-role">${this._locale.t('roleLabel')}</label>
                    <select
                      id="fzl-inv-role"
                      .value=${this._role}
                      ?disabled=${this.disabled}
                      @change=${(e: Event) =>
                        (this._role = (e.target as HTMLSelectElement).value)}
                    >
                      ${roles.map(
                        (r) => html`<option value=${r.value}>${r.label || r.value}</option>`
                      )}
                    </select>
                  </div>
                `
              : nothing}

            <div class="field">
              <label for="fzl-inv-ttl">${this._locale.t('ttlLabel')}</label>
              <select
                id="fzl-inv-ttl"
                .value=${String(this._ttlHours)}
                ?disabled=${this.disabled}
                @change=${(e: Event) =>
                  (this._ttlHours = Number((e.target as HTMLSelectElement).value) || 72)}
              >
                <option value="2">2 ${this._locale.t('ttlHoursOption').replace('{hours}', '').trim()}</option>
                <option value="24">24 ${this._locale.t('ttlHoursOption').replace('{hours}', '').trim()}</option>
                <option value="72">3 ${this._locale.t('ttlDaysOption').replace('{days}', '').trim()}</option>
                <option value="168">7 ${this._locale.t('ttlDaysOption').replace('{days}', '').trim()}</option>
              </select>
            </div>

            ${showMultiUseOption
              ? html`
                  <div class="field">
                    <label for="fzl-inv-uses">${this._locale.t('maxUsesLabel')}</label>
                    <select
                      id="fzl-inv-uses"
                      .value=${String(this._maxUses)}
                      ?disabled=${this.disabled}
                      @change=${(e: Event) =>
                        (this._maxUses = Number((e.target as HTMLSelectElement).value))}
                    >
                      <option value="1">${this._locale.t('singleUse')}</option>
                      <option value="0">${this._locale.t('unlimitedUses')}</option>
                      <option value="5">5</option>
                      <option value="25">25</option>
                    </select>
                  </div>
                `
              : nothing}
          </div>

          ${this.mode === 'link'
            ? html`
                <label class="checkbox-row">
                  <input
                    type="checkbox"
                    .checked=${this._requireAuth}
                    ?disabled=${this.disabled}
                    @change=${(e: Event) =>
                      (this._requireAuth = (e.target as HTMLInputElement).checked)}
                  />
                  <span>${this._locale.t('requireAuthLabel')}</span>
                </label>
              `
            : nothing}

          <div class="field">
            <label for="fzl-inv-msg">${this._locale.t('messageLabel')}</label>
            <textarea
              id="fzl-inv-msg"
              rows="2"
              .value=${this._message}
              ?disabled=${this.disabled}
              placeholder=${this._locale.t('messagePlaceholder')}
              @input=${(e: Event) =>
                (this._message = (e.target as HTMLTextAreaElement).value)}
            ></textarea>
          </div>

          ${this._error
            ? html`<p class="error-alert" role="alert">${this._error}</p>`
            : nothing}

          <div>
            <button
              type="submit"
              class="btn btn-primary"
              ?disabled=${this.disabled || this._busy}
            >
              ${this._busy ? this._locale.t('creatingButton') : this._locale.t('createButton')}
            </button>
          </div>
        </form>

        ${this._created
          ? html`
              <div part="share-panel" class="share-panel" role="region" aria-label=${this._locale.t('readyTitle')}>
                <div class="share-header">
                  <span class="share-title">${this._locale.t('readyTitle')}</span>
                  <button
                    type="button"
                    class="share-btn"
                    @click=${() => {
                      this._created = null;
                      this._createdUrl = '';
                      this._recipientEmail = '';
                      this._recipientName = '';
                      this._recipientPhone = '';
                      this._message = '';
                    }}
                  >
                    ${this._locale.t('createAnother')}
                  </button>
                </div>

                <div class="link-row">
                  <input
                    type="text"
                    readonly
                    .value=${this._createdUrl}
                    aria-label=${this._locale.t('readyTitle')}
                  />
                  ${channels.includes('copy')
                    ? html`
                        <button
                          type="button"
                          class="btn btn-outline"
                          @click=${() => this._handleShare('copy')}
                        >
                          ${this._copied ? this._locale.t('copied') : this._locale.t('copyLink')}
                        </button>
                      `
                    : nothing}
                </div>

                <div class="share-actions">
                  ${channels.includes('whatsapp')
                    ? html`<button type="button" class="share-btn" @click=${() => this._handleShare('whatsapp')}>
                        ${this._locale.t('shareWhatsapp')}
                      </button>`
                    : nothing}
                  ${channels.includes('telegram')
                    ? html`<button type="button" class="share-btn" @click=${() => this._handleShare('telegram')}>
                        ${this._locale.t('shareTelegram')}
                      </button>`
                    : nothing}
                  ${channels.includes('email')
                    ? html`<button type="button" class="share-btn" @click=${() => this._handleShare('email')}>
                        ${this._locale.t('shareEmail')}
                      </button>`
                    : nothing}
                  ${channels.includes('qr')
                    ? html`<button
                        type="button"
                        class="share-btn"
                        aria-expanded=${this._qrVisible ? 'true' : 'false'}
                        @click=${() => this._handleShare('qr')}
                      >
                        ${this._qrVisible ? this._locale.t('hideQr') : this._locale.t('shareQr')}
                      </button>`
                    : nothing}
                  ${channels.includes('native') && hasNativeShare
                    ? html`<button type="button" class="share-btn" @click=${() => this._handleShare('native')}>
                        ${this._locale.t('shareNative')}
                      </button>`
                    : nothing}
                </div>

                ${this._renderQrSvg()}
              </div>
            `
          : nothing}
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-invite-composer')) {
  customElements.define('fzl-invite-composer', FzlInviteComposer);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-invite-composer': FzlInviteComposer;
  }
}
