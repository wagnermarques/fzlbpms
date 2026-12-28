import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import {
  FzlWidgetMixin,
  FzlTypematicController,
  resolveElementDirection,
  type FzlLocaleDictionary,
} from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';

export type FzlSliderOrientation = 'horizontal' | 'vertical';
export type FzlSliderEventSource = 'pointer' | 'keyboard' | 'button' | 'api';

export interface FzlSliderEventDetail {
  name: string;
  value: number;
  previousValue: number;
  percent: number;
  formattedValue: string;
  source: FzlSliderEventSource;
}

const SLIDER_LOCALE: FzlLocaleDictionary<{
  decrease: string;
  increase: string;
  defaultAriaLabel: string;
  requiredError: string;
  minError: string;
  maxError: string;
}> = {
  'pt-BR': {
    decrease: 'Diminuir valor',
    increase: 'Aumentar valor',
    defaultAriaLabel: 'Controle deslizante',
    requiredError: 'Valor obrigatório.',
    minError: 'Valor mínimo permitido é {min}.',
    maxError: 'Valor máximo permitido é {max}.',
  },
  'en-US': {
    decrease: 'Decrease value',
    increase: 'Increase value',
    defaultAriaLabel: 'Slider',
    requiredError: 'A value is required.',
    minError: 'Minimum allowed value is {min}.',
    maxError: 'Maximum allowed value is {max}.',
  },
  'es-ES': {
    decrease: 'Disminuir valor',
    increase: 'Aumentar valor',
    defaultAriaLabel: 'Control deslizante',
    requiredError: 'Valor obligatorio.',
    minError: 'El valor mínimo permitido es {min}.',
    maxError: 'El valor máximo permitido es {max}.',
  },
};

const optionalNumberConverter = {
  fromAttribute(value: string | null): number | undefined {
    if (value === null || value.trim() === '') return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
  },
};

function decimalPrecision(num: number): number {
  if (!Number.isFinite(num)) return 0;
  const str = String(num).toLowerCase();
  if (str.includes('e-')) {
    const [, expPart] = str.split('e-');
    const exp = Number(expPart);
    return Number.isFinite(exp) ? Math.min(6, exp) : 0;
  }
  const dotIdx = str.indexOf('.');
  return dotIdx === -1 ? 0 : Math.min(6, str.length - dotIdx - 1);
}

/**
 * Clamps `raw` within `[min, max]` and snaps it to the nearest increment determined by
 * `discreteValues` (when >= 2) or `step` (when > 0).
 */
export function clampAndSnapSliderValue(
  raw: number,
  min: number,
  max: number,
  step: number,
  discreteValues?: number
): number {
  const safeMin = Number.isFinite(min) ? min : 0;
  const rawMax = Number.isFinite(max) ? max : 100;
  const safeMax = rawMax < safeMin ? safeMin : rawMax;

  if (safeMax === safeMin) {
    return safeMin;
  }

  let effectiveStep = 0;
  if (discreteValues !== undefined && Number.isFinite(discreteValues) && Math.floor(discreteValues) >= 2) {
    effectiveStep = (safeMax - safeMin) / (Math.floor(discreteValues) - 1);
  } else if (Number.isFinite(step) && step > 0) {
    effectiveStep = step;
  }

  const safeRaw = Number.isFinite(raw) ? raw : safeMin;
  const clamped = Math.min(safeMax, Math.max(safeMin, safeRaw));

  if (effectiveStep <= 0) {
    return Number(clamped.toFixed(6));
  }

  const snapped = safeMin + Math.round((clamped - safeMin) / effectiveStep) * effectiveStep;
  const precision = Math.min(6, Math.max(decimalPrecision(safeMin), decimalPrecision(effectiveStep)));
  const rounded = Number(snapped.toFixed(precision));
  return Math.min(safeMax, Math.max(safeMin, rounded));
}

/**
 * Computes the linear percentage position `[0, 100]` of `value` within `[min, max]`.
 */
export function sliderValueToPercent(value: number, min: number, max: number): number {
  const safeMin = Number.isFinite(min) ? min : 0;
  const rawMax = Number.isFinite(max) ? max : 100;
  const safeMax = rawMax < safeMin ? safeMin : rawMax;

  if (safeMax <= safeMin) {
    return 0;
  }

  const safeValue = Number.isFinite(value) ? value : safeMin;
  const percent = ((safeValue - safeMin) / (safeMax - safeMin)) * 100;
  return Math.min(100, Math.max(0, percent));
}

/**
 * Parses `tick-labels` provided either as a `string[]`, JSON array string,
 * or comma/pipe-delimited text string.
 */
