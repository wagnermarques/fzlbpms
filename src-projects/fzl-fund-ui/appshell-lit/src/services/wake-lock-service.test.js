import { describe, expect, it, vi } from 'vitest'
import { createWakeLockService } from './wake-lock-service.js'

const PREF_KEY = `${__APP_STORAGE_PREFIX__}:wakelock:enabled`

function createFakeBrowser({
  hasWakeLock = true,
  visibilityState = 'visible',
  requestRejectsWith = null,
} = {}) {
  const data = {}
  const docTarget = new EventTarget()
  const doc = {
    visibilityState,
    addEventListener: vi.fn(docTarget.addEventListener.bind(docTarget)),
    removeEventListener: vi.fn(docTarget.removeEventListener.bind(docTarget)),
    dispatchVisibility(nextState) {
      doc.visibilityState = nextState
      docTarget.dispatchEvent(new Event('visibilitychange'))
    },
    dispatchPointerDown() {
      docTarget.dispatchEvent(new Event('pointerdown'))
    },
  }

  const sentinels = []
  let shouldReject = requestRejectsWith

  function makeSentinel() {
    const target = new EventTarget()
    const s = {
      type: 'screen',
      released: false,
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      release: vi.fn(async () => {
        if (s.released) return
        s.released = true
        target.dispatchEvent(new Event('release'))
      }),
      simulateSystemRelease() {
        if (s.released) return
        s.released = true
        target.dispatchEvent(new Event('release'))
      },
    }
    sentinels.push(s)
    return s
  }

  const wakeLock = hasWakeLock
    ? {
        request: vi.fn(async (type) => {
          if (type !== 'screen') throw new Error(`unexpected type: ${type}`)
          if (shouldReject) throw shouldReject
          return makeSentinel()
        }),
      }
    : undefined

  const nav = wakeLock ? { wakeLock } : {}

  const storage = {
    data,
    getItem: vi.fn((k) => (k in data ? data[k] : null)),
    setItem: vi.fn((k, v) => {
      data[k] = String(v)
    }),
    removeItem: vi.fn((k) => {
      delete data[k]
    }),
  }

  return {
    doc,
    nav,
    storage: () => storage,
    storageObj: storage,
    sentinels,
    setReject(err) {
      shouldReject = err
    },
  }
}

