import { describe, expect, it, vi } from 'vitest'
import { createWebRtcService } from './webrtc-service.js'

function createFakeEnv({ hasRtc = true, hasMedia = true, hasDisplay = true, wakeActive = false } = {}) {
  const docTarget = new EventTarget()
  const doc = {
    addEventListener: vi.fn(docTarget.addEventListener.bind(docTarget)),
    removeEventListener: vi.fn(docTarget.removeEventListener.bind(docTarget)),
    dispatch(name, detail, target = {}) {
      const ev = new CustomEvent(name, { detail })
      Object.defineProperty(ev, 'target', { value: target })
      docTarget.dispatchEvent(ev)
    },
  }

  class FakePeerConnection {
    createDataChannel() {
      return {}
    }
  }

  const win = hasRtc ? { RTCPeerConnection: FakePeerConnection } : {}
  const nav = hasMedia
    ? {
        mediaDevices: {
          getUserMedia: vi.fn(),
          ...(hasDisplay ? { getDisplayMedia: vi.fn() } : {}),
        },
      }
    : {}

  let active = wakeActive
  const wakeLock = {
    isActive: vi.fn(() => active),
    isDesired: vi.fn(() => wakeActive),
    isEnabled: vi.fn(() => wakeActive),
    request: vi.fn(async () => {
      active = true
      return true
    }),
    release: vi.fn(async () => {
      active = false
    }),
  }

  const networkListeners = new Set()
  const network = {
    subscribe: vi.fn((fn) => {
      networkListeners.add(fn)
      return () => networkListeners.delete(fn)
    }),
    emitChange(change) {
      networkListeners.forEach((fn) => fn({ online: true, kind: 'wifi', change }))
    },
  }

  const data = {}
  const storage = {
    getItem: vi.fn((k) => (k in data ? data[k] : null)),
    setItem: vi.fn((k, v) => {
      data[k] = String(v)
    }),
    removeItem: vi.fn((k) => {
      delete data[k]
    }),
  }

  const backendGet = vi.fn(async () => ({ iceServers: [{ urls: 'turn:turn.test:3478', username: 'u', credential: 'c' }] }))
  const backendClient = vi.fn(() => ({ get: backendGet }))

  return { win, nav, doc, wakeLock, network, storage: () => storage, backendClient, backendGet }
}

describe('createWebRtcService (opt-in)', () => {
  it('detecta suporte às APIs WebRTC do navegador', () => {
    const supported = createFakeEnv()
    const unsupported = createFakeEnv({ hasRtc: false, hasMedia: false })
    expect(createWebRtcService(supported).isSupported()).toBe(true)
    expect(createWebRtcService(supported).isMediaSupported()).toBe(true)
    expect(createWebRtcService(supported).isScreenShareSupported()).toBe(true)
    expect(createWebRtcService(supported).isDataChannelSupported()).toBe(true)

    expect(createWebRtcService(unsupported).isSupported()).toBe(false)
    expect(createWebRtcService(unsupported).isMediaSupported()).toBe(false)
    expect(createWebRtcService(unsupported).isDataChannelSupported()).toBe(false)
  })

  it('fica inativo e não anexa listeners no DOM quando opt-out / enabled=false', () => {
    const env = createFakeEnv()
    const service = createWebRtcService(env)

    service.use({ enabled: false })
    expect(service.isConfigured()).toBe(false)
    expect(env.doc.addEventListener).not.toHaveBeenCalled()

    service.use({ enabled: true, keepAwakeDuringCall: true })
    expect(service.isConfigured()).toBe(true)
    expect(env.doc.addEventListener).toHaveBeenCalled()

    service.use({ enabled: false })
    expect(service.isConfigured()).toBe(false)
    expect(env.doc.removeEventListener).toHaveBeenCalled()
  })

  it('ativa wake lock temporário e restartIce durante chamadas ativas', async () => {
    const env = createFakeEnv({ wakeActive: false })
    const service = createWebRtcService(env)
    const events = []
    service.subscribe((ev) => events.push(ev))
    service.use({ enabled: true, keepAwakeDuringCall: true })

    const controller = { restartIce: vi.fn(), subscribe: vi.fn(() => () => {}), connectionState: 'idle' }
    env.doc.dispatch('fzl-webrtc-call-start', { roomId: 'sala-1', mode: 'manual' }, { controller })

    expect(env.wakeLock.request).toHaveBeenCalledTimes(1)
    env.network.emitChange('online')
    expect(controller.restartIce).toHaveBeenCalledTimes(1)

    env.doc.dispatch('fzl-webrtc-call-end', { roomId: 'sala-1', reason: 'remote' }, { controller })
    await Promise.resolve()
    expect(env.wakeLock.release).toHaveBeenCalledTimes(1)
    expect(events.map((e) => e.type)).toEqual(['call-started', 'call-ended'])
  })

  it('resolveIceServers mescla credenciais efêmeras do backend TURN com fallback para STUN', async () => {
    const env = createFakeEnv()
    const service = createWebRtcService(env)
    service.use({
      enabled: true,
      iceServers: ['stun:stun.l.google.com:19302'],
      turnBackend: 'api',
      turnPath: '/webrtc/turn',
    })

    const servers = await service.resolveIceServers()
    expect(env.backendClient).toHaveBeenCalledWith('api')
    expect(env.backendGet).toHaveBeenCalledWith('/webrtc/turn')
    expect(servers).toEqual([
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'turn:turn.test:3478', username: 'u', credential: 'c' },
    ])

    env.backendGet.mockRejectedValueOnce(new Error('offline'))
    const fallbackServers = await service.resolveIceServers()
    expect(fallbackServers).toEqual([{ urls: 'stun:stun.l.google.com:19302' }])
  })

  it('salva, sobrescreve signalingUrl efetivo e reseta preferências locais', () => {
    const env = createFakeEnv()
    const service = createWebRtcService(env)
    service.use({ enabled: true, signalingUrl: 'wss://app.sig.test/ws' })

    expect(service.getEffectiveSignalingUrl()).toBe('wss://app.sig.test/ws')
    service.setPreferences({ preferredSignalingMode: 'manual', signalingUrlOverride: 'wss://local.sig.test/ws' })
    expect(service.getPreferences().preferredSignalingMode).toBe('manual')
    expect(service.getEffectiveSignalingUrl()).toBe('wss://local.sig.test/ws')

    service.resetPreferences()
    expect(service.getPreferences().preferredSignalingMode).toBe('broadcast')
    expect(service.getEffectiveSignalingUrl()).toBe('wss://app.sig.test/ws')
  })

  it('diagnostica navegador Brave, modo PWA standalone, HTTPS e permissões em diagnoseBrowser()', async () => {
    const env = createFakeEnv()
    env.win.isSecureContext = true
    env.win.location = { origin: 'https://wagnermarques.github.io', protocol: 'https:', hostname: 'wagnermarques.github.io' }
    env.win.matchMedia = vi.fn((q) => ({ matches: q === '(display-mode: standalone)' }))
    env.nav.brave = { isBrave: vi.fn(async () => true) }
    env.nav.permissions = {
      query: vi.fn(async ({ name }) => ({ state: name === 'camera' ? 'granted' : 'prompt' })),
    }

    const service = createWebRtcService(env)
    const report = await service.diagnoseBrowser()
    expect(report).toMatchObject({
      isBrave: true,
      browserName: 'Brave',
      isPwaStandalone: true,
      isSecureContext: true,
      origin: 'https://wagnermarques.github.io',
      protocol: 'https:',
      cameraPermission: 'granted',
      microphonePermission: 'prompt',
    })
  })
})
