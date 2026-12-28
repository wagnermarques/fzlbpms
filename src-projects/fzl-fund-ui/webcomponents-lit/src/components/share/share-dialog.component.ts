import { LitElement, html, css, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin } from '@fzl/core';
import type { FzlShareController } from '../../controllers/share.controller';
import {
  FZL_DEFAULT_SHARE_ROLES,
  type FzlShareCreateLinkInput,
  type FzlShareLink,
  type FzlShareMember,
  type FzlShareRoleDefinition,
  type FzlShareTargetType,
  type FzlShareVisibility,
} from './share.types';
import './members-roles-manager.component';

const VISIBILITY_OPTIONS: Array<{ id: FzlShareVisibility; label: string; hint: string }> = [
  {
    id: 'private',
    label: 'Privado (apenas convidados)',
    hint: 'Somente pessoas adicionadas na lista de membros têm acesso.',
  },
  {
    id: 'link_readonly',
    label: 'Link somente leitura (sem login)',
    hint: 'Qualquer pessoa com o link visualiza no app em modo isolado, sem login.',
  },
  {
    id: 'public',
    label: 'Totalmente público (sem login)',
    hint: 'Visível no app para qualquer visitante sem login, em modo somente leitura.',
  },
];

/**
 * Reusable Share Dialog / Inline Panel Web Component (`<fzl-share-dialog>`).
 * Supports sharing a single resource (e.g., document + grifos) or an entire project,
 * managing visibility, share links, and invited members/roles via `FzlShareController` or events.
 *
 * @customElement fzl-share-dialog
 * @fires {CustomEvent<void>} fzl-share-close
 * @fires {CustomEvent<{ visibility: FzlShareVisibility }>} fzl-share-visibility-change
 * @fires {CustomEvent<FzlShareCreateLinkInput>} fzl-share-link-create
 * @fires {CustomEvent<{ linkId: string; link: FzlShareLink }>} fzl-share-link-revoke
 * @fires {CustomEvent<{ link: FzlShareLink }>} fzl-share-link-copy
 */
