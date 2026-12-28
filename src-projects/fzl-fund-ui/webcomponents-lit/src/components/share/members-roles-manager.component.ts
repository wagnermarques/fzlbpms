import { LitElement, html, css, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin } from '@fzl/core';
import type { FzlShareController } from '../../controllers/share.controller';
import {
  FZL_DEFAULT_SHARE_ROLES,
  type FzlShareInviteInput,
  type FzlShareMember,
  type FzlShareRoleDefinition,
} from './share.types';

/**
 * Reusable Web Component for administering invited users and their roles.
 * Persistence is fully abstracted via `FzlShareController` or host event handlers.
 *
 * @customElement fzl-members-roles-manager
 * @fires {CustomEvent<FzlShareInviteInput>} fzl-member-invite
 * @fires {CustomEvent<{ memberId: string; roleId: string }>} fzl-member-role-change
 * @fires {CustomEvent<{ memberId: string; member: FzlShareMember }>} fzl-member-revoke
 */
@customElement('fzl-members-roles-manager')
export class FzlMembersRolesManager extends FzlWidgetMixin(LitElement) {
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

      .section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .heading-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }

      h3 {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
        color: var(--_fzl-color-text, #0f172a);
      }

      .count-pill {
        font-size: 0.76rem;
        font-weight: 600;
        padding: 2px 9px;
        border-radius: 999px;
        background: #f1f5f9;
        color: #334155;
      }

      .invite-form {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px;
        border-radius: 12px;
        border: 1px solid var(--_fzl-color-border, #dbe3e2);
        background: var(--_fzl-color-surface-subtle, #f8fafc);
      }

      .form-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 10px;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .field label {
        font-size: 0.78rem;
        font-weight: 600;
        color: #475569;
      }

      .input,
      .select {
        width: 100%;
        font: inherit;
        font-size: 0.88rem;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
      }

      .input:focus,
      .select:focus {
        outline: 2px solid rgba(0, 106, 106, 0.22);
        border-color: var(--md-sys-color-primary, #006a6a);
      }

      .role-hint {
        font-size: 0.8rem;
        color: #475569;
        line-height: 1.4;
      }

      .form-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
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

      .btn-primary:hover:not(:disabled) {
        filter: brightness(0.94);
      }

      .btn-danger {
        color: #b91c1c;
        border-color: #fecaca;
        background: #ffffff;
        padding: 6px 10px;
        font-size: 0.78rem;
      }

      .btn-danger:hover:not(:disabled) {
        background: #fef2f2;
      }

      .error-msg {
        font-size: 0.82rem;
        font-weight: 600;
        color: #b91c1c;
      }

      .member-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .member-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 11px 13px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
      }

      .member-info {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 200px;
        flex: 1;
      }

      .avatar {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: #e0f2f1;
        color: #006a6a;
        font-weight: 700;
        font-size: 0.88rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .member-name {
        font-weight: 650;
        font-size: 0.9rem;
        color: #0f172a;
      }

      .member-sub {
        font-size: 0.78rem;
        color: #64748b;
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .member-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 600;
      }

      .status-pending {
        background: #fef3c7;
        color: #92400e;
      }

      .status-active {
        background: #dcfce7;
        color: #166534;
      }

      .empty {
        padding: 16px;
        text-align: center;
        border: 1px dashed #cbd5e1;
        border-radius: 10px;
        font-size: 0.86rem;
        color: #64748b;
      }
    `,
  ];

  @property({ attribute: false })
  controller: FzlShareController | null = null;

  @property({ attribute: false })
  members: FzlShareMember[] = [];

  @property({ attribute: false })
  roles: FzlShareRoleDefinition[] = FZL_DEFAULT_SHARE_ROLES;

  @property({ type: Boolean, attribute: 'can-manage' })
  canManage = true;

  @property({ type: String })
  override title = 'Membros e Papéis';

  @property({ type: String, attribute: 'invite-label' })
  inviteLabel = 'Convidar';

  @property({ type: Boolean, attribute: 'show-github-field' })
  showGithubField = true;

  @property({ type: Boolean })
  busy = false;

  @state()
  private _draftName = '';

  @state()
  private _draftEmail = '';

  @state()
  private _draftGithub = '';

  @state()
  private _draftRole = '';

  @state()
  private _formError = '';

  private _unsubController: (() => void) | null = null;

  override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('controller')) {
      this._unsubController?.();
      this._unsubController = null;
      if (this.controller) {
        this._unsubController = this.controller.subscribe(() => this.requestUpdate());
      }
    }
    const assignable = this._assignableRoles;
    if (!this._draftRole && assignable.length > 0) {
      this._draftRole = assignable[0].id;
    } else if (this._draftRole && assignable.length > 0 && !assignable.some((r) => r.id === this._draftRole)) {
      this._draftRole = assignable[0].id;
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._unsubController?.();
    this._unsubController = null;
  }

  private get _effectiveRoles(): FzlShareRoleDefinition[] {
    if (this.controller?.roles?.length) return this.controller.roles;
    return this.roles?.length ? this.roles : FZL_DEFAULT_SHARE_ROLES;
  }

  private get _assignableRoles(): FzlShareRoleDefinition[] {
    const roles = this._effectiveRoles;
    const nonOwner = roles.filter((r) => r.id !== 'owner');
    return nonOwner.length > 0 ? nonOwner : roles;
  }

  private get _effectiveMembers(): FzlShareMember[] {
    if (this.controller) return this.controller.members;
    return Array.isArray(this.members) ? this.members : [];
  }

  private get _isBusy(): boolean {
    return this.busy || Boolean(this.controller?.busy);
  }

  private _roleMeta(roleId: string): FzlShareRoleDefinition {
    const roles = this._effectiveRoles;
    return roles.find((r) => r.id === roleId) || roles[roles.length - 1];
  }

  private async _handleInviteSubmit(e: Event) {
    e.preventDefault();
    const email = this._draftEmail.trim();
    const githubLogin = this._draftGithub.trim().replace(/^@+/, '');
    if (!email && !githubLogin) {
      this._formError = 'Informe ao menos o e-mail ou usuário GitHub da pessoa convidada.';
      return;
    }
    this._formError = '';

    const payload: FzlShareInviteInput = {
      name: this._draftName.trim() || email || githubLogin,
      email,
      githubLogin,
      role: this._draftRole || this._assignableRoles[0]?.id || 'viewer',
    };

    if (this.controller) {
      try {
        await this.controller.inviteMember(payload);
      } catch (err) {
        this._formError = err instanceof Error ? err.message : String(err);
        return;
      }
    }

    this.dispatchEvent(
      new CustomEvent<FzlShareInviteInput>('fzl-member-invite', {
        bubbles: true,
        composed: true,
        detail: payload,
      })
    );

    this._draftName = '';
    this._draftEmail = '';
    this._draftGithub = '';
  }

  private async _handleRoleChange(member: FzlShareMember, nextRole: string) {
    if (!nextRole || nextRole === member.role) return;
    if (this.controller) {
      await this.controller.updateMemberRole(member.id, nextRole);
    }
    this.dispatchEvent(
      new CustomEvent('fzl-member-role-change', {
        bubbles: true,
        composed: true,
        detail: { memberId: member.id, roleId: nextRole },
      })
    );
  }

  private async _handleRevoke(member: FzlShareMember) {
    if (this.controller) {
      await this.controller.revokeMember(member.id);
    }
    this.dispatchEvent(
      new CustomEvent('fzl-member-revoke', {
        bubbles: true,
        composed: true,
        detail: { memberId: member.id, member },
      })
    );
  }

  override render() {
    const members = this._effectiveMembers;
    const assignable = this._assignableRoles;
    const selectedRoleMeta = assignable.find((r) => r.id === this._draftRole) || assignable[0];

    return html`
      <div class="section">
        <div class="heading-row">
          <h3>${this.title}</h3>
          <span class="count-pill">${members.length} membro(s)</span>
        </div>

        ${this.canManage
          ? html`
              <form class="invite-form" @submit=${this._handleInviteSubmit}>
                <div class="form-grid">
                  <div class="field">
                    <label for="fzl-inv-name">Nome</label>
                    <input
                      id="fzl-inv-name"
                      type="text"
                      class="input"
                      placeholder="Ex.: Profa. Maria Silva"
                      .value=${this._draftName}
                      @input=${(e: Event) => {
                        this._draftName = (e.target as HTMLInputElement).value;
                      }}
                    />
                  </div>
                  <div class="field">
                    <label for="fzl-inv-email">E-mail</label>
                    <input
                      id="fzl-inv-email"
                      type="email"
                      class="input"
                      placeholder="pessoa@instituicao.edu.br"
                      .value=${this._draftEmail}
                      @input=${(e: Event) => {
                        this._draftEmail = (e.target as HTMLInputElement).value;
                      }}
                    />
                  </div>
                  ${this.showGithubField
                    ? html`
                        <div class="field">
                          <label for="fzl-inv-gh">Usuário GitHub (opcional)</label>
                          <input
                            id="fzl-inv-gh"
                            type="text"
                            class="input"
                            placeholder="@usuario"
                            .value=${this._draftGithub}
                            @input=${(e: Event) => {
                              this._draftGithub = (e.target as HTMLInputElement).value;
                            }}
                          />
                        </div>
                      `
                    : nothing}
                  <div class="field">
                    <label for="fzl-inv-role">Papel</label>
                    <select
                      id="fzl-inv-role"
                      class="select"
                      .value=${this._draftRole}
                      @change=${(e: Event) => {
                        this._draftRole = (e.target as HTMLSelectElement).value;
                      }}
                    >
                      ${assignable.map(
                        (r) => html`<option value=${r.id} ?selected=${r.id === this._draftRole}>${r.label}</option>`
                      )}
                    </select>
                  </div>
                </div>

                <div class="form-footer">
                  <div class="role-hint">
                    ${selectedRoleMeta?.description || ''}
                  </div>
                  <button type="submit" class="btn btn-primary" ?disabled=${this._isBusy}>
                    ${this.inviteLabel}
                  </button>
                </div>

                ${this._formError ? html`<div class="error-msg">${this._formError}</div>` : nothing}
              </form>
            `
          : nothing}

        ${members.length === 0
          ? html`<div class="empty">Nenhum colaborador convidado ainda.</div>`
          : html`
              <div class="member-list">
                ${members.map((m) => {
                  const roleMeta = this._roleMeta(m.role);
                  const initial = (m.name || m.email || m.githubLogin || '?').trim().charAt(0).toUpperCase();
                  return html`
                    <div class="member-row">
                      <div class="member-info">
                        <span class="avatar" aria-hidden="true">${initial}</span>
                        <div>
                          <div class="member-name">${m.name || m.email || m.githubLogin}</div>
                          <div class="member-sub">
                            ${m.email ? html`<span>${m.email}</span>` : nothing}
                            ${m.githubLogin ? html`<span>@${m.githubLogin}</span>` : nothing}
                            <span class="badge ${m.status === 'active' ? 'status-active' : 'status-pending'}">
                              ${m.status === 'active' ? 'Ativo' : 'Convite pendente'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div class="member-controls">
                        ${this.canManage && m.role !== 'owner'
                          ? html`
                              <select
                                class="select"
                                style="width: auto; padding: 5px 8px; font-size: 0.8rem;"
                                aria-label="Alterar papel de ${m.name}"
                                .value=${m.role}
                                ?disabled=${this._isBusy}
                                @change=${(e: Event) =>
                                  void this._handleRoleChange(m, (e.target as HTMLSelectElement).value)}
                              >
                                ${assignable.map(
                                  (r) => html`<option value=${r.id} ?selected=${r.id === m.role}>${r.label}</option>`
                                )}
                              </select>
                              <button
                                type="button"
                                class="btn btn-danger"
                                ?disabled=${this._isBusy}
                                @click=${() => void this._handleRevoke(m)}
                              >
                                Revogar
                              </button>
                            `
                          : html`
                              <span
                                class="badge"
                                style="background: ${roleMeta?.badgeBg || '#f1f5f9'}; color: ${roleMeta?.badgeColor || '#334155'};"
                              >
                                ${roleMeta?.label || m.role}
                              </span>
                            `}
                      </div>
                    </div>
                  `;
                })}
              </div>
            `}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-members-roles-manager': FzlMembersRolesManager;
  }
}
