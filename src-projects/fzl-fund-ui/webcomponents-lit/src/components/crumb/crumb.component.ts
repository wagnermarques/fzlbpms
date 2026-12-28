import { LitElement, html, css, unsafeCSS, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, FzlKeyNavController, type FzlLocaleDictionary } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';

const CRUMB_LOCALE: FzlLocaleDictionary<{ backLabel: string; ariaLabel: string }> = {
  'pt-BR': { backLabel: 'Voltar', ariaLabel: 'Navegação estrutural' },
  'en-US': { backLabel: 'Back', ariaLabel: 'Breadcrumb navigation' },
  'es-ES': { backLabel: 'Volver', ariaLabel: 'Navegación estructural' },
};

export interface FzlCrumbItem {
  /** Display label for the breadcrumb item */
  label: string;
  /** Optional navigation href (e.g., '#/config/backend') */
  href?: string;
  /** Optional identifier */
  id?: string;
}

export function parseFzlCrumbItems(
  items: FzlCrumbItem[] | string | null | undefined,
  pathStr?: string
): FzlCrumbItem[] {
  if (Array.isArray(items) && items.length > 0) {
    return items.map((it) => (typeof it === 'string' ? { label: it } : it));
  }
  const raw = typeof items === 'string' && items.trim() ? items.trim() : (pathStr ?? '').trim();
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((it) =>
          typeof it === 'string'
            ? { label: it }
            : { label: String(it.label ?? ''), href: it.href, id: it.id }
        );
      }
    } catch {
      // Fallback to delimiter splitting
    }
  }
  return raw
    .split(/\s*(?:\/|›|>)\s*/)
    .filter(Boolean)
    .map((segment, idx, arr) => ({
      label: segment,
      href:
        idx === 0 &&
        arr.length > 1 &&
        (segment.toLowerCase() === 'início' ||
          segment.toLowerCase() === 'inicio' ||
          segment.toLowerCase() === 'home')
          ? '#/'
          : undefined,
    }));
}

/**
 * Reactive Lit-based Breadcrumb ("Crumb") Custom Element showing current navigation path
 * and providing back navigation to the previous view.
 *
 * @customElement fzl-lit-crumb
 * @tag fzl-lit-crumb
 *
 * @fires {CustomEvent<{ backHref: string; originalEvent: MouseEvent }>} fzl-back - Dispatched when the back button is activated
 * @fires {CustomEvent<{ item: FzlCrumbItem; index: number; href?: string; originalEvent: MouseEvent }>} fzl-navigate - Dispatched when a breadcrumb link item is clicked
 * @fires {CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>} fzl-focus - Dispatched when the widget gains focus
 * @fires {CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>} fzl-blur - Dispatched when the widget loses focus
 *
 * @csspart nav - The outer `<nav>` landmark element
 * @csspart back-button - The back navigation `<button>` element
 * @csspart list - The `<ol>` breadcrumb trail list
 * @csspart item - Each `<li>` breadcrumb item
 * @csspart link - Interactive `<a>` link for ancestor items
 * @csspart separator - Visual separator `<span>` between items
 * @csspart current - The `<span aria-current="page">` active view label
 */
