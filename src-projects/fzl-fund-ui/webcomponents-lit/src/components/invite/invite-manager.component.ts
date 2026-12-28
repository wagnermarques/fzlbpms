import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, type FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';
import {
  buildInviteUrl,
  getEffectiveInvitationStatus,
  parseInviteJsonList,
  type FzlInvitation,
  type FzlInviteProvider,
  type FzlInvitePurpose,
  type FzlInviteStatus,
  type FzlInviteUserRef,
} from './invite.types';

const MANAGER_LOCALE: FzlLocaleDictionary<{
  title: string;
  newInviteBtn: string;
  tabReceived: string;
  tabSent: string;
  filterStatus: string;
  filterPurpose: string;
  allStatuses: string;
  allPurposes: string;
  statusPending: string;
  statusAccepted: string;
  statusDeclined: string;
  statusRevoked: string;
  statusExpired: string;
  emptyReceived: string;
  emptySent: string;
  loading: string;
  acceptBtn: string;
  declineBtn: string;
  openBtn: string;
  copyBtn: string;
  copiedBtn: string;
  resendBtn: string;
  revokeBtn: string;
  fromPrefix: string;
  toPrefix: string;
  openLinkLabel: string;
  usesLabel: string;
}> = {
  'pt-BR': {
    title: 'Convites',
    newInviteBtn: 'Novo convite',
    tabReceived: 'Recebidos',
    tabSent: 'Enviados',
    filterStatus: 'Status',
    filterPurpose: 'Finalidade',
    allStatuses: 'Todos os status',
    allPurposes: 'Todas as finalidades',
    statusPending: 'Pendente',
    statusAccepted: 'Aceito',
    statusDeclined: 'Recusado',
    statusRevoked: 'Revogado',
    statusExpired: 'Expirado',
    emptyReceived: 'Nenhum convite recebido corresponde aos filtros.',
    emptySent: 'Nenhum convite enviado corresponde aos filtros.',
    loading: 'Carregando convites...',
    acceptBtn: 'Aceitar',
    declineBtn: 'Recusar',
    openBtn: 'Abrir',
    copyBtn: 'Copiar link',
    copiedBtn: 'Copiado!',
    resendBtn: 'Reenviar',
    revokeBtn: 'Revogar',
    fromPrefix: 'De:',
    toPrefix: 'Para:',
    openLinkLabel: 'Link aberto',
    usesLabel: 'Usos:',
  },
  'en-US': {
    title: 'Invitations',
    newInviteBtn: 'New invite',
    tabReceived: 'Received',
    tabSent: 'Sent',
    filterStatus: 'Status',
    filterPurpose: 'Purpose',
    allStatuses: 'All statuses',
    allPurposes: 'All purposes',
    statusPending: 'Pending',
    statusAccepted: 'Accepted',
    statusDeclined: 'Declined',
    statusRevoked: 'Revoked',
    statusExpired: 'Expired',
    emptyReceived: 'No received invitations match your filters.',
    emptySent: 'No sent invitations match your filters.',
    loading: 'Loading invitations...',
    acceptBtn: 'Accept',
    declineBtn: 'Decline',
    openBtn: 'Open',
    copyBtn: 'Copy link',
    copiedBtn: 'Copied!',
    resendBtn: 'Resend',
    revokeBtn: 'Revoke',
    fromPrefix: 'From:',
    toPrefix: 'To:',
    openLinkLabel: 'Shareable link',
    usesLabel: 'Uses:',
  },
  'es-ES': {
    title: 'Invitaciones',
    newInviteBtn: 'Nueva invitación',
    tabReceived: 'Recibidas',
    tabSent: 'Enviadas',
    filterStatus: 'Estado',
    filterPurpose: 'Propósito',
    allStatuses: 'Todos los estados',
    allPurposes: 'Todos los propósitos',
    statusPending: 'Pendiente',
    statusAccepted: 'Aceptada',
    statusDeclined: 'Rechazada',
    statusRevoked: 'Revocada',
    statusExpired: 'Expirada',
    emptyReceived: 'Ninguna invitación recibida coincide con los filtros.',
    emptySent: 'Ninguna invitación enviada coincide con los filtros.',
    loading: 'Cargando invitaciones...',
    acceptBtn: 'Aceptar',
    declineBtn: 'Rechazar',
    openBtn: 'Abrir',
    copyBtn: 'Copiar enlace',
    copiedBtn: '¡Copiado!',
    resendBtn: 'Reenviar',
    revokeBtn: 'Revocar',
    fromPrefix: 'De:',
    toPrefix: 'Para:',
    openLinkLabel: 'Enlace abierto',
    usesLabel: 'Usos:',
  },
};

