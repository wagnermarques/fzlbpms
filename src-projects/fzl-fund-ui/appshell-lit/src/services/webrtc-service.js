/**
 * Serviço WebRTC opt-in do AppShell (`fzl-fund-appshell--lit`).
 *
 * Só ativa listeners globais, preferências e sinergias de ciclo de vida quando a
 * aplicação habilita explicitamente `webrtc: { enabled: true, ... }` em
 * `appshell.config.js` ou `createAppShell({ webrtc })`.
 *
 * Sinergias automáticas enquanto houver chamada ativa:
 * - Screen Wake Lock (`wakeLockService`): garante que a tela não escureça durante
 *   uma conversa, liberando ao encerrar se não estiver ativo permanentemente.
 * - Rede (`networkService`): ao detectar troca de rede (`wifi` <-> `cellular`) ou
 *   retorno online, solicita `restartIce()` nos controllers anexados.
 */
import { backend } from './backend-service.js'
import { networkService } from './network-service.js'
import { wakeLockService } from './wake-lock-service.js'
import { storageKey } from '../storage-keys.js'

const DEFAULT_PREFERENCES = {
  audioDeviceId: '',
  videoDeviceId: '',
  audioOutputId: '',
  preferredSignalingMode: 'broadcast',
  signalingUrlOverride: '',
}