@customElement('fzl-share-dialog')
export class FzlShareDialog extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        font-family: var(--_fzl-font-family, system-ui, -apple-system, sans-serif);
        color: var(--_fzl-color-text, #0f172a);
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.52);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        z-index: 1200;
      }

      .dialog {
        width: min(760px, 100%);
        max-height: calc(100vh - 32px);
        overflow-y: auto;
        background: var(--_fzl-color-surface, #ffffff);
        border: 1px solid var(--_fzl-color-border, #dbe3e2);
        border-radius: 16px;
        box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
        display: flex;
        flex-direction: column;
      }

      .dialog.inline {
        width: 100%;
        max-height: none;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
      }

      .header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 20px;
        border-bottom: 1px solid #e2e8f0;
        background: #f8fafc;
      }

      .target-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
        background: #ccfbf1;
        color: #0f766e;
        margin-bottom: 4px;
      }

      h2 {
        margin: 0;
        font-size: 1.18rem;
        color: #0f172a;
      }

      .close-btn {
        background: transparent;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        width: 34px;
        height: 34px;
        font-size: 1rem;
        cursor: pointer;
        color: #475569;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .close-btn:hover {
        background: #e2e8f0;
        color: #0f172a;
      }

      .content {
        padding: 18px 20px;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .block {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .block-title {
        font-size: 0.92rem;
        font-weight: 700;
        color: #0f172a;
      }

      .visibility-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 8px;
      }

      .vis-card {
        text-align: left;
        font: inherit;
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 4px;
        transition: border-color 0.15s ease, background 0.15s ease;
      }

      .vis-card:hover:not(:disabled) {
        border-color: #006a6a;
        background: #f8fafc;
      }

      .vis-card.active {
        border-color: var(--md-sys-color-primary, #006a6a);
        background: #f0fdfa;
        box-shadow: 0 0 0 1px rgba(0, 106, 106, 0.2);
      }

      .vis-card:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .vis-label {
        font-size: 0.86rem;
        font-weight: 650;
        color: #0f172a;
      }

      .vis-hint {
        font-size: 0.77rem;
        line-height: 1.4;
        color: #475569;
      }

      .privacy-box {
        padding: 11px 13px;
        border-radius: 10px;
        background: #fffbeb;
        border: 1px solid #fde68a;
        color: #92400e;
        font-size: 0.82rem;
        line-height: 1.45;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .privacy-check {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        cursor: pointer;
      }

      .link-actions {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .btn {
        font: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        padding: 8px 14px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }

      .btn-primary {
        background: var(--md-sys-color-primary, #006a6a);
        border-color: var(--md-sys-color-primary, #006a6a);
        color: #ffffff;
      }

      .btn-danger {
        color: #b91c1c;
        border-color: #fecaca;
        padding: 6px 10px;
        font-size: 0.78rem;
      }

      .links-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .link-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        background: #f8fafc;
      }

      .link-meta {
        flex: 1;
        min-width: 220px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }

      .link-url {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 0.78rem;
        color: #0369a1;
        word-break: break-all;
      }

      .link-tags {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 0.74rem;
        color: #475569;
      }

      .divider {
        height: 1px;
        background: #e2e8f0;
      }

      .error-msg {
        padding: 8px 12px;
        border-radius: 8px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        font-size: 0.83rem;
        font-weight: 600;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true })
  open = false;

  @property({ type: Boolean })
  inline = false;

  @property({ attribute: false })
  controller: FzlShareController | null = null;

  @property({ type: String, attribute: 'target-type' })
  targetType: FzlShareTargetType = 'project';

  @property({ type: String, attribute: 'target-id' })
  targetId = '';

  @property({ type: String, attribute: 'target-title' })
  targetTitle = '';

  @property({ type: String })
  visibility: FzlShareVisibility = 'private';

  @property({ attribute: false })
  roles: FzlShareRoleDefinition[] = FZL_DEFAULT_SHARE_ROLES;

  @property({ attribute: false })
  members: FzlShareMember[] = [];

  @property({ attribute: false })
  links: FzlShareLink[] = [];

  @property({ type: String, attribute: 'privacy-notice' })
  privacyNotice = '';

  @property({ type: Boolean, attribute: 'require-privacy-confirm' })
  requirePrivacyConfirm = false;

  @property({ type: Boolean, attribute: 'allow-public' })
  allowPublic = true;

  @property({ type: Boolean, attribute: 'show-members' })
  showMembers = true;

  @property({ type: Boolean, attribute: 'can-manage' })
  canManage = true;

  @property({ type: Boolean })
  busy = false;

  @state()
  private _privacyConfirmed = false;

  @state()
  private _copiedLinkId = '';

  @state()
  private _localError = '';

  private _unsubController: (() => void) | null = null;
  private _onKeyDown = (e: KeyboardEvent) => {
    if (!this.inline && this.open && e.key === 'Escape') {
      this._handleClose();
    }
  };

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKeyDown);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKeyDown);
    this._unsubController?.();
    this._unsubController = null;
  }

  override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('controller')) {
      this._unsubController?.();
      this._unsubController = null;
      if (this.controller) {
        this._unsubController = this.controller.subscribe(() => this.requestUpdate());
      }
    }
    if (changed.has('open') && this.open) {
      this._privacyConfirmed = false;
      this._localError = '';
    }
  }

  private get _effectiveVisibility(): FzlShareVisibility {
    if (this.controller && this.targetType === 'project') {
      return this.controller.visibility;
    }
    return this.visibility || 'private';
  }

  private get _effectiveLinks(): FzlShareLink[] {
    const all = this.controller ? this.controller.links : Array.isArray(this.links) ? this.links : [];
    if (!this.targetId) return all;
    return all.filter((l) => l.targetType === this.targetType && (!l.targetId || l.targetId === this.targetId));
  }

  private get _isBusy(): boolean {
    return this.busy || Boolean(this.controller?.busy);
  }

  private _handleClose() {
    this.open = false;
    this.dispatchEvent(new CustomEvent('fzl-share-close', { bubbles: true, composed: true }));
  }

  private async _selectVisibility(vis: FzlShareVisibility) {
    this.visibility = vis;
    this._localError = '';
    if (this.controller && this.targetType === 'project') {
      try {
        await this.controller.setVisibility(vis);
      } catch (err) {
        this._localError = err instanceof Error ? err.message : String(err);
      }
    }
    this.dispatchEvent(
      new CustomEvent('fzl-share-visibility-change', {
        bubbles: true,
        composed: true,
        detail: { visibility: vis },
      })
    );
  }

  private async _handleCreateLink() {
    const vis = this._effectiveVisibility;
    if (vis !== 'private' && this.requirePrivacyConfirm && !this._privacyConfirmed) {
      this._localError = 'Confirme o aviso de privacidade/anonimização antes de gerar um link público.';
      return;
    }
    this._localError = '';
    const input: FzlShareCreateLinkInput = {
      targetType: this.targetType,
      targetId: this.targetId,
      targetTitle: this.targetTitle,
      visibility: vis === 'private' ? 'link_readonly' : vis,
      role: 'viewer',
    };
    if (this.controller) {
      try {
        await this.controller.createShareLink(input);
      } catch (err) {
        this._localError = err instanceof Error ? err.message : String(err);
        return;
      }
    }
    this.dispatchEvent(
      new CustomEvent<FzlShareCreateLinkInput>('fzl-share-link-create', {
        bubbles: true,
        composed: true,
        detail: input,
      })
    );
  }

  private async _handleRevokeLink(link: FzlShareLink) {
    if (this.controller) {
      try {
        await this.controller.revokeShareLink(link.id);
      } catch (err) {
        this._localError = err instanceof Error ? err.message : String(err);
        return;
      }
    }
    this.dispatchEvent(
      new CustomEvent('fzl-share-link-revoke', {
        bubbles: true,
        composed: true,
        detail: { linkId: link.id, link },
      })
    );
  }

  private async _handleCopyLink(link: FzlShareLink) {
    try {
      await navigator.clipboard?.writeText?.(link.url);
      this._copiedLinkId = link.id;
      setTimeout(() => {
        if (this._copiedLinkId === link.id) this._copiedLinkId = '';
      }, 2200);
    } catch {
      // Ignore clipboard failures
    }
    this.dispatchEvent(
      new CustomEvent('fzl-share-link-copy', {
        bubbles: true,
        composed: true,
        detail: { link },
      })
    );
  }

  private _renderCard() {
    const vis = this._effectiveVisibility;
    const links = this._effectiveLinks;
    const errorMsg = this._localError || this.controller?.error || '';
    const targetBadge = this.targetType === 'document' ? 'Documento + Grifos' : 'Projeto de Pesquisa';
    const visOptions = this.allowPublic
      ? VISIBILITY_OPTIONS
      : VISIBILITY_OPTIONS.filter((v) => v.id !== 'public');

    return html`
      <div class="dialog ${this.inline ? 'inline' : ''}" role="dialog" aria-modal=${this.inline ? 'false' : 'true'}>
        <div class="header">
          <div>
            <span class="target-badge">${targetBadge}</span>
            <h2>Compartilhar ${this.targetTitle ? `"${this.targetTitle}"` : ''}</h2>
          </div>
          ${!this.inline
            ? html`
                <button type="button" class="close-btn" aria-label="Fechar" @click=${this._handleClose}>✕</button>
              `
            : nothing}
        </div>

        <div class="content">
          ${errorMsg ? html`<div class="error-msg">${errorMsg}</div>` : nothing}

          <div class="block">
            <div class="block-title">Visibilidade e acesso por link</div>
            <div class="visibility-grid">
              ${visOptions.map(
                (opt) => html`
                  <button
                    type="button"
                    class="vis-card ${vis === opt.id ? 'active' : ''}"
                    ?disabled=${!this.canManage || this._isBusy}
                    @click=${() => void this._selectVisibility(opt.id)}
                  >
                    <span class="vis-label">${opt.label}</span>
                    <span class="vis-hint">${opt.hint}</span>
                  </button>
                `
              )}
            </div>

            ${vis !== 'private' && this.privacyNotice
              ? html`
                  <div class="privacy-box">
                    <div>${this.privacyNotice}</div>
                    ${this.requirePrivacyConfirm
                      ? html`
                          <label class="privacy-check">
                            <input
                              type="checkbox"
                              .checked=${this._privacyConfirmed}
                              @change=${(e: Event) => {
                                this._privacyConfirmed = (e.target as HTMLInputElement).checked;
                              }}
                            />
                            Confirmo que o conteúdo está revisado e pronto para visualização pública.
                          </label>
                        `
                      : nothing}
                  </div>
                `
              : nothing}

            ${this.canManage
              ? html`
                  <div class="link-actions">
                    <button
                      type="button"
                      class="btn btn-primary"
                      ?disabled=${this._isBusy || (vis !== 'private' && this.requirePrivacyConfirm && !this._privacyConfirmed)}
                      @click=${() => void this._handleCreateLink()}
                    >
                      ${this._isBusy ? 'Gerando link…' : 'Gerar link para visualizar no app'}
                    </button>
                  </div>
                `
              : nothing}

            ${links.length > 0
              ? html`
                  <div class="links-list">
                    ${links.map(
                      (link) => html`
                        <div class="link-row">
                          <div class="link-meta">
                            <span class="link-url">${link.url}</span>
                            <div class="link-tags">
                              <span>${link.requiresLogin ? 'Requer login' : 'Sem login (somente leitura)'}</span>
                              ${link.provider ? html`<span>· Origem: ${link.provider}</span>` : nothing}
                            </div>
                          </div>
                          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                            <button type="button" class="btn" @click=${() => void this._handleCopyLink(link)}>
                              ${this._copiedLinkId === link.id ? 'Copiado!' : 'Copiar link'}
                            </button>
                            ${this.canManage
                              ? html`
                                  <button
                                    type="button"
                                    class="btn btn-danger"
                                    ?disabled=${this._isBusy}
                                    @click=${() => void this._handleRevokeLink(link)}
                                  >
                                    Revogar
                                  </button>
                                `
                              : nothing}
                          </div>
                        </div>
                      `
                    )}
                  </div>
                `
              : nothing}
          </div>

          ${this.showMembers
            ? html`
                <div class="divider"></div>
                <fzl-members-roles-manager
                  .controller=${this.controller}
                  .members=${this.members}
                  .roles=${this.roles}
                  .canManage=${this.canManage}
                  .busy=${this._isBusy}
                ></fzl-members-roles-manager>
              `
            : nothing}
        </div>
      </div>
    `;
  }

  override render() {
    if (this.inline) {
      return this._renderCard();
    }
    if (!this.open) return nothing;
    return html`
      <div
        class="backdrop"
        @click=${(e: MouseEvent) => {
          if (e.target === e.currentTarget) this._handleClose();
        }}
      >
        ${this._renderCard()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-share-dialog': FzlShareDialog;
  }
}