/**
 * Received & Sent Invitations Dashboard Web Component (`<fzl-invite-manager>`).
 *
 * Manages incoming and outgoing invitations across any registered purposes,
 * featuring pending badges, status/purpose filtering, Accept/Decline actions,
 * and Copy Link / Resend / Revoke management.
 *
 * @customElement fzl-invite-manager
 * @tag fzl-invite-manager
 *
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-accept - Dispatched when accepting a received invite
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-decline - Dispatched when declining a received invite
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-revoke - Dispatched when revoking a sent invite
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-resend - Dispatched when resending a sent invite
 * @fires {CustomEvent<{ invitation: FzlInvitation; url: string }>} fzl-invite-copy-link - Dispatched when copying an invite URL
 * @fires {CustomEvent<{ invitation: FzlInvitation }>} fzl-invite-open - Dispatched when opening an accepted or previewed invite
 * @fires {CustomEvent<void>} fzl-invite-new - Dispatched when the "New invite" button is clicked
 * @fires {CustomEvent<{ message: string; error?: unknown }>} fzl-invite-error - Dispatched when a provider action fails
 *
 * @csspart container - Outer dashboard wrapper
 * @csspart tabs - Tab strip (`Received` / `Sent`)
 * @csspart filters - Status and purpose filter controls
 * @csspart list - Invitation items list
 * @csspart item - Individual invitation card row
 */
export class FzlInviteManager extends FzlWidgetMixin(LitElement) {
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