export class FzlLitCrumb extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        font-family: var(--_fzl-font-family);
      }

      nav {
        display: flex;
        align-items: center;
        gap: var(--_fzl-space-3);
        padding: var(--_fzl-space-2) var(--_fzl-space-4);
        background-color: var(--_fzl-color-surface-muted);
        border-bottom: 1px solid var(--_fzl-color-border);
        color: var(--_fzl-color-text-muted);
        font-size: var(--_fzl-font-size-sm);
        line-height: var(--_fzl-line-height);
        min-height: 2.5rem;
        box-sizing: border-box;
      }

      .back-btn {
        display: inline-flex;
        align-items: center;
        gap: var(--_fzl-space-1);
        padding: var(--_fzl-space-1) var(--_fzl-space-2);
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs);
        font-weight: var(--_fzl-font-weight-medium);
        color: var(--_fzl-color-primary);
        background-color: transparent;
        border: 1px solid var(--_fzl-color-border);
        border-radius: var(--_fzl-radius-md);
        cursor: pointer;
        transition:
          background-color var(--_fzl-transition-fast),
          border-color var(--_fzl-transition-fast),
          color var(--_fzl-transition-fast);
        flex-shrink: 0;
        user-select: none;
      }

      .back-btn:hover:not(:disabled) {
        background-color: var(--_fzl-color-surface);
        border-color: var(--_fzl-color-primary);
        color: var(--_fzl-color-primary-hover);
      }

      .back-btn:focus-visible {
        outline: none;
        box-shadow: var(--_fzl-focus-ring);
      }

      .back-btn:disabled {
        color: var(--_fzl-color-disabled-text);
        border-color: var(--_fzl-color-border);
        background-color: transparent;
        cursor: not-allowed;
        opacity: 0.6;
      }

      .back-icon {
        width: 0.875rem;
        height: 0.875rem;
        fill: currentColor;
        flex-shrink: 0;
      }

      nav[dir='rtl'] .back-icon {
        transform: scaleX(-1);
      }

      ol {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_fzl-space-1);
        list-style: none;
        margin: 0;
        padding: 0;
        min-width: 0;
      }

      li {
        display: inline-flex;
        align-items: center;
        gap: var(--_fzl-space-1);
        min-width: 0;
      }

      a.crumb-link {
        color: var(--_fzl-color-primary);
        text-decoration: none;
        font-weight: var(--_fzl-font-weight-medium);
        border-radius: var(--_fzl-radius-sm);
        padding: 0.125rem 0.25rem;
        transition: color var(--_fzl-transition-fast), background-color var(--_fzl-transition-fast);
      }

      a.crumb-link:hover {
        color: var(--_fzl-color-primary-hover);
        text-decoration: underline;
      }

      a.crumb-link:focus-visible {
        outline: none;
        box-shadow: var(--_fzl-focus-ring);
      }

      .crumb-text {
        color: var(--_fzl-color-text-muted);
        padding: 0.125rem 0.25rem;
      }

      .crumb-current {
        color: var(--_fzl-color-text);
        font-weight: var(--_fzl-font-weight-semibold);
        padding: 0.125rem 0.25rem;
      }

      .separator {
        color: var(--_fzl-color-text-muted);
        user-select: none;
        padding: 0 0.125rem;
      }
    `,
  ];

  /**
   * Breadcrumb items array or JSON/delimited string
   * @attr {string} items
   */
  @property({
    converter: {
      fromAttribute: (value: string | null) => parseFzlCrumbItems(value),
    },
  })
  items: FzlCrumbItem[] = [];

  /**
   * Path string shorthand (e.g. "Início / Config / Backend")
   * @attr {string} path
   */
  @property({ type: String, reflect: true })
  path: string = '';

  /**
   * Visual separator between breadcrumb items
   * @attr {string} separator
   */
  @property({ type: String, reflect: true })
  separator: string = '›';

  /**
   * Whether to display the back button
   * @attr {boolean} show-back
   */
  @property({ type: Boolean, attribute: 'show-back', reflect: true })
  showBack: boolean = true;

  /**
   * Whether the back button is disabled
   * @attr {boolean} back-disabled
   */
  @property({ type: Boolean, attribute: 'back-disabled', reflect: true })
  backDisabled: boolean = false;

  /**
   * Label for the back navigation button (defaults to localized label via FzlLocaleController)
   * @attr {string} back-label
   */
  @property({ type: String, attribute: 'back-label' })
  backLabel: string = '';

  /**
   * Optional explicit target URL/hash for the back button
   * @attr {string} back-href
   */
  @property({ type: String, attribute: 'back-href', reflect: true })
  backHref: string = '';

  /**
   * Accessible label for the `<nav>` landmark (defaults to localized label via FzlLocaleController)
   * @attr {string} aria-label
   */
  @property({ type: String, attribute: 'aria-label' })
  override ariaLabel: string = '';

  private _locale = new FzlLocaleController(this, {
    dictionary: CRUMB_LOCALE,
  });

  private _keyNav = new FzlKeyNavController(this, {
    orientation: 'horizontal',
    rovingTabIndex: true,
    getItems: () =>
      Array.from(
        this.renderRoot.querySelectorAll<HTMLElement>(
          '.back-btn:not([disabled]):not([hidden]), a.crumb-link'
        )
      ),
  });

  override updated(_changedProperties: PropertyValues): void {
    super.updated(_changedProperties);
    this._keyNav.syncTabIndices();
  }

  private _handleKeyDown(event: KeyboardEvent): void {
    this._keyNav.handleKeyDown(event);
  }

  private _resolvedItems(): FzlCrumbItem[] {
    return parseFzlCrumbItems(this.items, this.path);
  }

  private _handleBack(event: MouseEvent) {
    if (this.backDisabled) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const customEvent = new CustomEvent('fzl-back', {
      detail: { backHref: this.backHref, originalEvent: event },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    const dispatched = this.dispatchEvent(customEvent);
    if (dispatched) {
      if (this.backHref) {
        if (this.backHref.startsWith('#')) {
          window.location.hash = this.backHref;
        } else {
          window.location.href = this.backHref;
        }
      } else if (typeof window !== 'undefined' && window.history.length > 1) {
        window.history.back();
      }
    }
  }

  private _handleItemClick(event: MouseEvent, item: FzlCrumbItem, index: number) {
    const customEvent = new CustomEvent('fzl-navigate', {
      detail: { item, index, href: item.href, originalEvent: event },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    const dispatched = this.dispatchEvent(customEvent);
    if (!dispatched) {
      event.preventDefault();
    }
  }

  override render() {
    const list = this._resolvedItems();
    const lastIdx = list.length - 1;
    const effectiveAriaLabel = this.ariaLabel || this._locale.t('ariaLabel');
    const effectiveBackLabel = this.backLabel || this._locale.t('backLabel');

    return html`
      <nav
        part="nav"
        dir=${this._locale.dir}
        aria-label=${effectiveAriaLabel}
        @keydown=${this._handleKeyDown}
      >
        ${this.showBack
          ? html`
              <button
                part="back-button"
                type="button"
                class="back-btn"
                ?disabled=${this.backDisabled}
                aria-label=${effectiveBackLabel}
                @click=${this._handleBack}
              >
                <svg class="back-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
                </svg>
                <span>${effectiveBackLabel}</span>
              </button>
            `
          : ''}
        <ol part="list">
          ${list.map((item, idx) => {
            const isLast = idx === lastIdx;
            return html`
              <li part="item">
                ${isLast
                  ? html`<span part="current" class="crumb-current" aria-current="page"
                      >${item.label}</span
                    >`
                  : item.href
                    ? html`<a
                        part="link"
                        class="crumb-link"
                        href=${item.href}
                        @click=${(e: MouseEvent) => this._handleItemClick(e, item, idx)}
                        >${item.label}</a
                      >`
                    : html`<span class="crumb-text">${item.label}</span>`}
                ${!isLast
                  ? html`<span part="separator" class="separator" aria-hidden="true"
                      >${this.separator}</span
                    >`
                  : ''}
              </li>
            `;
          })}
        </ol>
      </nav>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-lit-crumb')) {
  customElements.define('fzl-lit-crumb', FzlLitCrumb);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-lit-crumb': FzlLitCrumb;
  }
}
