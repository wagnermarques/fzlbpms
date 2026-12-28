import { describe, expect, it, vi } from 'vitest'
import { createInstallService, isIosSafari, isStandaloneMode } from './install-service.js'

function memoryStorage() {
  const data = {}
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v)
    },
    removeItem: (k) => {
      delete data[k]
    },
  }
}

function fakeWindow({ standalone = false } = {}) {
  const target = new EventTarget()
  const mediaListeners = new Set()
  return {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
    matchMedia: vi.fn((query) => ({
      matches: standalone && query.includes('standalone'),
      addEventListener: (_type, fn) => mediaListeners.add(fn),
      removeEventListener: (_type, fn) => mediaListeners.delete(fn),
      triggerChange: (matches) => mediaListeners.forEach((fn) => fn({ matches })),
    })),
  }
}

function makeBeforeInstallEvent({ outcome = 'accepted' } = {}) {
  let prevented = false
  return {
    prevented: () => prevented,
    preventDefault: vi.fn(() => {
      prevented = true
    }),
    prompt: vi.fn(async () => {}),
    userChoice: Promise.resolve({ outcome }),
  }
}

describe('install-service', () => {
  it('inicia habilitado por padrão (opt-out) e captura beforeinstallprompt antes do banner montar', async () => {
    const win = fakeWindow()
    const storage = memoryStorage()
    const service = createInstallService({ win, nav: { userAgent: 'Chrome' }, storage, now: () => 1_000_000 })

    expect(service.isEnabled()).toBe(true)
    expect(service.shouldShowPrompt()).toBe(false)

    const onEvent = vi.fn()
    service.onEvent(onEvent)

    const bip = makeBeforeInstallEvent({ outcome: 'accepted' })
    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), bip))

    expect(bip.preventDefault).toHaveBeenCalledTimes(1)
    expect(service.getState()).toMatchObject({
      enabled: true,
      installed: false,
      canPrompt: true,
      shouldShowPrompt: true,
      showInDrawer: true,
      mode: 'native',
    })
    expect(onEvent).toHaveBeenCalledWith({ type: 'install-available', mode: 'native' })

    const res = await service.promptInstall()
    expect(res).toEqual({ outcome: 'accepted' })
    expect(bip.prompt).toHaveBeenCalledTimes(1)
    expect(onEvent).toHaveBeenCalledWith({ type: 'install-accepted' })
    expect(service.canPrompt()).toBe(false)
    expect(service.shouldShowPrompt()).toBe(false)

    service.destroy()
  })

  it('persiste dispensa pelo prazo configurado (dismissDays) e respeita expiração', () => {
    const win = fakeWindow()
    const storage = memoryStorage()
    let clock = 10_000_000
    const service = createInstallService({ win, nav: { userAgent: 'Chrome' }, storage, now: () => clock })
    service.use({ dismissDays: 7 })

    const bip = makeBeforeInstallEvent()
    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), bip))
    expect(service.shouldShowPrompt()).toBe(true)

    const events = vi.fn()
    service.onEvent(events)
    service.dismiss()

    expect(service.getState().dismissed).toBe(true)
    expect(service.shouldShowPrompt()).toBe(false)
    // Mesmo dispensado do banner automático, a opção manual no drawer continua disponível enquanto canPrompt for true.
    expect(service.getState().showInDrawer).toBe(true)
    expect(events).toHaveBeenCalledWith({ type: 'install-dismissed', source: 'banner' })

    // 6 dias depois ainda está dispensado
    clock += 6 * 24 * 60 * 60 * 1000
    expect(service.shouldShowPrompt()).toBe(false)

    // 8 dias depois (após expiração de 7 dias), volta a poder exibir o banner
    clock += 2 * 24 * 60 * 60 * 1000
    service.use({ dismissDays: 7 }) // garante estado reavaliado se outro prompt existir
    // resetDismissal no session/reabertura limpa flag da sessão em uma nova abertura
    const reopened = createInstallService({ win, nav: { userAgent: 'Chrome' }, storage, now: () => clock })
    reopened.use({ dismissDays: 7 })
    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), makeBeforeInstallEvent()))
    expect(reopened.shouldShowPrompt()).toBe(true)

    reopened.destroy()
    service.destroy()
  })

  it('marca o app como instalado ao receber appinstalled ou em modo standalone', () => {
    const win = fakeWindow({ standalone: false })
    const storage = memoryStorage()
    const service = createInstallService({ win, nav: { userAgent: 'Chrome' }, storage })

    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), makeBeforeInstallEvent()))
    expect(service.shouldShowPrompt()).toBe(true)

    const onEvent = vi.fn()
    service.onEvent(onEvent)
    win.dispatchEvent(new Event('appinstalled'))

    expect(service.isInstalled()).toBe(true)
    expect(service.shouldShowPrompt()).toBe(false)
    expect(service.getState().showInDrawer).toBe(false)
    expect(onEvent).toHaveBeenCalledWith({ type: 'installed' })

    const standaloneWin = fakeWindow({ standalone: true })
    const standaloneService = createInstallService({ win: standaloneWin, nav: { userAgent: 'Chrome' }, storage })
    expect(standaloneService.isInstalled()).toBe(true)
    expect(isStandaloneMode(standaloneWin, { standalone: false })).toBe(true)
    expect(isStandaloneMode(win, { standalone: true })).toBe(true)

    service.destroy()
    standaloneService.destroy()
  })

  it('oferece instruções para Safari no iOS por padrão e permite desabilitar só iosHint', () => {
    const iosNav = {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
    }
    const chromeIosNav = {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/120.0.0.0 Mobile/15E148 Safari/604.1',
    }
    expect(isIosSafari(iosNav)).toBe(true)
    expect(isIosSafari(chromeIosNav)).toBe(false)

    const win = fakeWindow()
    const service = createInstallService({ win, nav: iosNav, storage: memoryStorage() })
    expect(service.getState()).toMatchObject({
      enabled: true,
      canShowIosHint: true,
      shouldShowPrompt: true,
      mode: 'ios',
    })

    service.use({ iosHint: false })
    expect(service.getState()).toMatchObject({
      enabled: true,
      canShowIosHint: false,
      shouldShowPrompt: false,
      mode: 'none',
    })

    service.destroy()
  })

  it('permite opt-out completo via use(false) ou use({ enabled: false }) sem capturar eventos nem exibir banner', async () => {
    const win = fakeWindow()
    const storage = memoryStorage()
    const service = createInstallService({ win, nav: { userAgent: 'Chrome' }, storage })

    service.use(false)
    expect(service.isEnabled()).toBe(false)

    const bip = makeBeforeInstallEvent()
    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), bip))

    expect(bip.preventDefault).not.toHaveBeenCalled()
    expect(service.getState()).toMatchObject({
      enabled: false,
      canPrompt: false,
      canShowIosHint: false,
      shouldShowPrompt: false,
      showInDrawer: false,
      mode: 'none',
    })
    expect(await service.promptInstall()).toEqual({ outcome: 'unavailable' })

    service.use({ enabled: false })
    expect(service.isEnabled()).toBe(false)
    service.destroy()
  })
})