      .manager {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-4);
      }

      .top-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--_fzl-space-3);
      }

      .tabs {
        display: inline-flex;
        gap: 6px;
        border-bottom: 1px solid var(--_fzl-color-border);
      }

      .tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border: none;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: var(--_fzl-color-text-muted);
        font-family: inherit;
        font-size: var(--_fzl-font-size-sm);
        font-weight: var(--_fzl-font-weight-semibold);
        cursor: pointer;
      }

      .tab-btn[aria-selected='true'] {
        color: var(--_fzl-color-primary);
        border-bottom-color: var(--_fzl-color-primary);
      }

      .count-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 18px;
        padding: 0 6px;
        border-radius: 999px;
        font-size: 0.72rem;
        background: var(--_fzl-color-surface-muted);
        color: var(--_fzl-color-text);
        border: 1px solid var(--_fzl-color-border);
      }

      .filters {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_fzl-space-3);
      }

      .filter-field {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: var(--_fzl-font-size-xs);
      }

      select {
        padding: 6px 10px;
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface);
        color: var(--_fzl-color-text);
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs);
      }

      .list {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-3);
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .item-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--_fzl-space-3);
        padding: var(--_fzl-space-3) var(--_fzl-space-4);
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        background: var(--_fzl-color-surface);
      }

      .item-main {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 220px;
        flex: 1 1 280px;
      }

      .item-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .item-title {
        font-weight: var(--_fzl-font-weight-semibold);
        font-size: var(--_fzl-font-size-sm);
      }

      .status-badge {
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: var(--_fzl-font-weight-semibold);
        border: 1px solid var(--_fzl-color-border);
      }

      .status-badge.pending {
        color: var(--_fzl-color-primary);
        border-color: var(--_fzl-color-primary);
      }

      .status-badge.accepted {
        color: var(--_fzl-color-success);
        border-color: var(--_fzl-color-success);
      }

      .status-badge.declined,
      .status-badge.revoked,
      .status-badge.expired {
        color: var(--_fzl-color-danger);
        border-color: var(--_fzl-color-danger);
      }

      .item-meta {
        font-size: var(--_fzl-font-size-xs);
        color: var(--_fzl-color-text-muted);
      }

      .item-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .btn {
        padding: 6px 12px;
        border-radius: var(--_fzl-radius-md);
        border: 1px solid var(--_fzl-color-border);
        background: var(--_fzl-color-surface);
        color: var(--_fzl-color-text);
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs);
        font-weight: var(--_fzl-font-weight-semibold);
        cursor: pointer;
      }

      .btn-primary {
        background: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary-contrast);
        border-color: var(--_fzl-color-primary);
      }

      .btn-danger {
        color: var(--_fzl-color-danger);
        border-color: var(--_fzl-color-danger);
      }

      .btn:focus-visible,
      .tab-btn:focus-visible {
        outline: none;
        box-shadow: var(--_fzl-focus-ring);
      }

      .empty {
        padding: var(--_fzl-space-6);
        text-align: center;
        border: 1px dashed var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        color: var(--_fzl-color-text-muted);
        font-size: var(--_fzl-font-size-sm);
      }
    `,
  ];

  /** Active tab (`'received' | 'sent'`) */
  @property({ type: String, attribute: 'active-tab', reflect: true })
  activeTab: 'received' | 'sent' = 'received';

  /** Received invitations array or JSON string */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseInviteJsonList<FzlInvitation>(value),
    },
  })
  received: FzlInvitation[] = [];

  /** Sent invitations array or JSON string */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseInviteJsonList<FzlInvitation>(value),
    },
  })
  sent: FzlInvitation[] = [];

  /** Purpose metadata definitions used for filter labels */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseInviteJsonList<FzlInvitePurpose>(value),
    },
  })
  purposes: FzlInvitePurpose[] = [];

  /** Status filter (`'all' | 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired'`) */
  @property({ type: String, attribute: 'status-filter', reflect: true })
  statusFilter: 'all' | 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired' = 'all';

  /** Optional purpose filter */
  @property({ type: String, attribute: 'purpose-filter', reflect: true })
  purposeFilter = '';

  /** Shows "New invite" trigger button */
  @property({ type: Boolean, attribute: 'show-new-button', reflect: true })
  showNewButton = true;

  /** Loading state */
  @property({ type: Boolean, reflect: true })
  loading = false;

  /** Base URL for copied invite links */
  @property({ type: String, attribute: 'base-url' })
  baseUrl = '';

  /** Optional invite provider to load & mutate items directly */
  @property({ attribute: false })
  provider: FzlInviteProvider | null = null;

  /** Optional current user passed to `provider` operations */
  @property({ attribute: false })
  currentUser: FzlInviteUserRef | null = null;

  @state() private _copiedId = '';
  @state() private _error = '';

  private _locale = new FzlLocaleController(this, { dictionary: MANAGER_LOCALE });
  private _unsubProvider: (() => void) | null = null;
  private _copyTimer: ReturnType<typeof setTimeout> | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this._bindProvider();
    if (this.provider) {
      void this.refresh();
    }
  }

  override disconnectedCallback(): void {
    this._unsubProvider?.();
    this._unsubProvider = null;
    if (this._copyTimer !== null) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('provider')) {
      this._bindProvider();
      if (this.provider) {
        void this.refresh();
      }
    } else if (changed.has('currentUser') && this.provider) {
      void this.refresh();
    }
  }

  private _bindProvider(): void {
    this._unsubProvider?.();
    this._unsubProvider = null;
    if (this.provider?.subscribe) {
      this._unsubProvider = this.provider.subscribe(() => {
        void this.refresh();
      });
    }
  }

  async refresh(): Promise<void> {
    if (!this.provider) return;
    this.loading = true;
    this._error = '';
    try {
      const [sent, received] = await Promise.all([
        this.provider.listSent
          ? this.provider.listSent({ user: this.currentUser })
          : Promise.resolve(this.sent),
        this.provider.listReceived
          ? this.provider.listReceived({ user: this.currentUser })
          : Promise.resolve(this.received),
      ]);
      this.sent = sent;
      this.received = received;
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emit('fzl-invite-error', { message: this._error, error: err });
    } finally {
      this.loading = false;
    }
  }

  private _statusLabel(status: FzlInviteStatus): string {
    switch (status) {
      case 'pending':
        return this._locale.t('statusPending');
      case 'accepted':
        return this._locale.t('statusAccepted');
      case 'declined':
        return this._locale.t('statusDeclined');
      case 'revoked':
        return this._locale.t('statusRevoked');
      case 'expired':
      default:
        return this._locale.t('statusExpired');
    }
  }

  private _purposeLabel(purposeId: string): string {
    const found = (Array.isArray(this.purposes) ? this.purposes : []).find((p) => p.id === purposeId);
    return found?.label || purposeId;
  }

  private _filteredItems(items: FzlInvitation[]): FzlInvitation[] {
    return items.filter((item) => {
      const effective = getEffectiveInvitationStatus(item);
      if (this.statusFilter !== 'all' && effective !== this.statusFilter) return false;
      if (this.purposeFilter && item.purpose !== this.purposeFilter) return false;
      return true;
    });
  }

  private async _onAccept(item: FzlInvitation): Promise<void> {
    if (this.provider) {
      try {
        const result = await this.provider.accept({ token: item.token, user: this.currentUser });
        this.emit('fzl-invite-accept', { invitation: result.invitation, redirectTo: result.redirectTo });
        await this.refresh();
      } catch (err: unknown) {
        this._error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this._error, error: err });
      }
      return;
    }
    this.emit('fzl-invite-accept', { invitation: item });
  }

  private async _onDecline(item: FzlInvitation): Promise<void> {
    if (this.provider) {
      try {
        const declined = await this.provider.decline({ token: item.token, user: this.currentUser });
        this.emit('fzl-invite-decline', { invitation: declined });
        await this.refresh();
      } catch (err: unknown) {
        this._error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this._error, error: err });
      }
      return;
    }
    this.emit('fzl-invite-decline', { invitation: item });
  }

  private async _onRevoke(item: FzlInvitation): Promise<void> {
    if (this.provider) {
      try {
        const revoked = await this.provider.revoke({ id: item.id, user: this.currentUser });
        this.emit('fzl-invite-revoke', { invitation: revoked });
        await this.refresh();
      } catch (err: unknown) {
        this._error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this._error, error: err });
      }
      return;
    }
    this.emit('fzl-invite-revoke', { invitation: item });
  }

  private async _onResend(item: FzlInvitation): Promise<void> {
    if (this.provider?.resend) {
      try {
        const updated = await this.provider.resend({ id: item.id, user: this.currentUser });
        this.emit('fzl-invite-resend', { invitation: updated });
        await this.refresh();
      } catch (err: unknown) {
        this._error = err instanceof Error ? err.message : String(err);
        this.emit('fzl-invite-error', { message: this._error, error: err });
      }
      return;
    }
    this.emit('fzl-invite-resend', { invitation: item });
  }

  private async _onCopyLink(item: FzlInvitation): Promise<void> {
    const url = buildInviteUrl(item.token, { baseUrl: this.baseUrl || undefined });
    this.emit('fzl-invite-copy-link', { invitation: item, url });
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        this._copiedId = item.id;
        if (this._copyTimer !== null) clearTimeout(this._copyTimer);
        this._copyTimer = setTimeout(() => {
          this._copiedId = '';
          this._copyTimer = null;
        }, 2000);
      } catch {
        // Ignore clipboard errors in non-browser DOM shims
      }
    }
  }

  override render() {
    const receivedList = Array.isArray(this.received) ? this.received : [];
    const sentList = Array.isArray(this.sent) ? this.sent : [];
    const pendingReceived = receivedList.filter((i) => getEffectiveInvitationStatus(i) === 'pending').length;
    const pendingSent = sentList.filter((i) => getEffectiveInvitationStatus(i) === 'pending').length;

    const currentItems = this._filteredItems(
      this.activeTab === 'received' ? receivedList : sentList
    );

    const uniquePurposes = Array.from(
      new Set([
        ...(Array.isArray(this.purposes) ? this.purposes.map((p) => p.id) : []),
        ...receivedList.map((i) => i.purpose),
        ...sentList.map((i) => i.purpose),
      ])
    ).filter(Boolean);

    return html`
      <div part="container" class="manager" dir=${this._locale.dir}>
        <div class="top-bar">
          <div part="tabs" class="tabs" role="tablist" aria-label=${this._locale.t('title')}>
            <button
              type="button"
              role="tab"
              class="tab-btn"
              aria-selected=${this.activeTab === 'received' ? 'true' : 'false'}
              @click=${() => (this.activeTab = 'received')}
            >
              <span>${this._locale.t('tabReceived')}</span>
              ${pendingReceived > 0
                ? html`<span class="count-pill">${pendingReceived}</span>`
                : nothing}
            </button>
            <button
              type="button"
              role="tab"
              class="tab-btn"
              aria-selected=${this.activeTab === 'sent' ? 'true' : 'false'}
              @click=${() => (this.activeTab = 'sent')}
            >
              <span>${this._locale.t('tabSent')}</span>
              ${pendingSent > 0 ? html`<span class="count-pill">${pendingSent}</span>` : nothing}
            </button>
          </div>

          ${this.showNewButton
            ? html`
                <button
                  type="button"
                  class="btn btn-primary"
                  @click=${() => this.emit('fzl-invite-new', undefined)}
                >
                  + ${this._locale.t('newInviteBtn')}
                </button>
              `
            : nothing}
        </div>

        <div part="filters" class="filters">
          <label class="filter-field">
            <span>${this._locale.t('filterStatus')}</span>
            <select
              .value=${this.statusFilter}
              @change=${(e: Event) =>
                (this.statusFilter = (e.target as HTMLSelectElement)
                  .value as FzlInviteManager['statusFilter'])}
            >
              <option value="all">${this._locale.t('allStatuses')}</option>
              <option value="pending">${this._locale.t('statusPending')}</option>
              <option value="accepted">${this._locale.t('statusAccepted')}</option>
              <option value="declined">${this._locale.t('statusDeclined')}</option>
              <option value="revoked">${this._locale.t('statusRevoked')}</option>
              <option value="expired">${this._locale.t('statusExpired')}</option>
            </select>
          </label>

          ${uniquePurposes.length > 0
            ? html`
                <label class="filter-field">
                  <span>${this._locale.t('filterPurpose')}</span>
                  <select
                    .value=${this.purposeFilter}
                    @change=${(e: Event) =>
                      (this.purposeFilter = (e.target as HTMLSelectElement).value)}
                  >
                    <option value="">${this._locale.t('allPurposes')}</option>
                    ${uniquePurposes.map(
                      (id) => html`<option value=${id}>${this._purposeLabel(id)}</option>`
                    )}
                  </select>
                </label>
              `
            : nothing}
        </div>

        ${this._error ? html`<p role="alert">${this._error}</p>` : nothing}

        ${this.loading
          ? html`<div class="empty" role="status">${this._locale.t('loading')}</div>`
          : currentItems.length === 0
            ? html`
                <div class="empty">
                  ${this.activeTab === 'received'
                    ? this._locale.t('emptyReceived')
                    : this._locale.t('emptySent')}
                </div>
              `
            : html`
                <ul part="list" class="list">
                  ${currentItems.map((item) => {
                    const effectiveStatus = getEffectiveInvitationStatus(item);
                    const isPending = effectiveStatus === 'pending';
                    const targetLabel =
                      item.mode === 'link'
                        ? this._locale.t('openLinkLabel')
                        : item.invitee?.name || item.invitee?.email || item.invitee?.phone || '—';

                    return html`
                      <li part="item" class="item-card">
                        <div class="item-main">
                          <div class="item-title-row">
                            <span class="item-title">
                              ${item.resourceName || this._purposeLabel(item.purpose)}
                            </span>
                            <span class="status-badge ${effectiveStatus}">
                              ${this._statusLabel(effectiveStatus)}
                            </span>
                          </div>
                          <div class="item-meta">
                            ${this._purposeLabel(item.purpose)}
                            ${item.role ? ` · ${item.role}` : ''}
                            ·
                            ${this.activeTab === 'received'
                              ? `${this._locale.t('fromPrefix')} ${item.inviter?.name || item.inviter?.email || '—'}`
                              : `${this._locale.t('toPrefix')} ${targetLabel}`}
                            ${item.mode === 'link'
                              ? ` · ${this._locale.t('usesLabel')} ${item.usesCount ?? 0}${item.maxUses ? `/${item.maxUses}` : ''}`
                              : ''}
                          </div>
                        </div>

                        <div class="item-actions">
                          ${this.activeTab === 'received'
                            ? html`
                                ${isPending
                                  ? html`
                                      <button
                                        type="button"
                                        class="btn btn-primary"
                                        @click=${() => this._onAccept(item)}
                                      >
                                        ${this._locale.t('acceptBtn')}
                                      </button>
                                      <button
                                        type="button"
                                        class="btn btn-danger"
                                        @click=${() => this._onDecline(item)}
                                      >
                                        ${this._locale.t('declineBtn')}
                                      </button>
                                    `
                                  : nothing}
                                <button
                                  type="button"
                                  class="btn"
                                  @click=${() => this.emit('fzl-invite-open', { invitation: item })}
                                >
                                  ${this._locale.t('openBtn')}
                                </button>
                              `
                            : html`
                                <button
                                  type="button"
                                  class="btn"
                                  @click=${() => this._onCopyLink(item)}
                                >
                                  ${this._copiedId === item.id
                                    ? this._locale.t('copiedBtn')
                                    : this._locale.t('copyBtn')}
                                </button>
                                ${isPending
                                  ? html`
                                      <button
                                        type="button"
                                        class="btn"
                                        @click=${() => this._onResend(item)}
                                      >
                                        ${this._locale.t('resendBtn')}
                                      </button>
                                      <button
                                        type="button"
                                        class="btn btn-danger"
                                        @click=${() => this._onRevoke(item)}
                                      >
                                        ${this._locale.t('revokeBtn')}
                                      </button>
                                    `
                                  : nothing}
                              `}
                        </div>
                      </li>
                    `;
                  })}
                </ul>
              `}
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-invite-manager')) {
  customElements.define('fzl-invite-manager', FzlInviteManager);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-invite-manager': FzlInviteManager;
  }
}