export function parseTickLabels(raw: string | string[] | null | undefined): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item));
  }
  if (typeof raw !== 'string') {
    return [];
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item));
      }
    } catch {
      // Fallback to delimiter splitting
    }
  }
  return trimmed
    .split(/[|,]/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

/**
 * Accessible Slider Input Component inspired by Dijit `dijit/form/HorizontalSlider`
 * and `dijit/form/VerticalSlider`.
 *
 * Designed to work both standalone outside forms (e.g. map layer opacity, zoom, audio gain)
 * and inside `<fzl-form>` or native HTML `<form>` via Form-Associated Custom Elements (`ElementInternals`).
 * Supports horizontal and vertical orientations, RTL mirroring, typematic `−`/`+` buttons,
 * discrete tick rules and labels, live tooltips, WAI-ARIA `role="slider"` keyboard navigation,
 * high-contrast mode, reduced-motion preferences, and reactive i18n formatting.
 *
 * @customElement fzl-slider
 * @tag fzl-slider
 *
 * @fires {CustomEvent<FzlSliderEventDetail>} fzl-input - Dispatched continuously while dragging, pressing keys, or holding stepper buttons
 * @fires {CustomEvent<FzlSliderEventDetail>} fzl-change - Dispatched when a slider value change is committed
 * @fires {CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>} fzl-focus - Dispatched when the widget gains focus
 * @fires {CustomEvent<{ widgetId: string; originalEvent: FocusEvent }>} fzl-blur - Dispatched when the widget loses focus
 *
 * @csspart root - Outer wrapper container (`dir="ltr" | "rtl"`)
 * @csspart label - Visible field `<label>` element
 * @csspart control - Control row or column grouping stepper buttons, track, and value display
 * @csspart track-hitbox - Pointer-interactive hitbox wrapping the slider track
 * @csspart track - Visual slider rail track
 * @csspart fill - Active filled region along the track
 * @csspart thumb - Focusable draggable slider handle (`role="slider"`)
 * @csspart tooltip - Floating formatted value bubble above/beside the thumb
 * @csspart value - Inline formatted value output badge
 * @csspart decrement-button - Typematic decrement stepper button (`-`)
 * @csspart increment-button - Typematic increment stepper button (`+`)
 * @csspart ticks - Tick rules container (`HorizontalRule` / `VerticalRule` equivalent)
 * @csspart tick - Individual tick mark
 * @csspart tick-labels - Tick labels container (`HorizontalRuleLabels` / `VerticalRuleLabels` equivalent)
 * @csspart tick-label - Individual clickable tick label button
 * @csspart error - Validation error alert message
 * @csspart helper - Helper text container
 *
 * @cssprop [--fzl-slider-track-size=6px] - Thickness of the slider rail track
 * @cssprop [--fzl-slider-thumb-size=22px] - Diameter of the draggable slider thumb
 * @cssprop [--fzl-slider-vertical-height=200px] - Track height when `orientation="vertical"`
 */
export class FzlSlider extends FzlWidgetMixin(LitElement) {
  static formAssociated = true;

  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        width: 100%;
        min-width: 0;
        margin: 0;
        font-family: var(--_fzl-font-family);
        color: var(--_fzl-color-text, #0f172a);
        box-sizing: border-box;
        --fzl-slider-track-size: 6px;
        --fzl-slider-thumb-size: 22px;
        --fzl-slider-vertical-height: 200px;
      }

      :host([orientation='vertical']) {
        display: inline-flex;
        width: auto;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      .slider-root {
        display: flex;
        flex-direction: column;
        gap: var(--_fzl-space-2, 0.5rem);
        width: 100%;
      }

      :host([orientation='vertical']) .slider-root {
        width: auto;
        align-items: center;
      }

      .slider-header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--_fzl-space-2, 0.5rem);
      }

      label {
        font-size: var(--_fzl-font-size-sm, 0.875rem);
        font-weight: var(--_fzl-font-weight-medium, 500);
        color: var(--_fzl-color-text, #0f172a);
        display: inline-flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
      }

      :host([disabled]) label {
        color: var(--_fzl-color-disabled-text, #94a3b8);
        cursor: not-allowed;
      }

      .required-indicator {
        color: var(--_fzl-color-danger, #b91c1c);
      }

      .slider-control {
        display: flex;
        align-items: center;
        gap: var(--_fzl-space-3, 0.75rem);
        width: 100%;
        min-width: 0;
      }

      .slider-control.is-vertical {
        flex-direction: column;
        width: auto;
      }

      .track-column {
        position: relative;
        flex: 1 1 auto;
        min-width: 80px;
        display: flex;
        flex-direction: column;
        padding-inline: calc(var(--fzl-slider-thumb-size, 22px) / 2);
      }

      .slider-control.is-vertical .track-column {
        flex: 0 0 auto;
        min-width: 0;
        flex-direction: row;
        align-items: stretch;
        padding-inline: 0;
        padding-block: calc(var(--fzl-slider-thumb-size, 22px) / 2);
      }

      .track-hitbox {
        position: relative;
        display: flex;
        align-items: center;
        height: max(28px, var(--fzl-slider-thumb-size, 22px));
        margin-inline: calc(var(--fzl-slider-thumb-size, 22px) / -2);
        padding-inline: calc(var(--fzl-slider-thumb-size, 22px) / 2);
        touch-action: none;
        cursor: pointer;
        user-select: none;
      }

      .slider-control.is-vertical .track-hitbox {
        height: auto;
        width: max(32px, var(--fzl-slider-thumb-size, 22px));
        margin-inline: 0;
        padding-inline: 0;
        margin-block: calc(var(--fzl-slider-thumb-size, 22px) / -2);
        padding-block: calc(var(--fzl-slider-thumb-size, 22px) / 2);
        justify-content: center;
      }

      :host([disabled]) .track-hitbox {
        cursor: not-allowed;
        opacity: 0.6;
      }

      :host([readonly]) .track-hitbox {
        cursor: default;
      }

      .track {
        position: relative;
        width: 100%;
        height: var(--fzl-slider-track-size, 6px);
        border-radius: 999px;
        background-color: var(--_fzl-color-border, #cbd5e1);
        transition: background-color var(--_fzl-transition-fast, 150ms ease);
      }

      .slider-control.is-vertical .track {
        width: var(--fzl-slider-track-size, 6px);
        height: var(--fzl-slider-vertical-height, 200px);
      }

      .slider-root.is-invalid .track {
        box-shadow: 0 0 0 1px var(--_fzl-color-danger, #b91c1c);
      }

      .track-fill {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        border-radius: 999px;
        background-color: var(--_fzl-color-primary, #1d4ed8);
        pointer-events: none;
        transition:
          width var(--_fzl-transition-fast, 150ms ease),
          height var(--_fzl-transition-fast, 150ms ease);
      }

      .slider-control.is-vertical .track-fill {
        inset-block: auto 0;
        inset-inline: 0;
        width: 100%;
      }

      .slider-root.is-dragging .track-fill,
      .slider-root.is-dragging .thumb {
        transition: none;
      }

      :host([disabled]) .track-fill {
        background-color: var(--_fzl-color-disabled-text, #94a3b8);
      }

      .thumb {
        position: absolute;
        top: 50%;
        width: var(--fzl-slider-thumb-size, 22px);
        height: var(--fzl-slider-thumb-size, 22px);
        min-width: 24px;
        min-height: 24px;
        border-radius: 50%;
        background-color: var(--_fzl-color-primary, #1d4ed8);
        border: 2px solid var(--_fzl-color-primary-contrast, #ffffff);
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.28);
        transform: translate(-50%, -50%);
        outline: none;
        cursor: grab;
        transition:
          left var(--_fzl-transition-fast, 150ms ease),
          right var(--_fzl-transition-fast, 150ms ease),
          bottom var(--_fzl-transition-fast, 150ms ease),
          transform var(--_fzl-transition-fast, 150ms ease),
          box-shadow var(--_fzl-transition-fast, 150ms ease);
      }

      .slider-root[dir='rtl']:not(.is-vertical-root) .thumb {
        transform: translate(50%, -50%);
      }

      .slider-control.is-vertical .thumb {
        top: auto;
        left: 50%;
        transform: translate(-50%, 50%);
      }

      .thumb:hover:not(.is-disabled):not(.is-readonly) {
        transform: translate(-50%, -50%) scale(1.08);
        background-color: var(--_fzl-color-primary-hover, #1e40af);
      }

      .slider-root[dir='rtl']:not(.is-vertical-root) .thumb:hover:not(.is-disabled):not(.is-readonly) {
        transform: translate(50%, -50%) scale(1.08);
      }

      .slider-control.is-vertical .thumb:hover:not(.is-disabled):not(.is-readonly) {
        transform: translate(-50%, 50%) scale(1.08);
      }

      .slider-root.is-dragging .thumb {
        cursor: grabbing;
        transform: translate(-50%, -50%) scale(1.12);
      }

      .slider-root[dir='rtl'].is-dragging:not(.is-vertical-root) .thumb {
        transform: translate(50%, -50%) scale(1.12);
      }

      .slider-root.is-dragging .slider-control.is-vertical .thumb {
        transform: translate(-50%, 50%) scale(1.12);
      }

      .thumb:focus-visible {
        box-shadow: var(--_fzl-focus-ring, 0 0 0 3px rgba(29, 78, 216, 0.3));
      }

      .thumb.is-disabled {
        cursor: not-allowed;
        background-color: var(--_fzl-color-disabled-text, #94a3b8);
      }

      .thumb.is-readonly {
        cursor: default;
      }

      .thumb-tooltip {
        position: absolute;
        bottom: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
        padding: 2px 7px;
        border-radius: var(--_fzl-radius-sm, 0.25rem);
        background-color: var(--_fzl-color-text, #0f172a);
        color: var(--_fzl-color-surface, #ffffff);
        font-size: var(--_fzl-font-size-xs, 0.75rem);
        font-weight: var(--_fzl-font-weight-semibold, 600);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.22);
      }

      .slider-control.is-vertical .thumb-tooltip {
        bottom: auto;
        top: 50%;
        left: calc(100% + 8px);
        transform: translateY(-50%);
      }

      .ticks {
        position: relative;
        width: 100%;
        height: 8px;
        margin-top: 2px;
        pointer-events: none;
      }

      .slider-control.is-vertical .ticks {
        width: 8px;
        height: var(--fzl-slider-vertical-height, 200px);
        margin-top: 0;
        margin-inline-start: 2px;
      }

      .tick {
        position: absolute;
        top: 0;
        width: 1px;
        height: 6px;
        background-color: var(--_fzl-color-border-hover, #94a3b8);
        transform: translateX(-50%);
      }

      .slider-root[dir='rtl']:not(.is-vertical-root) .tick {
        transform: translateX(50%);
      }

      .slider-control.is-vertical .tick {
        top: auto;
        inset-inline-start: 0;
        width: 6px;
        height: 1px;
        transform: translateY(50%);
      }

      .tick-labels {
        position: relative;
        width: 100%;
        height: 1.25rem;
        margin-top: 2px;
      }

      .slider-control.is-vertical .tick-labels {
        width: auto;
        min-width: 2.75rem;
        height: var(--fzl-slider-vertical-height, 200px);
        margin-top: 0;
        margin-inline-start: 4px;
      }

      .tick-label {
        position: absolute;
        top: 0;
        transform: translateX(-50%);
        border: none;
        background: transparent;
        padding: 0 2px;
        font-family: inherit;
        font-size: var(--_fzl-font-size-xs, 0.75rem);
        color: var(--_fzl-color-text-muted, #64748b);
        cursor: pointer;
        white-space: nowrap;
        line-height: 1.2;
      }

      .tick-label:hover:not(:disabled) {
        color: var(--_fzl-color-primary, #1d4ed8);
        text-decoration: underline;
      }

      .tick-label:disabled {
        cursor: default;
        opacity: 0.7;
      }

      .slider-root[dir='rtl']:not(.is-vertical-root) .tick-label {
        transform: translateX(50%);
      }

      .slider-control.is-vertical .tick-label {
        top: auto;
        inset-inline-start: 0;
        transform: translateY(50%);
      }

      .step-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        flex-shrink: 0;
        border-radius: var(--_fzl-radius-md, 0.375rem);
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        background-color: var(--_fzl-color-surface, #ffffff);
        color: var(--_fzl-color-text, #0f172a);
        font-family: inherit;
        font-size: 1rem;
        font-weight: var(--_fzl-font-weight-semibold, 600);
        line-height: 1;
        cursor: pointer;
        user-select: none;
        transition:
          background-color var(--_fzl-transition-fast, 150ms ease),
          border-color var(--_fzl-transition-fast, 150ms ease);
      }

      .step-btn:hover:not(:disabled) {
        background-color: var(--_fzl-color-surface-muted, #f8fafc);
        border-color: var(--_fzl-color-primary, #1d4ed8);
      }

      .step-btn:active:not(:disabled) {
        background-color: var(--_fzl-color-disabled-bg, #e2e8f0);
      }

      .step-btn:disabled {
        background-color: var(--_fzl-color-disabled-bg, #e2e8f0);
        color: var(--_fzl-color-disabled-text, #94a3b8);
        cursor: not-allowed;
        opacity: 0.65;
      }

      .value-display {
        flex-shrink: 0;
        min-width: 3.25rem;
        text-align: end;
        font-size: var(--_fzl-font-size-sm, 0.875rem);
        font-weight: var(--_fzl-font-weight-semibold, 600);
        font-variant-numeric: tabular-nums;
        color: var(--_fzl-color-text, #0f172a);
      }

      .slider-control.is-vertical .value-display {
        text-align: center;
        min-width: 0;
      }

      :host([disabled]) .value-display {
        color: var(--_fzl-color-disabled-text, #94a3b8);
      }

      .helper-text,
      .error-message {
        font-size: var(--_fzl-font-size-xs, 0.75rem);
      }

      .helper-text {
        color: var(--_fzl-color-text-muted, #64748b);
      }

      .error-message {
        color: var(--_fzl-color-danger, #b91c1c);
      }

      :host([data-fzl-hc]) .track {
        border: 1px solid var(--_fzl-color-border, #ffffff);
      }

      :host([data-fzl-hc]) .thumb {
        border: 2px solid var(--_fzl-color-primary-contrast, #000000);
      }

      @media (prefers-reduced-motion: reduce) {
        .track,
        .track-fill,
        .thumb,
        .step-btn {
          transition: none;
        }
      }

      @media (forced-colors: active) {
        .track {
          border: 1px solid CanvasText;
          background-color: Canvas;
        }
        .track-fill {
          background-color: Highlight;
        }
        .thumb {
          background-color: Highlight;
          border: 2px solid ButtonText;
        }
        .step-btn {
          border: 1px solid ButtonText;
        }
      }
    `,
  ];

  /** Field name used when serialized by `<fzl-form>` or submitted via native `<form>` */
  @property({ type: String })
  name = '';

  /** Optional visible label associated with the slider */
  @property({ type: String })
  label = '';

  /** Accessible label fallback when no visible `label` is provided */
  @property({ type: String, attribute: 'aria-label' })
  override ariaLabel = '';

  /** Current numeric value of the slider */
  @property({ type: Number })
  value = 50;

  /** Minimum allowed value */
  @property({ type: Number })
  min = 0;

  /** Maximum allowed value */
  @property({ type: Number })
  max = 100;

  /** Increment step between values (`0` enables continuous movement) */
  @property({ type: Number })
  step = 1;

  /** Optional number of evenly distributed discrete stops across `[min, max]` */
  @property({ attribute: 'discrete-values', converter: optionalNumberConverter })
  discreteValues?: number;

  /** Optional PageUp/PageDown increment (defaults to max(step, 10% of range)) */
  @property({ attribute: 'page-increment', converter: optionalNumberConverter })
  pageIncrement?: number;

  /** Slider axis orientation (`'horizontal' | 'vertical'`) */
  @property({ type: String, reflect: true })
  orientation: 'horizontal' | 'vertical' = 'horizontal';

  /** Renders typematic `−` and `+` stepper buttons flanking the track */
  @property({ type: Boolean, attribute: 'show-buttons', reflect: true })
  showButtons = false;

  /** Displays the formatted numeric value readout next to the slider */
  @property({ type: Boolean, attribute: 'show-value', reflect: true })
  showValue = true;

  /** Displays a floating formatted value tooltip attached to the thumb */
  @property({ type: Boolean, attribute: 'show-tooltip', reflect: true })
  showTooltip = false;

  /** Displays graduated tick marks along the track */
  @property({ type: Boolean, attribute: 'show-ticks', reflect: true })
  showTicks = false;

  /** Explicit number of tick marks (`>= 2`) to draw when set */
  @property({ type: Number, attribute: 'tick-count' })
  tickCount = 0;

  /** Labels rendered along the track (array, JSON array string, or comma/pipe-delimited) */
  @property({
    attribute: 'tick-labels',
    converter: {
      fromAttribute: (value: string | null) => parseTickLabels(value),
    },
  })
  tickLabels: string[] = [];

  /** Allows clicking directly on the track or tick labels to jump to that value */
  @property({ type: Boolean, attribute: 'click-select' })
  clickSelect = true;

  /** When true, dispatches `fzl-change` continuously during pointer drags as well as `fzl-input` */
  @property({ type: Boolean, attribute: 'intermediate-changes' })
  intermediateChanges = false;

  /** Text prefix prepended to the formatted value readout and `aria-valuetext` */
  @property({ type: String })
  override prefix = '';

  /** Text suffix appended to the formatted value readout and `aria-valuetext` */
  @property({ type: String })
  suffix = '';

  /** Disables pointer, keyboard, and button interactions */
  @property({ type: Boolean, reflect: true })
  disabled = false;

  /** Prevents changing the value while remaining focusable */
  @property({ type: Boolean, reflect: true })
  readonly = false;

  /** Marks the slider as required for form validation */
  @property({ type: Boolean })
  required = false;

  /** Custom validation error message */
  @property({ type: String, attribute: 'error-message' })
  errorMessage = '';

  /** Supplementary helper text displayed below the slider */
  @property({ type: String, attribute: 'helper-text' })
  helperText = '';

  /** Validation error state reflected onto the host */
  @property({ type: Boolean, reflect: true })
  invalid = false;

  @state() private _activeError = '';
  @state() private _isDragging = false;

  @query('.track') private _trackEl?: HTMLElement;
  @query('.track-hitbox') private _hitboxEl?: HTMLElement;
  @query('.thumb') private _thumbEl?: HTMLElement;

  private _internals: ElementInternals | null = null;
  private _locale = new FzlLocaleController(this, { dictionary: SLIDER_LOCALE });
  private _decTypematic = new FzlTypematicController();
  private _incTypematic = new FzlTypematicController();

  private _initialValue = 50;
  private _hasCapturedInitial = false;
  private _activePointerId: number | null = null;
  private _lastCommittedDragValue = 50;
  private _suppressDecClick = false;
  private _suppressIncClick = false;
  private _decSuppressTimer: ReturnType<typeof setTimeout> | null = null;
  private _incSuppressTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super();
    if (typeof this.attachInternals === 'function') {
      try {
        this._internals = this.attachInternals();
      } catch {
        this._internals = null;
      }
    }
  }

  override disconnectedCallback(): void {
    this._stopAllTypematic();
    this._clearClickSuppressTimers();
    this._isDragging = false;
    this._activePointerId = null;
    super.disconnectedCallback();
  }

  formResetCallback(): void {
    this.reset();
  }

  formDisabledCallback(disabled: boolean): void {
    this.disabled = disabled;
  }

  formStateRestoreCallback(state: File | string | FormData | null): void {
    if (typeof state === 'string' && state.trim() !== '') {
      const parsed = Number(state);
      if (Number.isFinite(parsed)) {
        this.value = this._clampAndSnap(parsed);
      }
    }
  }

  private _safeMin(): number {
    return Number.isFinite(this.min) ? this.min : 0;
  }

  private _safeMax(): number {
    const min = this._safeMin();
    const raw = Number.isFinite(this.max) ? this.max : 100;
    return raw < min ? min : raw;
  }

  private _safeStep(): number {
    return Number.isFinite(this.step) ? this.step : 1;
  }

  private _safeValue(): number {
    const raw = Number.isFinite(this.value) ? this.value : this._safeMin();
    return this._clampAndSnap(raw);
  }

  private _clampAndSnap(raw: number): number {
    return clampAndSnapSliderValue(raw, this._safeMin(), this._safeMax(), this._safeStep(), this.discreteValues);
  }

  private _effectiveStep(): number {
    const min = this._safeMin();
    const max = this._safeMax();
    if (
      this.discreteValues !== undefined &&
      Number.isFinite(this.discreteValues) &&
      Math.floor(this.discreteValues) >= 2
    ) {
      return (max - min) / (Math.floor(this.discreteValues) - 1);
    }
    const step = this._safeStep();
    if (step > 0) return step;
    const span = max - min;
    return span > 0 ? span / 100 : 1;
  }

  private _effectivePageStep(): number {
    if (this.pageIncrement !== undefined && Number.isFinite(this.pageIncrement) && this.pageIncrement > 0) {
      return this.pageIncrement;
    }
    const span = this._safeMax() - this._safeMin();
    const step = this._effectiveStep();
    return Math.max(step, span > 0 ? span / 10 : step);
  }

  private _formatValue(val: number): string {
    return `${this.prefix}${this._locale.formatNumber(val)}${this.suffix}`;
  }

  private _formatTemplate(template: string, vars: Record<string, string | number>): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => String(vars[key] ?? ''));
  }

  private _isRtl(): boolean {
    return resolveElementDirection(this, this._locale.locale) === 'rtl';
  }

  private _syncFormInternals(value: number): void {
    if (!this._internals || typeof this._internals.setFormValue !== 'function') return;
    try {
      this._internals.setFormValue(this.disabled ? null : String(value));
    } catch {
      // Ignore partial ElementInternals support in non-browser shims
    }
  }

  private _setInternalsValidity(valid: boolean, message = ''): void {
    if (!this._internals || typeof this._internals.setValidity !== 'function') return;
    try {
      if (valid) {
        this._internals.setValidity({});
      } else {
        this._internals.setValidity({ customError: true }, message, this._thumbEl ?? undefined);
      }
    } catch {
      // Ignore partial ElementInternals support
    }
  }

  override willUpdate(changedProps: PropertyValues): void {
    super.willUpdate(changedProps);

    const safeVal = this._safeValue();
    if (!this._hasCapturedInitial) {
      this._initialValue = safeVal;
      this._hasCapturedInitial = true;
    }

    if (
      changedProps.has('value') ||
      changedProps.has('min') ||
      changedProps.has('max') ||
      changedProps.has('step') ||
      changedProps.has('discreteValues')
    ) {
      if (Number.isFinite(this.value) && !Object.is(safeVal, this.value)) {
        this.value = safeVal;
      } else if (!Number.isFinite(this.value)) {
        this.value = safeVal;
      }
    }

    if (this.disabled || this.readonly) {
      this._stopAllTypematic();
    }

    if (this.disabled && this.invalid) {
      this.invalid = false;
      this._activeError = '';
      this._setInternalsValidity(true);
    }

    this._syncFormInternals(safeVal);
  }

  /**
   * Validates the slider value against `required`, `min`, and `max` constraints.
   */
  validate(): boolean {
    if (this.disabled) {
      this.invalid = false;
      this._activeError = '';
      this._setInternalsValidity(true);
      return true;
    }

    if (this.required && (this.value === undefined || this.value === null || Number.isNaN(this.value))) {
      this.invalid = true;
      this._activeError = this.errorMessage || this._locale.t('requiredError');
      this._setInternalsValidity(false, this._activeError);
      return false;
    }

    const min = this._safeMin();
    const max = this._safeMax();
    const numericVal = Number(this.value);

    if (Number.isFinite(numericVal) && numericVal < min) {
      this.invalid = true;
      this._activeError =
        this.errorMessage ||
        this._formatTemplate(this._locale.t('minError'), { min: this._formatValue(min) });
      this._setInternalsValidity(false, this._activeError);
      return false;
    }

    if (Number.isFinite(numericVal) && numericVal > max) {
      this.invalid = true;
      this._activeError =
        this.errorMessage ||
        this._formatTemplate(this._locale.t('maxError'), { max: this._formatValue(max) });
      this._setInternalsValidity(false, this._activeError);
      return false;
    }

    this.invalid = false;
    this._activeError = '';
    this._setInternalsValidity(true);
    return true;
  }

  /**
   * Standard constraint-validation compatibility helper for forms.
   */
  checkValidity(): boolean {
    return this.validate();
  }

  /**
   * Validates and asks native ElementInternals (when supported) to report invalid state.
   */
  reportValidity(): boolean {
    const valid = this.validate();
    if (!valid) {
      try {
        this._internals?.reportValidity?.();
      } catch {
        // Ignore in non-browser DOM shims
      }
    }
    return valid;
  }

  /**
   * Restores the slider to its initial captured value and clears validation errors.
   */
  reset(): void {
    this.value = this._clampAndSnap(this._initialValue);
    this.invalid = false;
    this._activeError = '';
    this._setInternalsValidity(true);
    this._syncFormInternals(this.value);
  }

  /**
   * Increments the slider value by `steps * effectiveStep`.
   */
  stepUp(steps = 1): void {
    this._stepBy(Math.max(1, steps), 'api');
  }

  /**
   * Decrements the slider value by `steps * effectiveStep`.
   */
  stepDown(steps = 1): void {
    this._stepBy(-Math.max(1, steps), 'api');
  }

  override focus(options?: FocusOptions): void {
    this._thumbEl?.focus(options);
  }

  private _stepBy(multiplier: number, source: FzlSliderEventSource): void {
    if (this.disabled || this.readonly) return;
    const current = this._safeValue();
    const delta = multiplier * this._effectiveStep();
    const next = this._clampAndSnap(current + delta);

    if (next <= this._safeMin()) {
      this._decTypematic.stop();
    }
    if (next >= this._safeMax()) {
      this._incTypematic.stop();
    }

    if (next === current) return;

    this.value = next;
    this._syncFormInternals(next);
    this.validate();
    this._emitEvent('fzl-input', next, current, source);
    this._emitEvent('fzl-change', next, current, source);
  }

  private _emitEvent(
    type: 'fzl-input' | 'fzl-change',
    value: number,
    previousValue: number,
    source: FzlSliderEventSource
  ): void {
    const detail: FzlSliderEventDetail = {
      name: this.name,
      value,
      previousValue,
      percent: sliderValueToPercent(value, this._safeMin(), this._safeMax()),
      formattedValue: this._formatValue(value),
      source,
    };
    this.emit(type, detail);
  }

  private _valueFromPointer(e: PointerEvent): number {
    const rect = this._trackEl?.getBoundingClientRect();
    const min = this._safeMin();
    const max = this._safeMax();
    if (!rect || max <= min) return this._safeValue();

    let ratio = 0;
    if (this.orientation === 'vertical') {
      if (rect.height <= 0) return this._safeValue();
      ratio = (rect.bottom - e.clientY) / rect.height;
    } else {
      if (rect.width <= 0) return this._safeValue();
      ratio = this._isRtl() ? (rect.right - e.clientX) / rect.width : (e.clientX - rect.left) / rect.width;
    }

    const clampedRatio = Math.min(1, Math.max(0, ratio));
    return this._clampAndSnap(min + clampedRatio * (max - min));
  }

  private _handleHitboxPointerDown(e: PointerEvent): void {
    if (this.disabled || this.readonly) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const hitThumb =
      (this._thumbEl && path.includes(this._thumbEl)) ||
      (e.target instanceof Element && Boolean(e.target.closest('.thumb')));

    if (!this.clickSelect && !hitThumb) {
      return;
    }

    e.preventDefault();
    this._isDragging = true;
    this._activePointerId = e.pointerId;
    const current = this._safeValue();
    this._lastCommittedDragValue = current;

    try {
      this._hitboxEl?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic PointerEvents in test environments
    }

    this._thumbEl?.focus({ preventScroll: true });

    const next = this._valueFromPointer(e);
    if (next !== current) {
      this.value = next;
      this._syncFormInternals(next);
      if (this.invalid) {
        this.validate();
      }
      this._emitEvent('fzl-input', next, current, 'pointer');
      if (this.intermediateChanges) {
        this._emitEvent('fzl-change', next, this._lastCommittedDragValue, 'pointer');
        this._lastCommittedDragValue = next;
      }
    }
  }

  private _handleHitboxPointerMove(e: PointerEvent): void {
    if (!this._isDragging) return;
    if (this._activePointerId !== null && e.pointerId !== this._activePointerId) return;

    const current = this._safeValue();
    const next = this._valueFromPointer(e);
    if (next === current) return;

    this.value = next;
    this._syncFormInternals(next);
    if (this.invalid) {
      this.validate();
    }
    this._emitEvent('fzl-input', next, current, 'pointer');
    if (this.intermediateChanges) {
      this._emitEvent('fzl-change', next, this._lastCommittedDragValue, 'pointer');
      this._lastCommittedDragValue = next;
    }
  }

  private _finishPointerDrag(e: PointerEvent, emitCommit: boolean): void {
    if (!this._isDragging) return;
    if (this._activePointerId !== null && e.pointerId !== this._activePointerId) return;

    try {
      if (this._activePointerId !== null && this._hitboxEl?.hasPointerCapture?.(this._activePointerId)) {
        this._hitboxEl.releasePointerCapture(this._activePointerId);
      }
    } catch {
      // Ignore synthetic PointerEvents in test environments
    }

    this._isDragging = false;
    this._activePointerId = null;

    const current = this._safeValue();
    if (emitCommit && current !== this._lastCommittedDragValue) {
      this.validate();
      this._emitEvent('fzl-change', current, this._lastCommittedDragValue, 'pointer');
      this._lastCommittedDragValue = current;
    }
  }

  private _handleThumbKeyDown(e: KeyboardEvent): void {
    if (this.disabled || this.readonly) return;

    const min = this._safeMin();
    const max = this._safeMax();
    const current = this._safeValue();
    const step = this._effectiveStep();
    const pageStep = this._effectivePageStep();
    const rtlHorizontal = this.orientation === 'horizontal' && this._isRtl();

    let next: number | null = null;
    switch (e.key) {
      case 'ArrowUp':
        next = this._clampAndSnap(current + step);
        break;
      case 'ArrowDown':
        next = this._clampAndSnap(current - step);
        break;
      case 'ArrowRight':
        next = this._clampAndSnap(current + (rtlHorizontal ? -step : step));
        break;
      case 'ArrowLeft':
        next = this._clampAndSnap(current + (rtlHorizontal ? step : -step));
        break;
      case 'PageUp':
        next = this._clampAndSnap(current + pageStep);
        break;
      case 'PageDown':
        next = this._clampAndSnap(current - pageStep);
        break;
      case 'Home':
        next = this._clampAndSnap(min);
        break;
      case 'End':
        next = this._clampAndSnap(max);
        break;
      default:
        return;
    }

    e.preventDefault();
    if (next === null || next === current) return;

    this.value = next;
    this._syncFormInternals(next);
    this.validate();
    this._emitEvent('fzl-input', next, current, 'keyboard');
    this._emitEvent('fzl-change', next, current, 'keyboard');
  }

  private _stopAllTypematic(): void {
    this._decTypematic.stop();
    this._incTypematic.stop();
  }

  private _clearClickSuppressTimers(): void {
    if (this._decSuppressTimer !== null) {
      clearTimeout(this._decSuppressTimer);
      this._decSuppressTimer = null;
    }
    if (this._incSuppressTimer !== null) {
      clearTimeout(this._incSuppressTimer);
      this._incSuppressTimer = null;
    }
  }

  private _armClickSuppressReset(direction: 'dec' | 'inc'): void {
    if (direction === 'dec') {
      if (this._decSuppressTimer !== null) clearTimeout(this._decSuppressTimer);
      this._decSuppressTimer = setTimeout(() => {
        this._suppressDecClick = false;
        this._decSuppressTimer = null;
      }, 80);
    } else {
      if (this._incSuppressTimer !== null) clearTimeout(this._incSuppressTimer);
      this._incSuppressTimer = setTimeout(() => {
        this._suppressIncClick = false;
        this._incSuppressTimer = null;
      }, 80);
    }
  }

  private _handleStepperPointerDown(direction: 'dec' | 'inc', e: PointerEvent): void {
    if (this.disabled || this.readonly) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (direction === 'dec') {
      this._suppressDecClick = true;
      this._decTypematic.start(e, () => this._stepBy(-1, 'button'));
    } else {
      this._suppressIncClick = true;
      this._incTypematic.start(e, () => this._stepBy(1, 'button'));
    }
  }

  private _handleStepperStop(direction: 'dec' | 'inc'): void {
    if (direction === 'dec') {
      this._decTypematic.stop();
      if (this._suppressDecClick) {
        this._armClickSuppressReset('dec');
      }
    } else {
      this._incTypematic.stop();
      if (this._suppressIncClick) {
        this._armClickSuppressReset('inc');
      }
    }
  }

  private _handleStepperKeyDown(direction: 'dec' | 'inc', e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (this.disabled || this.readonly) return;
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    if (direction === 'dec') {
      this._suppressDecClick = true;
      this._decTypematic.start(e, () => this._stepBy(-1, 'button'));
    } else {
      this._suppressIncClick = true;
      this._incTypematic.start(e, () => this._stepBy(1, 'button'));
    }
  }

  private _handleStepperKeyUp(direction: 'dec' | 'inc', e: KeyboardEvent): void {
    if (e.key === 'Enter' || e.key === ' ') {
      this._handleStepperStop(direction);
    }
  }

  private _handleStepperClick(direction: 'dec' | 'inc'): void {
    if (direction === 'dec') {
      if (this._suppressDecClick) {
        this._suppressDecClick = false;
        if (this._decSuppressTimer !== null) {
          clearTimeout(this._decSuppressTimer);
          this._decSuppressTimer = null;
        }
        return;
      }
      this._stepBy(-1, 'button');
    } else {
      if (this._suppressIncClick) {
        this._suppressIncClick = false;
        if (this._incSuppressTimer !== null) {
          clearTimeout(this._incSuppressTimer);
          this._incSuppressTimer = null;
        }
        return;
      }
      this._stepBy(1, 'button');
    }
  }

  private _getTickPercents(): number[] {
    const explicit = Number.isFinite(this.tickCount) ? Math.floor(this.tickCount) : 0;
    if (explicit >= 2) {
      return Array.from({ length: explicit }, (_, i) => (i / (explicit - 1)) * 100);
    }
    if (!this.showTicks) {
      return [];
    }

    const min = this._safeMin();
    const max = this._safeMax();
    if (max <= min) return [0];

    let count = 11;
    if (
      this.discreteValues !== undefined &&
      Number.isFinite(this.discreteValues) &&
      Math.floor(this.discreteValues) >= 2 &&
      Math.floor(this.discreteValues) <= 21
    ) {
      count = Math.floor(this.discreteValues);
    } else {
      const step = this._safeStep();
      if (step > 0) {
        const steps = (max - min) / step;
        if (Number.isFinite(steps) && Math.abs(steps - Math.round(steps)) < 1e-6) {
          const derived = Math.round(steps) + 1;
          if (derived >= 2 && derived <= 21) {
            count = derived;
          }
        }
      }
    }

    return Array.from({ length: count }, (_, i) => (i / (count - 1)) * 100);
  }

  private _handleTickLabelClick(index: number, total: number): void {
    if (!this.clickSelect || this.disabled || this.readonly) return;
    const min = this._safeMin();
    const max = this._safeMax();
    const ratio = total <= 1 ? 0.5 : index / (total - 1);
    const target = this._clampAndSnap(min + ratio * (max - min));
    const current = this._safeValue();

    this._thumbEl?.focus({ preventScroll: true });
    if (target === current) return;

    this.value = target;
    this._syncFormInternals(target);
    this.validate();
    this._emitEvent('fzl-input', target, current, 'pointer');
    this._emitEvent('fzl-change', target, current, 'pointer');
  }

  private _renderStepperButton(direction: 'dec' | 'inc', currentValue: number) {
    const isDec = direction === 'dec';
    const atBoundary = isDec ? currentValue <= this._safeMin() : currentValue >= this._safeMax();
    const isBtnDisabled = this.disabled || this.readonly || atBoundary;
    const label = isDec ? this._locale.t('decrease') : this._locale.t('increase');

    return html`
      <button
        type="button"
        part=${isDec ? 'decrement-button' : 'increment-button'}
        class="step-btn ${isDec ? 'step-dec' : 'step-inc'}"
        tabindex="-1"
        title=${label}
        aria-label=${label}
        ?disabled=${isBtnDisabled}
        @pointerdown=${(e: PointerEvent) => this._handleStepperPointerDown(direction, e)}
        @pointerup=${() => this._handleStepperStop(direction)}
        @pointercancel=${() => this._handleStepperStop(direction)}
        @pointerleave=${() => this._handleStepperStop(direction)}
        @blur=${() => this._handleStepperStop(direction)}
        @keydown=${(e: KeyboardEvent) => this._handleStepperKeyDown(direction, e)}
        @keyup=${(e: KeyboardEvent) => this._handleStepperKeyUp(direction, e)}
        @click=${() => this._handleStepperClick(direction)}
      >
        ${isDec ? '−' : '+'}
      </button>
    `;
  }

  override render() {
    const min = this._safeMin();
    const max = this._safeMax();
    const safeVal = this._safeValue();
    const percent = sliderValueToPercent(safeVal, min, max);
    const formatted = this._formatValue(safeVal);
    const isVertical = this.orientation === 'vertical';
    const dir = this._locale.dir;

    const labelId = `fzl_slider_lbl_${this.widgetId}`;
    const descId = `fzl_slider_desc_${this.widgetId}`;
    const hasLabel = Boolean(this.label && this.label.trim());
    const hasDescription = Boolean((this.invalid && this._activeError) || this.helperText);
    const effectiveAriaLabel = this.ariaLabel || this._locale.t('defaultAriaLabel');

    const tickPercents = this._getTickPercents();
    const labels = Array.isArray(this.tickLabels) ? this.tickLabels : [];

    const fillStyle = isVertical ? `height: ${percent}%` : `width: ${percent}%`;
    const thumbStyle = isVertical ? `bottom: ${percent}%` : `inset-inline-start: ${percent}%`;

    return html`
      <div
        part="root"
        dir=${dir}
        class="slider-root ${this._isDragging ? 'is-dragging' : ''} ${this.invalid ? 'is-invalid' : ''} ${isVertical
          ? 'is-vertical-root'
          : ''}"
      >
        ${hasLabel
          ? html`
              <div class="slider-header">
                <label
                  id=${labelId}
                  part="label"
                  @click=${() => {
                    if (!this.disabled) this.focus();
                  }}
                >
                  ${this.label}
                  ${this.required ? html`<span class="required-indicator" aria-hidden="true">*</span>` : ''}
                </label>
              </div>
            `
          : ''}

        <div part="control" class="slider-control ${isVertical ? 'is-vertical' : 'is-horizontal'}">
          ${this.showButtons ? this._renderStepperButton(isVertical ? 'inc' : 'dec', safeVal) : ''}

          <div class="track-column">
            <div
              part="track-hitbox"
              class="track-hitbox"
              @pointerdown=${this._handleHitboxPointerDown}
              @pointermove=${this._handleHitboxPointerMove}
              @pointerup=${(e: PointerEvent) => this._finishPointerDrag(e, true)}
              @pointercancel=${(e: PointerEvent) => this._finishPointerDrag(e, true)}
            >
              <div part="track" class="track">
                <div part="fill" class="track-fill" style=${fillStyle}></div>
                <div
                  part="thumb"
                  class="thumb ${this.disabled ? 'is-disabled' : ''} ${this.readonly ? 'is-readonly' : ''}"
                  role="slider"
                  tabindex=${this.disabled ? -1 : 0}
                  style=${thumbStyle}
                  aria-valuemin=${String(min)}
                  aria-valuemax=${String(max)}
                  aria-valuenow=${String(safeVal)}
                  aria-valuetext=${formatted}
                  aria-orientation=${this.orientation}
                  aria-disabled=${this.disabled ? 'true' : 'false'}
                  aria-readonly=${this.readonly ? 'true' : 'false'}
                  aria-invalid=${this.invalid ? 'true' : 'false'}
                  aria-label=${hasLabel ? nothing : effectiveAriaLabel}
                  aria-labelledby=${hasLabel ? labelId : nothing}
                  aria-describedby=${hasDescription ? descId : nothing}
                  @keydown=${this._handleThumbKeyDown}
                >
                  ${this.showTooltip
                    ? html`<span part="tooltip" class="thumb-tooltip" aria-hidden="true">${formatted}</span>`
                    : ''}
                </div>
              </div>
            </div>

            ${tickPercents.length > 0
              ? html`
                  <div part="ticks" class="ticks" aria-hidden="true">
                    ${tickPercents.map(
                      (pct) => html`
                        <span
                          part="tick"
                          class="tick"
                          style=${isVertical ? `bottom: ${pct}%` : `inset-inline-start: ${pct}%`}
                        ></span>
                      `
                    )}
                  </div>
                `
              : ''}

            ${labels.length > 0
              ? html`
                  <div part="tick-labels" class="tick-labels">
                    ${labels.map((text, idx) => {
                      const pct = labels.length <= 1 ? 50 : (idx / (labels.length - 1)) * 100;
                      return html`
                        <button
                          type="button"
                          part="tick-label"
                          class="tick-label"
                          tabindex="-1"
                          ?disabled=${this.disabled || this.readonly || !this.clickSelect}
                          style=${isVertical ? `bottom: ${pct}%` : `inset-inline-start: ${pct}%`}
                          @click=${() => this._handleTickLabelClick(idx, labels.length)}
                        >
                          ${text}
                        </button>
                      `;
                    })}
                  </div>
                `
              : ''}
          </div>

          ${this.showButtons ? this._renderStepperButton(isVertical ? 'dec' : 'inc', safeVal) : ''}

          ${this.showValue
            ? html`<span part="value" class="value-display">${formatted}</span>`
            : ''}
        </div>

        ${this.invalid && this._activeError
          ? html`<div id=${descId} part="error" class="error-message" role="alert">${this._activeError}</div>`
          : this.helperText
            ? html`<div id=${descId} part="helper" class="helper-text">${this.helperText}</div>`
            : ''}
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-slider')) {
  customElements.define('fzl-slider', FzlSlider);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-slider': FzlSlider;
  }
}
