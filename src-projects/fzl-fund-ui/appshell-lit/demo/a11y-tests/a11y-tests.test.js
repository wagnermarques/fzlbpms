// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import './a11y-overview-view.js'
import './a11y-structure-view.js'
import './a11y-forms-media-view.js'
import './a11y-keyboard-focus-view.js'
import './a11y-aria-live-view.js'
import './a11y-reflow-spacing-view.js'

describe('ARC Toolkit Accessibility Test Views', () => {
  it('instantiates and renders <a11y-overview-view>', async () => {
    const el = document.createElement('a11y-overview-view')
    document.body.appendChild(el)
    await el.updateComplete

    expect(el.shadowRoot).toBeTruthy()
    expect(el.shadowRoot.querySelector('h1').textContent).toContain('Centro de Testes de Acessibilidade Digital')
    expect(el.shadowRoot.querySelectorAll('.suite-card').length).toBe(5)
    expect(el.shadowRoot.querySelector('table.matrix-table')).toBeTruthy()
    el.remove()
  })

  it('instantiates and renders <a11y-structure-view> with semantic headings, landmarks and tables', async () => {
    const el = document.createElement('a11y-structure-view')
    document.body.appendChild(el)
    await el.updateComplete

    const shadow = el.shadowRoot
    expect(shadow).toBeTruthy()
    expect(shadow.querySelector('h1').textContent).toContain('Testes de Estrutura & Semântica')
    expect(shadow.querySelectorAll('h2').length).toBeGreaterThanOrEqual(4)
    expect(shadow.querySelector('[role="banner"]')).toBeTruthy()
    expect(shadow.querySelector('[role="navigation"]')).toBeTruthy()
    expect(shadow.querySelector('[role="complementary"]')).toBeTruthy()
    expect(shadow.querySelector('[role="contentinfo"]')).toBeTruthy()
    expect(shadow.querySelector('table.structure-demo-table')).toBeTruthy()
    expect(shadow.querySelector('th[scope="col"]')).toBeTruthy()
    expect(shadow.querySelector('th[scope="row"]')).toBeTruthy()
    expect(shadow.querySelector('span[lang="en"]')).toBeTruthy()
    expect(shadow.querySelector('iframe[title]')).toBeTruthy()
    el.remove()
  })

  it('instantiates and renders <a11y-forms-media-view> with accessible inputs, labels, fieldsets and media', async () => {
    const el = document.createElement('a11y-forms-media-view')
    document.body.appendChild(el)
    await el.updateComplete

    const shadow = el.shadowRoot
    expect(shadow).toBeTruthy()
    expect(shadow.querySelector('form')).toBeTruthy()
    expect(shadow.querySelector('label[for="investor-name"]')).toBeTruthy()
    expect(shadow.querySelector('input#investor-name[aria-required="true"]')).toBeTruthy()
    expect(shadow.querySelector('input#investor-email[aria-invalid]')).toBeTruthy()
    expect(shadow.querySelector('fieldset legend')).toBeTruthy()
    expect(shadow.querySelector('svg[role="img"]')).toBeTruthy()
    expect(shadow.querySelector('svg title')).toBeTruthy()
    expect(shadow.querySelector('audio[controls]')).toBeTruthy()
    expect(shadow.querySelector('details summary')).toBeTruthy()
    el.remove()
  })

  it('instantiates and renders <a11y-keyboard-focus-view> with skip link, buttons, tabindex and focus targets', async () => {
    const el = document.createElement('a11y-keyboard-focus-view')
    document.body.appendChild(el)
    await el.updateComplete

    const shadow = el.shadowRoot
    expect(shadow).toBeTruthy()
    expect(shadow.querySelector('a.skip-link')).toBeTruthy()
    expect(shadow.querySelector('button.btn-focus-target')).toBeTruthy()
    expect(shadow.querySelector('fzl-lit-button')).toBeTruthy()
    expect(shadow.querySelector('[role="button"][tabindex="0"]')).toBeTruthy()
    expect(shadow.querySelector('a.accessible-link')).toBeTruthy()
    el.remove()
  })

  it('instantiates and renders <a11y-aria-live-view> with live regions and ARIA UI patterns', async () => {
    const el = document.createElement('a11y-aria-live-view')
    document.body.appendChild(el)
    await el.updateComplete

    const shadow = el.shadowRoot
    expect(shadow).toBeTruthy()
    expect(shadow.querySelector('[role="status"][aria-live="polite"]')).toBeTruthy()
    expect(shadow.querySelector('[role="alert"][aria-live="assertive"]')).toBeTruthy()
    expect(shadow.querySelector('[role="tablist"]')).toBeTruthy()
    expect(shadow.querySelectorAll('[role="tab"]').length).toBe(2)
    expect(shadow.querySelector('[role="tabpanel"]')).toBeTruthy()
    expect(shadow.querySelector('.accordion-header[aria-expanded]')).toBeTruthy()
    el.remove()
  })

  it('instantiates and renders <a11y-reflow-spacing-view> with text spacing controls and reflow container', async () => {
    const el = document.createElement('a11y-reflow-spacing-view')
    document.body.appendChild(el)
    await el.updateComplete

    const shadow = el.shadowRoot
    expect(shadow).toBeTruthy()
    expect(shadow.querySelector('.reflow-container')).toBeTruthy()
    expect(shadow.querySelector('.contrast-swatch-grid')).toBeTruthy()
    expect(shadow.querySelectorAll('.contrast-swatch').length).toBe(4)

    // Testa acionamento de Text Spacing WCAG 1.4.12
    const toggleBtn = shadow.querySelector('button.action-btn')
    expect(toggleBtn).toBeTruthy()
    toggleBtn.click()
    await el.updateComplete
    expect(shadow.querySelector('.wcag-text-spacing-applied')).toBeTruthy()
    el.remove()
  })
})