describe('createWakeLockService', () => {
  it('detecta suporte a navigator.wakeLock corretamente', () => {
    const supported = createFakeBrowser({ hasWakeLock: true })
    const unsupported = createFakeBrowser({ hasWakeLock: false })
    expect(createWakeLockService(supported).isSupported()).toBe(true)
    expect(createWakeLockService(unsupported).isSupported()).toBe(false)
  })

  it('ativa automaticamente no use({ enabled: true, defaultActive: true }) quando visível', async () => {
    const env = createFakeBrowser()
    const service = createWakeLockService(env)
    const events = []
    service.subscribe((ev) => events.push(ev))

    const acquired = await service.use({ enabled: true, defaultActive: true })

    expect(acquired).toBe(true)
    expect(env.nav.wakeLock.request).toHaveBeenCalledWith('screen')
    expect(service.isConfigured()).toBe(true)
    expect(service.isEnabled()).toBe(true)
    expect(service.isDesired()).toBe(true)
    expect(service.isActive()).toBe(true)
    expect(events).toEqual([{ type: 'acquired' }])
  })

  it('não solicita bloqueio quando desabilitado na configuração do app', async () => {
    const env = createFakeBrowser()
    const service = createWakeLockService(env)

    await service.use({ enabled: false, defaultActive: false })

    expect(service.isConfigured()).toBe(false)
    expect(service.isEnabled()).toBe(false)
    expect(service.isActive()).toBe(false)
    expect(env.nav.wakeLock.request).not.toHaveBeenCalled()
  })

  it('reativa automaticamente via visibilitychange quando o SO libera em segundo plano', async () => {
    const env = createFakeBrowser()
    const service = createFakeLock(env)
    const events = []
    service.subscribe((ev) => events.push(ev))

    await service.use({ enabled: true, defaultActive: true })
    expect(env.sentinels).toHaveLength(1)

    // Usuário minimiza o PWA -> SO libera o sentinel
    env.doc.visibilityState = 'hidden'
    env.sentinels[0].simulateSystemRelease()
    expect(service.isActive()).toBe(false)
    expect(service.isDesired()).toBe(true)

    // Usuário volta ao PWA -> visibilitychange 'visible' reativa
    env.doc.dispatchVisibility('visible')
    await vi.waitFor(() => {
      expect(env.sentinels).toHaveLength(2)
    })
    expect(service.isActive()).toBe(true)
    expect(events).toEqual([
      { type: 'acquired' },
      { type: 'released', reason: 'system' },
      { type: 'acquired' },
    ])
  })

  it('liberação manual via release() impede reativação em visibilitychange até novo request()', async () => {
    const env = createFakeBrowser()
    const service = createWakeLockService(env)
    const events = []
    service.subscribe((ev) => events.push(ev))

    await service.use({ enabled: true, defaultActive: true })
    await service.release()

    expect(env.sentinels[0].release).toHaveBeenCalledTimes(1)
    expect(service.isActive()).toBe(false)
    expect(service.isDesired()).toBe(false)

    // Mesmo mudando visibilidade, não deve reativar após release() manual
    env.doc.dispatchVisibility('hidden')
    env.doc.dispatchVisibility('visible')
    await Promise.resolve()
    expect(env.nav.wakeLock.request).toHaveBeenCalledTimes(1)

    // Novo request() reativa normalmente
    expect(await service.request()).toBe(true)
    expect(service.isActive()).toBe(true)
    expect(events).toEqual([
      { type: 'acquired' },
      { type: 'released', reason: 'manual' },
      { type: 'acquired' },
    ])
  })

  it('persiste preferência com disable(), enable() e restaura com reset()', async () => {
    const env = createFakeBrowser()
    const service = createWakeLockService(env)
    await service.use({ enabled: true, defaultActive: true })

    await service.disable()
    expect(env.storageObj.data[PREF_KEY]).toBe('false')
    expect(service.isEnabled()).toBe(false)
    expect(service.isActive()).toBe(false)

    // Nova inicialização respeita preferência desligada salva no aparelho
    const secondService = createWakeLockService(env)
    await secondService.use({ enabled: true, defaultActive: true })
    expect(secondService.isEnabled()).toBe(false)
    expect(secondService.isActive()).toBe(false)

    await secondService.enable()
    expect(env.storageObj.data[PREF_KEY]).toBe('true')
    expect(secondService.isEnabled()).toBe(true)
    expect(secondService.isActive()).toBe(true)

    await secondService.disable()
    await secondService.reset()
    expect(PREF_KEY in env.storageObj.data).toBe(false)
    expect(secondService.isEnabled()).toBe(true)
    expect(secondService.isActive()).toBe(true)
  })

  it('trata recusa do sistema (ex.: bateria baixa / economia) sem erro não tratado e tenta novamente na interação', async () => {
    const err = new Error('Battery saver active')
    err.name = 'NotAllowedError'
    const env = createFakeBrowser({ requestRejectsWith: err })
    const service = createWakeLockService(env)
    const events = []
    service.subscribe((ev) => events.push(ev))

    const ok = await service.use({ enabled: true, defaultActive: true })

    expect(ok).toBe(false)
    expect(service.isActive()).toBe(false)
    expect(service.isDesired()).toBe(true)
    expect(service.lastError()).toEqual({ name: 'NotAllowedError', message: 'Battery saver active' })
    expect(events).toEqual([
      { type: 'error', error: { name: 'NotAllowedError', message: 'Battery saver active' } },
    ])

    // Modo economia desativado; interação do usuário dispara nova tentativa automática
    env.setReject(null)
    env.doc.dispatchPointerDown()
    await vi.waitFor(() => {
      expect(service.isActive()).toBe(true)
    })
    expect(service.lastError()).toBeNull()
  })

  it('cancela bloqueio em andamento se release() for chamado antes de navigator.wakeLock.request resolver', async () => {
    const env = createFakeBrowser()
    let resolvePending
    const pendingRelease = vi.fn(async () => {})
    env.nav.wakeLock.request = vi.fn(
      () =>
        new Promise((resolve) => {
          resolvePending = resolve
        }),
    )

    const service = createWakeLockService(env)
    await service.use({ enabled: false, defaultActive: true })

    const reqPromise = service.request()
    await service.release()
    resolvePending({
      released: false,
      addEventListener: vi.fn(),
      release: pendingRelease,
    })

    expect(await reqPromise).toBe(false)
    expect(pendingRelease).toHaveBeenCalledTimes(1)
    expect(service.isActive()).toBe(false)
    expect(service.isDesired()).toBe(false)
  })
})

function createFakeLock(env) {
  return createWakeLockService(env)
}