export function createWebRtcService({
  win = globalThis,
  nav = globalThis.navigator,
  doc = globalThis.document,
  wakeLock = wakeLockService,
  network = networkService,
  backendClient = backend,
  storage = () => globalThis.localStorage,
} = {}) {
  const listeners = new Set()
  const attachedControllers = new Set()
  const activeCallKeys = new Set()

  let config = null
  let unsubNetwork = null
  let domBound = false
  let acquiredWakeLockForCall = false

  const prefKey = () => storageKey('webrtc:preferences')

  function notify(type, detail = {}) {
    listeners.forEach((fn) => fn({ type, ...detail }))
  }

  function readPreferences() {
    try {
      const raw = storage()?.getItem(prefKey())
      if (!raw) return { ...DEFAULT_PREFERENCES }
      const parsed = JSON.parse(raw)
      return {
        ...DEFAULT_PREFERENCES,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
      }
    } catch {
      return { ...DEFAULT_PREFERENCES }
    }
  }

  function writePreferences(next) {
    try {
      storage()?.setItem(prefKey(), JSON.stringify(next))
    } catch {
      // Sem storage, vale apenas na sessão atual.
    }
  }

  function bindNetworkRestart() {
    if (unsubNetwork || !network?.subscribe) return
    unsubNetwork = network.subscribe(({ change }) => {
      if (change === 'online' || change === 'change') {
        for (const controller of [...attachedControllers]) {
          controller?.restartIce?.()
        }
      }
    })
  }

  function unbindNetworkRestart() {
    unsubNetwork?.()
    unsubNetwork = null
  }

  function acquireWakeLockIfNeeded() {
    if (config?.keepAwakeDuringCall === false || !wakeLock) return
    if (!wakeLock.isActive?.()) {
      acquiredWakeLockForCall = !wakeLock.isDesired?.()
      Promise.resolve(wakeLock.request?.()).catch(() => {})
    }
  }

  function releaseWakeLockIfTemporary() {
    if (acquiredWakeLockForCall && !wakeLock?.isEnabled?.()) {
      acquiredWakeLockForCall = false
      Promise.resolve(wakeLock?.release?.()).catch(() => {})
    } else {
      acquiredWakeLockForCall = false
    }
  }

  const onDomCallStart = (e) => {
    const ctrl = e?.target?.controller
    if (ctrl) attachedControllers.add(ctrl)
    const detail = e?.detail ?? {}
    service.notifyCallStarted({ roomId: detail.roomId || e?.target?.roomId || 'default', mode: detail.mode || 'broadcast' })
  }

  const onDomCallEnd = (e) => {
    const detail = e?.detail ?? {}
    service.notifyCallEnded({ roomId: detail.roomId || e?.target?.roomId || 'default', reason: detail.reason || 'local' })
  }

  const onDomPeerConnected = (e) => {
    const ctrl = e?.target?.controller
    if (ctrl) attachedControllers.add(ctrl)
    notify('peer-connected', e?.detail ?? {})
  }

  const onDomPeerDisconnected = (e) => {
    notify('peer-disconnected', e?.detail ?? {})
  }

  const onDomData = (e) => {
    notify('data-received', e?.detail ?? {})
  }

  const onDomError = (e) => {
    notify('error', { error: e?.detail ?? { name: 'WebRtcError', message: 'Erro WebRTC', phase: 'unknown' } })
  }

  function bindDomEvents() {
    if (domBound || !doc?.addEventListener) return
    domBound = true
    doc.addEventListener('fzl-webrtc-call-start', onDomCallStart)
    doc.addEventListener('fzl-webrtc-call-end', onDomCallEnd)
    doc.addEventListener('fzl-webrtc-peer-connected', onDomPeerConnected)
    doc.addEventListener('fzl-webrtc-peer-disconnected', onDomPeerDisconnected)
    doc.addEventListener('fzl-webrtc-data', onDomData)
    doc.addEventListener('fzl-webrtc-error', onDomError)
  }

  function unbindDomEvents() {
    if (!domBound || !doc?.removeEventListener) return
    domBound = false
    doc.removeEventListener('fzl-webrtc-call-start', onDomCallStart)
    doc.removeEventListener('fzl-webrtc-call-end', onDomCallEnd)
    doc.removeEventListener('fzl-webrtc-peer-connected', onDomPeerConnected)
    doc.removeEventListener('fzl-webrtc-peer-disconnected', onDomPeerDisconnected)
    doc.removeEventListener('fzl-webrtc-data', onDomData)
    doc.removeEventListener('fzl-webrtc-error', onDomError)
  }

  const service = {
    isSupported() {
      return Boolean(win && typeof win.RTCPeerConnection === 'function')
    },

    isMediaSupported() {
      return Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function')
    },

    isScreenShareSupported() {
      return Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getDisplayMedia === 'function')
    },

    isDataChannelSupported() {
      return service.isSupported() && typeof win.RTCPeerConnection?.prototype?.createDataChannel === 'function'
    },

    async diagnoseBrowser() {
      let isBrave = false
      try {
        isBrave = Boolean(await nav?.brave?.isBrave?.())
      } catch {
        isBrave = false
      }
      const ua = String(nav?.userAgent ?? '')
      let browserName = 'Unknown'
      if (isBrave) browserName = 'Brave'
      else if (/Edg\//i.test(ua)) browserName = 'Edge'
      else if (/Firefox\//i.test(ua)) browserName = 'Firefox'
      else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserName = 'Safari'
      else if (/Chrome\//i.test(ua) || /Chromium\//i.test(ua)) browserName = 'Chromium/Chrome'

      let isPwaStandalone = false
      try {
        isPwaStandalone = Boolean(
          win?.matchMedia?.('(display-mode: standalone)')?.matches ||
            win?.matchMedia?.('(display-mode: window-controls-overlay)')?.matches ||
            nav?.standalone === true,
        )
      } catch {
        isPwaStandalone = false
      }

      const loc = win?.location
      const protocol = String(loc?.protocol ?? '')
      const hostname = String(loc?.hostname ?? '')
      const origin = String(loc?.origin ?? '')
      const isSecureContext = Boolean(
        win && 'isSecureContext' in win
          ? win.isSecureContext
          : protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1',
      )

      const queryPerm = async (name) => {
        try {
          if (!nav?.permissions?.query) return 'unsupported'
          const status = await nav.permissions.query({ name })
          return status?.state || 'unsupported'
        } catch {
          return 'unsupported'
        }
      }

      const [cameraPermission, microphonePermission] = await Promise.all([
        queryPerm('camera'),
        queryPerm('microphone'),
      ])

      return {
        isBrave,
        browserName,
        isPwaStandalone,
        isSecureContext,
        origin,
        protocol,
        cameraPermission,
        microphonePermission,
      }
    },

    isConfigured() {
      return Boolean(config && config.enabled === true)
    },

    getConfig() {
      return config
    },

    getPreferences() {
      return readPreferences()
    },

    setPreferences(patch = {}) {
      const next = { ...readPreferences(), ...patch }
      writePreferences(next)
      return next
    },

    resetPreferences() {
      try {
        storage()?.removeItem(prefKey())
      } catch {
        // Ignora erro de storage.
      }
      return { ...DEFAULT_PREFERENCES }
    },

    getEffectiveSignalingUrl() {
      const prefs = readPreferences()
      return (prefs.signalingUrlOverride || config?.signalingUrl || '').trim()
    },

    async resolveIceServers() {
      const urls = Array.isArray(config?.iceServers) && config.iceServers.length > 0
        ? config.iceServers
        : ['stun:stun.l.google.com:19302']
      const base = urls.map((u) => (typeof u === 'string' ? { urls: u } : u))

      if (config?.turnBackend && config?.turnPath && typeof backendClient === 'function') {
        try {
          const client = backendClient(config.turnBackend)
          const res = await client.get(config.turnPath)
          if (Array.isArray(res?.iceServers)) {
            const extra = res.iceServers.filter((item) => item && item.urls)
            if (extra.length > 0) return [...base, ...extra]
          }
        } catch {
          // Fallback gracioso para os servidores STUN configurados.
        }
      }
      return base
    },

    notifyCallStarted({ id, roomId = '', mode = 'broadcast' } = {}) {
      const key = String(id || roomId || 'default')
      if (activeCallKeys.has(key)) return
      const wasEmpty = activeCallKeys.size === 0
      activeCallKeys.add(key)
      notify('call-started', { roomId, mode })
      if (wasEmpty) {
        acquireWakeLockIfNeeded()
        bindNetworkRestart()
      }
    },

    notifyCallEnded({ id, roomId = '', reason = 'local' } = {}) {
      const key = String(id || roomId || 'default')
      const existed = activeCallKeys.delete(key)
      if (!existed && activeCallKeys.size === 0) {
        notify('call-ended', { roomId, reason })
      } else if (existed) {
        notify('call-ended', { roomId, reason })
      }
      if (activeCallKeys.size === 0) {
        unbindNetworkRestart()
        releaseWakeLockIfTemporary()
      }
    },

    attachController(controller, { roomId = '' } = {}) {
      if (!controller) return () => {}
      attachedControllers.add(controller)
      const callId = controller.localPeerId || roomId || `ctrl-${attachedControllers.size}`
      let lastState = controller.connectionState
      let announcedConnected = false

      const unsub = controller.subscribe?.(() => {
        const next = controller.connectionState
        if (next !== lastState) {
          if (next === 'connecting' || next === 'connected') {
            service.notifyCallStarted({ id: callId, roomId: controller.roomId || roomId, mode: 'controller' })
          }
          if (next === 'connected' && !announcedConnected) {
            announcedConnected = true
            notify('peer-connected', { peerId: controller.remotePeerId ?? null, roomId: controller.roomId || roomId })
          }
          if (next === 'disconnected' || next === 'failed' || next === 'closed') {
            if (announcedConnected) {
              announcedConnected = false
              notify('peer-disconnected', { peerId: controller.remotePeerId ?? null, reason: next })
            }
            service.notifyCallEnded({ id: callId, roomId: controller.roomId || roomId, reason: next })
          }
          lastState = next
        }
      })

      return () => {
        unsub?.()
        attachedControllers.delete(controller)
        if (activeCallKeys.has(callId)) {
          service.notifyCallEnded({ id: callId, roomId: controller.roomId || roomId, reason: 'detached' })
        }
      }
    },

    subscribe(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },

    use(newConfig) {
      config = newConfig ?? { enabled: false }
      if (!service.isConfigured()) {
        service.teardown({ keepConfig: true })
        return
      }
      bindDomEvents()
    },

    teardown({ keepConfig = false } = {}) {
      unbindDomEvents()
      unbindNetworkRestart()
      activeCallKeys.clear()
      attachedControllers.clear()
      releaseWakeLockIfTemporary()
      if (!keepConfig) config = null
    },
  }

  return service
}

export const webrtcService = createWebRtcService()
