// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { i18nService } from '../services/i18n-service.js'
import './install-prompt-banner.js'

describe('InstallPromptBanner (<install-prompt-banner>)', () => {
  let el

  afterEach(async () => {
    el?.remove()
    el = null
    await i18nService.setLocale('pt-BR')
  })

  it('renderiza prompt nativo com nome do app, ação de instalar e dispensa', async () => {
    const fakeService = {
      promptInstall: vi.fn(async () => ({ outcome: 'accepted' })),
      dismiss: vi.fn(),
    }

    el = document.createElement('install-prompt-banner')
    el.appName = 'Gestor FZL'
    el.mode = 'native'
    el.service = fakeService
    document.body.appendChild(el)
    await el.updateComplete

    const region = el.shadowRoot.querySelector('[role="region"]')
    expect(region).not.toBeNull()
    expect(el.shadowRoot.textContent).toContain('Instalar Gestor FZL')

    const acceptSpy = vi.fn()
    const dismissSpy = vi.fn()
    el.addEventListener('install-accept', acceptSpy)
    el.addEventListener('install-dismiss', dismissSpy)

    const installBtn = el.shadowRoot.querySelector('md-filled-button')
    const dismissBtn = el.shadowRoot.querySelector('md-text-button')
    expect(installBtn.textContent).toContain('Instalar')
    expect(dismissBtn.textContent).toContain('Agora não')

    installBtn.click()
    await Promise.resolve()
    expect(fakeService.promptInstall).toHaveBeenCalledTimes(1)
    expect(acceptSpy).toHaveBeenCalledTimes(1)

    dismissBtn.click()
    expect(fakeService.dismiss).toHaveBeenCalledTimes(1)
    expect(dismissSpy).toHaveBeenCalledTimes(1)
  })

  it('renderiza instruções de Safari no iOS em mode="ios" e reage à troca de idioma', async () => {
    const fakeService = {
      promptInstall: vi.fn(),
      dismiss: vi.fn(),
    }

    await i18nService.setLocale('en-US')
    el = document.createElement('install-prompt-banner')
    el.appName = 'CAQDAS App'
    el.mode = 'ios'
    el.service = fakeService
    document.body.appendChild(el)
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Install CAQDAS App')
    expect(el.shadowRoot.textContent).toContain('Add to Home Screen')
    const ackBtn = el.shadowRoot.querySelector('md-filled-button')
    expect(ackBtn.textContent).toContain('Got it')
    expect(el.shadowRoot.querySelector('md-text-button')).toBeNull()

    ackBtn.click()
    expect(fakeService.dismiss).toHaveBeenCalledTimes(1)
  })
})
