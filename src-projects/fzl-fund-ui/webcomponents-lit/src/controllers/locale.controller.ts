/**
 * @license
 * FZL Software — Reactive Locale Controller for Lit & Headless Web Components
 */
import {
  lookupLocalizedString,
  resolveElementDirection,
  resolveElementLocale,
  type FzlLocaleDictionary,
} from '@fzl/core';
import { FzlBaseController, type FzlControllerHost } from './base.controller';

export interface FzlLocaleControllerOptions<
  T extends Record<string, string> = Record<string, string>,
> {
  /** Default fallback locale when no `[lang]` or `document.documentElement.lang` is found. */
  fallbackLocale?: string;
  /** Optional localized dictionary consumed by `controller.t(key)`. */
  dictionary?: FzlLocaleDictionary<T>;
}

/**
 * Headless / Lit ReactiveController that keeps a component synchronized with:
 * - ancestor `[lang]` / `[dir]` attributes (crossing Shadow DOM boundaries)
 * - `document.documentElement.lang` and `document.documentElement.dir`
 * - `fzl:locale-change` custom events dispatched anywhere in the tree / window
 */
export class FzlLocaleController<
  T extends Record<string, string> = Record<string, string>,
> extends FzlBaseController {
  private readonly _fallbackLocale: string;
  private readonly _dictionary: FzlLocaleDictionary<T>;
  private _observer: MutationObserver | null = null;
  private _onLocaleEvent: ((event: Event) => void) | null = null;

  /** Effective resolved BCP-47 locale tag (e.g. `'pt-BR'`, `'en-US'`, `'es-ES'`). */
  locale: string;

  /** Effective resolved writing direction (`'ltr'` or `'rtl'`). */
  dir: 'ltr' | 'rtl';

  constructor(
    host?: FzlControllerHost | null,
    options: FzlLocaleControllerOptions<T> = {},
  ) {
    super(host);
    this._fallbackLocale = options.fallbackLocale ?? 'pt-BR';
    this._dictionary = (options.dictionary ?? {}) as FzlLocaleDictionary<T>;
    const el = this._hostElement;
    this.locale = resolveElementLocale(el, this._fallbackLocale);
    this.dir = resolveElementDirection(el, this.locale);
  }

  private get _hostElement(): Element | null {
    if (typeof Element !== 'undefined' && this.host instanceof Element) {
      return this.host;
    }
    return null;
  }

  override hostConnected(): void {
    super.hostConnected();
    this._startObserving();
    this.refresh(false);
  }

  override hostDisconnected(): void {
    super.hostDisconnected();
    this._stopObserving();
  }

  /**
   * Re-evaluates effective `locale` and `dir` from DOM/document state
   * and triggers `requestUpdate()` + headless listeners when values change.
   */
  refresh(notifyIfChanged = true): boolean {
    const el = this._hostElement;
    const nextLocale = resolveElementLocale(el, this._fallbackLocale);
    const nextDir = resolveElementDirection(el, nextLocale);

    if (nextLocale !== this.locale || nextDir !== this.dir) {
      this.locale = nextLocale;
      this.dir = nextDir;
      if (notifyIfChanged) {
        this.notifyChange();
      }
      return true;
    }
    return false;
  }

  /**
   * Translates a key from the controller's dictionary (or an override dictionary)
   * using the current resolved locale and fallback chain.
   */
  t<K extends keyof T & string>(
    key: K,
    dictionaryOverride?: FzlLocaleDictionary<T>,
  ): string {
    return lookupLocalizedString(
      dictionaryOverride ?? this._dictionary,
      this.locale,
      key,
      this._fallbackLocale,
    );
  }

  /**
   * Formats a number using `Intl.NumberFormat` in the resolved locale.
   */
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
    try {
      return new Intl.NumberFormat(this.locale, options).format(value);
    } catch {
      return String(value);
    }
  }

  /**
   * Formats a date using `Intl.DateTimeFormat` in the resolved locale.
   */
  formatDate(
    value: Date | number | string,
    options?: Intl.DateTimeFormatOptions,
  ): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(this.locale, options).format(date);
    } catch {
      return date.toISOString();
    }
  }

  private _startObserving(): void {
    this._stopObserving();

    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => {
        this.refresh(true);
      });
      const attrConfig: MutationObserverInit = {
        attributes: true,
        attributeFilter: ['lang', 'dir'],
      };

      const seen = new Set<Element>();
      let curr: Element | null = this._hostElement;
      while (curr && !seen.has(curr)) {
        seen.add(curr);
        observer.observe(curr, attrConfig);
        if (curr.parentElement) {
          curr = curr.parentElement;
        } else {
          const root = typeof curr.getRootNode === 'function' ? curr.getRootNode() : null;
          curr = root && 'host' in root && root.host instanceof Element ? root.host : null;
        }
      }

      if (typeof document !== 'undefined' && document.documentElement && !seen.has(document.documentElement)) {
        observer.observe(document.documentElement, attrConfig);
      }
      this._observer = observer;
    }

    this._onLocaleEvent = () => {
      this.refresh(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('fzl:locale-change', this._onLocaleEvent);
    }
    this._hostElement?.addEventListener('fzl:locale-change', this._onLocaleEvent);
  }

  private _stopObserving(): void {
    this._observer?.disconnect();
    this._observer = null;
    if (this._onLocaleEvent) {
      if (typeof window !== 'undefined') {
        window.removeEventListener('fzl:locale-change', this._onLocaleEvent);
      }
      this._hostElement?.removeEventListener('fzl:locale-change', this._onLocaleEvent);
      this._onLocaleEvent = null;
    }
  }
}
