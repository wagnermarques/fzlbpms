import { LitElement, html, css, nothing, unsafeCSS } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin } from '@fzl/core';
import type { FzlShareTargetType } from './share.types';

/**
 * Reusable context banner displayed when viewing a shared document or collaborative project.
 *
 * @customElement fzl-shared-context-banner
 * @fires {CustomEvent<void>} fzl-shared-import
 * @fires {CustomEvent<void>} fzl-shared-exit
 */
@customElement('fzl-shared-context-banner')
export class FzlSharedContextBanner extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        font-family: var(--_fzl-font-family, system-ui, -apple-system, sans-serif);
      }

      .banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 12px 16px;
        border-radius: 12px;
        border: 1px solid #99d5d0;
        background: #f0fdfa;
        color: #0f172a;
      }

      .banner.collaborative {
        border-color: #c4b5fd;
        background: #f5f3ff;
      }

      .info {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 0.88rem;
      }

      .title {
        font-weight: 700;
        color: #0f172a;
      }

      .owner {
        color: #475569;
      }

      .pill {
        display: inline-flex;
        align-items: center;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 0.75rem;
        font-weight: 700;
      }

      .mode-pill {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #334155;
      }

      .actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .btn {
        font: inherit;
        font-size: 0.82rem;
        font-weight: 600;
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        cursor: pointer;
      }

      .btn:hover {
        background: #f1f5f9;
      }

      .btn-primary {
        background: var(--md-sys-color-primary, #006a6a);
        border-color: var(--md-sys-color-primary, #006a6a);
        color: #ffffff;
      }
    `,
  ];

  @property({ type: String, attribute: 'owner-name' })
  ownerName = '';

  @property({ type: String, attribute: 'target-title' })
  targetTitle = '';

  @property({ type: String, attribute: 'target-type' })
  targetType: FzlShareTargetType = 'document';

  @property({ type: String, attribute: 'role-label' })
  roleLabel = 'Somente leitura';

  @property({ type: String, attribute: 'role-badge-bg' })
  roleBadgeBg = '#e2e8f0';

  @property({ type: String, attribute: 'role-badge-color' })
  roleBadgeColor = '#334155';

  @property({ type: Boolean })
  collaborative = false;

  @property({ type: Boolean, attribute: 'show-import-action' })
  showImportAction = false;

  @property({ type: Boolean, attribute: 'show-exit-action' })
  showExitAction = true;

  @property({ type: String, attribute: 'import-label' })
  importLabel = 'Importar cópia para meu espaço';

  @property({ type: String, attribute: 'exit-label' })
  exitLabel = 'Voltar ao meu espaço';

  override render() {
    const scopeLabel = this.targetType === 'document' ? 'Documento compartilhado' : 'Projeto compartilhado';

    return html`
      <div class="banner ${this.collaborative ? 'collaborative' : ''}" role="region" aria-label=${scopeLabel}>
        <div class="info">
          <span class="title">${this.targetTitle ? `${scopeLabel}: ${this.targetTitle}` : scopeLabel}</span>
          ${this.ownerName ? html`<span class="owner">por <strong>${this.ownerName}</strong></span>` : nothing}
          <span
            class="pill"
            style="background: ${this.roleBadgeBg}; color: ${this.roleBadgeColor};"
          >
            Papel: ${this.roleLabel}
          </span>
          <span class="pill mode-pill">
            ${this.collaborative
              ? 'Sincronização colaborativa ativa'
              : 'Visualização isolada · Somente leitura'}
          </span>
        </div>

        <div class="actions">
          ${this.showImportAction
            ? html`
                <button
                  type="button"
                  class="btn btn-primary"
                  @click=${() =>
                    this.dispatchEvent(new CustomEvent('fzl-shared-import', { bubbles: true, composed: true }))}
                >
                  ${this.importLabel}
                </button>
              `
            : nothing}
          ${this.showExitAction
            ? html`
                <button
                  type="button"
                  class="btn"
                  @click=${() =>
                    this.dispatchEvent(new CustomEvent('fzl-shared-exit', { bubbles: true, composed: true }))}
                >
                  ${this.exitLabel}
                </button>
              `
            : nothing}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-shared-context-banner': FzlSharedContextBanner;
  }
}
