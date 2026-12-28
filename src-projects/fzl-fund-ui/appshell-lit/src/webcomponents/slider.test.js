// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  FzlSlider,
  clampAndSnapSliderValue,
  sliderValueToPercent,
  parseTickLabels,
} from '@fzl/webcomponents-lit/slider';
import '@fzl/webcomponents-lit/form';

function mockRect(el, rect) {
  el.getBoundingClientRect = () => ({
    x: rect.left,
    y: rect.top,
    left: rect.left,
    top: rect.top,
    right: rect.right ?? rect.left + rect.width,
    bottom: rect.bottom ?? rect.top + rect.height,
    width: rect.width,
    height: rect.height,
    toJSON() {
      return this;
    },
  });
}

describe('Slider pure helpers', () => {
  it('clampAndSnapSliderValue clamps, snaps to step, handles float precision, discreteValues, min === max, and NaN', () => {
    expect(clampAndSnapSliderValue(37, 5, 80, 5)).toBe(35);
    expect(clampAndSnapSliderValue(38, 5, 80, 5)).toBe(40);
    expect(clampAndSnapSliderValue(-10, 5, 80, 5)).toBe(5);
    expect(clampAndSnapSliderValue(150, 5, 80, 5)).toBe(80);
    expect(clampAndSnapSliderValue(Number.NaN, 5, 80, 5)).toBe(5);

    // Floating-point precision (e.g. 0.1 + 0.2 -> 0.3)
    expect(clampAndSnapSliderValue(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
    expect(clampAndSnapSliderValue(0.26, 0, 1, 0.05)).toBe(0.25);

    // Discrete stops override step when >= 2
    expect(clampAndSnapSliderValue(42, 0, 100, 1, 5)).toBe(50);
    expect(clampAndSnapSliderValue(14, 0, 100, 1, 5)).toBe(25);

    // Degenerate min === max
    expect(clampAndSnapSliderValue(42, 10, 10, 5)).toBe(10);
  });

  it('sliderValueToPercent maps value cleanly within [0, 100]', () => {
    expect(sliderValueToPercent(35, 5, 80)).toBe(40);
    expect(sliderValueToPercent(5, 5, 80)).toBe(0);
    expect(sliderValueToPercent(80, 5, 80)).toBe(100);
    expect(sliderValueToPercent(999, 5, 80)).toBe(100);
    expect(sliderValueToPercent(10, 10, 10)).toBe(0);
  });

  it('parseTickLabels handles arrays, JSON strings, comma/pipe strings, and empty values', () => {
    expect(parseTickLabels(['Min', 'Mid', 'Max'])).toEqual(['Min', 'Mid', 'Max']);
    expect(parseTickLabels('["0%", "50%", "100%"]')).toEqual(['0%', '50%', '100%']);
    expect(parseTickLabels('5%, 25%, 50%, 80%')).toEqual(['5%', '25%', '50%', '80%']);
    expect(parseTickLabels('Low | Medium | High')).toEqual(['Low', 'Medium', 'High']);
    expect(parseTickLabels('')).toEqual([]);
    expect(parseTickLabels(null)).toEqual([]);
  });
});

describe('FzlSlider Web Component', () => {
  /** @type {HTMLElement[]} */
  let mounted = [];

  function mount(htmlStr) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = htmlStr.trim();
    const el = wrapper.firstElementChild;
    document.body.appendChild(el);
    mounted.push(el);
    return el;
  }

  afterEach(() => {
    vi.useRealTimers();
    for (const el of mounted) {
      el.remove();
    }
    mounted = [];
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  it('registers <fzl-slider> and renders standalone map opacity example outside a form', async () => {
    expect(customElements.get('fzl-slider')).toBe(FzlSlider);

    const slider = mount(`
      <fzl-slider
        id="rng-opacidade"
        label="Opacidade"
        min="5"
        max="80"
        step="5"
        value="35"
        suffix="%"
        show-value
        disabled
      ></fzl-slider>
    `);
    await slider.updateComplete;

    const thumb = slider.shadowRoot.querySelector('.thumb');
    const readout = slider.shadowRoot.querySelector('.value-display');
    expect(readout.textContent.trim()).toBe('35%');
    expect(thumb.getAttribute('role')).toBe('slider');
    expect(thumb.getAttribute('aria-valuemin')).toBe('5');
    expect(thumb.getAttribute('aria-valuemax')).toBe('80');
    expect(thumb.getAttribute('aria-valuenow')).toBe('35');
    expect(thumb.getAttribute('aria-valuetext')).toBe('35%');
    expect(thumb.getAttribute('aria-disabled')).toBe('true');
    expect(thumb.getAttribute('tabindex')).toBe('-1');
  });

  it('supports pointer drag with fzl-input live updates and single fzl-change on release', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="5" value="20"></fzl-slider>`);
    await slider.updateComplete;

    const track = slider.shadowRoot.querySelector('.track');
    const hitbox = slider.shadowRoot.querySelector('.track-hitbox');
    mockRect(track, { left: 100, top: 10, width: 200, height: 6 });

    const inputs = [];
    const changes = [];
    slider.addEventListener('fzl-input', (e) => inputs.push(e.detail));
    slider.addEventListener('fzl-change', (e) => changes.push(e.detail));

    hitbox.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 200, clientY: 13, pointerId: 1 })
    );
    await slider.updateComplete;
    expect(slider.value).toBe(50);
    expect(inputs.length).toBe(1);
    expect(inputs[0]).toMatchObject({ value: 50, previousValue: 20, source: 'pointer' });
    expect(changes.length).toBe(0);

    hitbox.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 260, clientY: 13, pointerId: 1 })
    );
    await slider.updateComplete;
    expect(slider.value).toBe(80);
    expect(inputs.length).toBe(2);
    expect(changes.length).toBe(0);

    hitbox.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, clientX: 260, clientY: 13, pointerId: 1 })
    );
    await slider.updateComplete;
    expect(changes.length).toBe(1);
    expect(changes[0]).toMatchObject({ value: 80, previousValue: 20, source: 'pointer' });
  });

  it('commits fzl-change continuously during drag when intermediate-changes is true without duplicate on pointerup', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="10" value="10" intermediate-changes></fzl-slider>`);
    await slider.updateComplete;

    const track = slider.shadowRoot.querySelector('.track');
    const hitbox = slider.shadowRoot.querySelector('.track-hitbox');
    mockRect(track, { left: 0, top: 0, width: 100, height: 6 });

    const changes = [];
    slider.addEventListener('fzl-change', (e) => changes.push(e.detail.value));

    hitbox.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 30, pointerId: 2 }));
    hitbox.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 70, pointerId: 2 }));
    hitbox.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 70, pointerId: 2 }));
    await slider.updateComplete;

    expect(changes).toEqual([30, 70]);
  });

  it('ignores track clicks outside the thumb when click-select="false" while still dragging from thumb', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="10" value="20"></fzl-slider>`);
    slider.clickSelect = false;
    await slider.updateComplete;

    const track = slider.shadowRoot.querySelector('.track');
    const hitbox = slider.shadowRoot.querySelector('.track-hitbox');
    const thumb = slider.shadowRoot.querySelector('.thumb');
    mockRect(track, { left: 0, top: 0, width: 100, height: 6 });

    hitbox.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 80, pointerId: 1 }));
    await slider.updateComplete;
    expect(slider.value).toBe(20);

    thumb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0, clientX: 70, pointerId: 3 }));
    hitbox.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 70, pointerId: 3 }));
    await slider.updateComplete;
    expect(slider.value).toBe(70);
  });

  it('handles keyboard navigation in LTR, RTL, and vertical orientations', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="5" page-increment="20" value="50"></fzl-slider>`);
    await slider.updateComplete;

    const thumb = slider.shadowRoot.querySelector('.thumb');
    const keyEvents = [];
    slider.addEventListener('fzl-change', (e) => keyEvents.push(e.detail));

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(slider.value).toBe(55);

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(slider.value).toBe(50);

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
    expect(slider.value).toBe(70);

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
    expect(slider.value).toBe(50);

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(slider.value).toBe(100);

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(slider.value).toBe(0);
    expect(keyEvents[0].source).toBe('keyboard');

    // RTL flips horizontal arrows
    slider.setAttribute('dir', 'rtl');
    slider.value = 50;
    await slider.updateComplete;
    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(slider.value).toBe(55);
    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(slider.value).toBe(50);

    // Vertical orientation + vertical pointer mapping
    slider.removeAttribute('dir');
    slider.orientation = 'vertical';
    await slider.updateComplete;
    expect(thumb.getAttribute('aria-orientation')).toBe('vertical');

    const track = slider.shadowRoot.querySelector('.track');
    const hitbox = slider.shadowRoot.querySelector('.track-hitbox');
    mockRect(track, { left: 20, top: 10, width: 6, height: 200, bottom: 210 });
    hitbox.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 23, clientY: 60, pointerId: 4 }));
    hitbox.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 23, clientY: 60, pointerId: 4 }));
    await slider.updateComplete;
    expect(slider.value).toBe(75);
  });

  it('supports show-buttons typematic stepping, boundary disabling, and dynamic toggling', async () => {
    const slider = mount(`<fzl-slider min="10" max="20" step="5" value="15" show-buttons></fzl-slider>`);
    await slider.updateComplete;

    const decBtn = slider.shadowRoot.querySelector('.step-dec');
    const incBtn = slider.shadowRoot.querySelector('.step-inc');
    expect(decBtn).not.toBeNull();
    expect(incBtn).not.toBeNull();
    expect(decBtn.getAttribute('tabindex')).toBe('-1');

    incBtn.click();
    await slider.updateComplete;
    expect(slider.value).toBe(20);
    expect(incBtn.disabled).toBe(true);

    decBtn.click();
    decBtn.click();
    await slider.updateComplete;
    expect(slider.value).toBe(10);
    expect(decBtn.disabled).toBe(true);

    // Typematic hold test with fake timers and no double-step when browser click follows pointerdown
    vi.useFakeTimers();
    slider.min = 0;
    slider.max = 100;
    slider.step = 5;
    slider.value = 20;
    await slider.updateComplete;

    incBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(slider.value).toBe(25);
    await vi.advanceTimersByTimeAsync(405);
    expect(slider.value).toBe(30);
    incBtn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    incBtn.click(); // browser trailing click should be suppressed
    expect(slider.value).toBe(30);
    vi.useRealTimers();

    // Dynamic toggling of show-buttons
    slider.showButtons = false;
    await slider.updateComplete;
    expect(slider.shadowRoot.querySelector('.step-dec')).toBeNull();

    slider.showButtons = true;
    await slider.updateComplete;
    slider.shadowRoot.querySelector('.step-inc').click();
    await slider.updateComplete;
    expect(slider.value).toBe(35);
  });

  it('renders graduated ticks and clickable tick labels', async () => {
    const slider = mount(`
      <fzl-slider
        min="5"
        max="80"
        step="5"
        value="35"
        show-ticks
        tick-labels="5%, 25%, 50%, 80%"
      ></fzl-slider>
    `);
    await slider.updateComplete;

    expect(slider.shadowRoot.querySelectorAll('.tick').length).toBe(16);
    const labels = slider.shadowRoot.querySelectorAll('.tick-label');
    expect(labels.length).toBe(4);
    expect(labels[0].textContent.trim()).toBe('5%');
    expect(labels[3].textContent.trim()).toBe('80%');

    // Clicking the last label jumps to max (80)
    labels[3].click();
    await slider.updateComplete;
    expect(slider.value).toBe(80);

    // Explicit tick-count overrides auto tick count
    slider.tickCount = 5;
    await slider.updateComplete;
    expect(slider.shadowRoot.querySelectorAll('.tick').length).toBe(5);
  });

  it('respects disabled and readonly states while preserving readonly focusability', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="10" value="40" show-buttons readonly></fzl-slider>`);
    await slider.updateComplete;

    const thumb = slider.shadowRoot.querySelector('.thumb');
    expect(thumb.getAttribute('tabindex')).toBe('0');
    expect(thumb.getAttribute('aria-readonly')).toBe('true');

    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    slider.stepUp();
    await slider.updateComplete;
    expect(slider.value).toBe(40);

    slider.readonly = false;
    slider.disabled = true;
    await slider.updateComplete;
    expect(thumb.getAttribute('tabindex')).toBe('-1');
    expect(thumb.getAttribute('aria-disabled')).toBe('true');
    slider.stepDown();
    expect(slider.value).toBe(40);
  });

  it('participates in <fzl-form> serialization, validation, dirty tracking, reset, submit, and FACE callbacks', async () => {
    const form = mount(`
      <fzl-form name="layer-settings">
        <fzl-slider name="opacidade" label="Opacidade" min="5" max="80" step="5" value="35" required></fzl-slider>
      </fzl-form>
    `);
    const slider = form.querySelector('fzl-slider');
    await slider.updateComplete;
    await form.updateComplete;

    expect(form.getValues()).toEqual({ opacidade: 35 });

    form.setValues({ opacidade: 65 });
    await slider.updateComplete;
    expect(slider.value).toBe(65);
    expect(form.getValues()).toEqual({ opacidade: 65 });
    expect(form.isDirty()).toBe(true);
    expect(form.validate()).toBe(true);

    let submitted = null;
    form.addEventListener('fzl-submit', (e) => {
      submitted = e.detail;
    });
    form.shadowRoot.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(submitted).toEqual({ opacidade: 65 });

    form.reset();
    await slider.updateComplete;
    expect(slider.value).toBe(35);

    // FACE lifecycle hooks
    slider.formDisabledCallback(true);
    expect(slider.disabled).toBe(true);
    slider.formDisabledCallback(false);
    expect(slider.disabled).toBe(false);
    slider.value = 70;
    slider.formResetCallback();
    expect(slider.value).toBe(35);

    // Out-of-range synchronous validation triggers accessible alert
    slider.value = Number.NaN;
    slider.required = true;
    expect(slider.validate()).toBe(false);
    await slider.updateComplete;
    expect(slider.invalid).toBe(true);
    expect(slider.shadowRoot.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('reacts to locale changes via FzlLocaleController and renders proper ARIA attributes without empty bindings', async () => {
    const slider = mount(`<fzl-slider min="0" max="100" step="0.5" value="12.5" show-buttons></fzl-slider>`);
    await slider.updateComplete;

    const thumb = slider.shadowRoot.querySelector('.thumb');
    expect(thumb.getAttribute('aria-label')).toBe('Controle deslizante');
    expect(thumb.hasAttribute('aria-labelledby')).toBe(false);
    expect(thumb.hasAttribute('aria-describedby')).toBe(false);

    document.documentElement.setAttribute('lang', 'en-US');
    window.dispatchEvent(new CustomEvent('fzl:locale-change', { detail: { locale: 'en-US' } }));
    await slider.updateComplete;

    expect(thumb.getAttribute('aria-label')).toBe('Slider');
    expect(slider.shadowRoot.querySelector('.step-dec').getAttribute('aria-label')).toBe('Decrease value');
    expect(slider.shadowRoot.querySelector('.value-display').textContent.trim()).toBe('12.5');

    document.documentElement.setAttribute('lang', 'es-ES');
    window.dispatchEvent(new CustomEvent('fzl:locale-change', { detail: { locale: 'es-ES' } }));
    await slider.updateComplete;

    expect(thumb.getAttribute('aria-label')).toBe('Control deslizante');
    expect(slider.shadowRoot.querySelector('.step-inc').getAttribute('aria-label')).toBe('Aumentar valor');

    // Adding a visible label switches from aria-label to aria-labelledby
    slider.label = 'Ganho';
    await slider.updateComplete;
    expect(thumb.hasAttribute('aria-label')).toBe(false);
    expect(thumb.getAttribute('aria-labelledby')).toContain('fzl_slider_lbl_');
  });
});
