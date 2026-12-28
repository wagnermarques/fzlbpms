// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BroadcastChannelSignalingAdapter,
  CustomSignalingAdapter,
  FzlWebRtcController,
  ManualInviteSignalingAdapter,
  WebSocketSignalingAdapter,
  buildWebRtcRecommendations,
  decodeManualSignalToken,
  encodeManualSignalToken,
  inspectWebRtcEnvironment,
} from '@fzl/webcomponents-lit/controllers'
import '@fzl/webcomponents-lit/webrtc-device-check'
import '@fzl/webcomponents-lit/webrtc-call'
import '@fzl/webcomponents-lit/webrtc-data-channel'

function createMockHost() {
  const controllers = []
  const dispatched = []
  return {
    controllers,
    dispatched,
    requestUpdate: vi.fn(),
    addController: vi.fn((c) => controllers.push(c)),
    removeController: vi.fn((c) => {
      const idx = controllers.indexOf(c)
      if (idx >= 0) controllers.splice(idx, 1)
    }),
    dispatchEvent: vi.fn((ev) => {
      dispatched.push(ev)
      return true
    }),
  }
}

function createFakeBroadcastChannelClass() {
  const channels = new Map()
  return class FakeBroadcastChannel {
    constructor(name) {
      this.name = name
      this._listeners = new Set()
      if (!channels.has(name)) channels.set(name, new Set())
      channels.get(name).add(this)
    }
    addEventListener(type, fn) {
      if (type === 'message') this._listeners.add(fn)
    }
    removeEventListener(type, fn) {
      if (type === 'message') this._listeners.delete(fn)
    }
    postMessage(data) {
      for (const peer of channels.get(this.name) ?? []) {
        if (peer === this) continue
        peer._listeners.forEach((fn) => fn({ data }))
      }
    }
    close() {
      channels.get(this.name)?.delete(this)
      this._listeners.clear()
    }
  }
}

function createMockTrack(kind, id = `${kind}-1`) {
  return {
    kind,
    id,
    enabled: true,
    stopped: false,
    stop: vi.fn(function () {
      this.stopped = true
    }),
    addEventListener: vi.fn(),
  }
}

function createMockStream(tracks = []) {
  const list = [...tracks]
  return {
    getTracks: () => list,
    getAudioTracks: () => list.filter((t) => t.kind === 'audio'),
    getVideoTracks: () => list.filter((t) => t.kind === 'video'),
    addTrack: (t) => list.push(t),
    removeTrack: (t) => {
      const idx = list.indexOf(t)
      if (idx >= 0) list.splice(idx, 1)
    },
  }
}

function createPairedMockRtcFactory() {
  const peers = []
  return function createPeerConnection() {
    let remoteChannelRef = null
    const senders = []
    const dc = {
      label: 'fzl-data',
      readyState: 'connecting',
      onopen: null,
      onclose: null,
      onerror: null,
      onmessage: null,
      send: vi.fn((payload) => {
        if (remoteChannelRef?.onmessage) {
          remoteChannelRef.onmessage({ data: payload })
        }
      }),
      close: vi.fn(() => {
        dc.readyState = 'closed'
        dc.onclose?.()
      }),
    }

    const pc = {
      signalingState: 'stable',
      iceGatheringState: 'complete',
      iceConnectionState: 'new',
      connectionState: 'new',
      localDescription: null,
      remoteDescription: null,
      onicecandidate: null,
      ontrack: null,
      ondatachannel: null,
      oniceconnectionstatechange: null,
      onconnectionstatechange: null,
      onnegotiationneeded: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      restartIce: vi.fn(),
      getSenders: () => senders,
      addTrack: vi.fn((track) => {
        const sender = { track, replaceTrack: vi.fn(async (next) => { sender.track = next }) }
        senders.push(sender)
        return sender
      }),
      createDataChannel: vi.fn(() => dc),
      createOffer: vi.fn(async () => ({ type: 'offer', sdp: 'v=0\r\nmock-offer\r\n' })),
      createAnswer: vi.fn(async () => ({ type: 'answer', sdp: 'v=0\r\nmock-answer\r\n' })),
      setLocalDescription: vi.fn(async (desc) => {
        pc.localDescription = desc
      }),
      setRemoteDescription: vi.fn(async (desc) => {
        pc.remoteDescription = desc
      }),
      addIceCandidate: vi.fn(async () => {}),
      close: vi.fn(() => {
        pc.connectionState = 'closed'
      }),
      _dc: dc,
      linkRemote(otherPc) {
        remoteChannelRef = otherPc._dc
        otherPc.ondatachannel?.({ channel: otherPc._dc })
        dc.readyState = 'open'
        otherPc._dc.readyState = 'open'
        dc.onopen?.()
        otherPc._dc.onopen?.()
        pc.connectionState = 'connected'
        otherPc.connectionState = 'connected'
        pc.onconnectionstatechange?.()
        otherPc.onconnectionstatechange?.()
      },
    }
    peers.push(pc)
    return pc
  }
}

describe('WebRTC Signaling, Controller & Components (@fzl/webcomponents-lit)', () => {
  const mounted = []

  afterEach(() => {
    while (mounted.length > 0) {
      mounted.pop().remove()
    }
    vi.restoreAllMocks()
  })

  it('codifica e decodifica tokens manuais Base64URL e URLs ?webrtcToken=', () => {
    const token = encodeManualSignalToken({
      v: 1,
      role: 'offer',
      sdp: { type: 'offer', sdp: 'v=0\r\ns=fzl-test\r\n' },
      senderId: 'peer-1',
      roomId: 'comite',
    })
    expect(decodeManualSignalToken(token)).toMatchObject({
      v: 1,
      role: 'offer',
      senderId: 'peer-1',
      roomId: 'comite',
    })
    const urlDecoded = decodeManualSignalToken(`https://app.test/#/componentes/webrtc-call?webrtcToken=${encodeURIComponent(token)}`)
    expect(urlDecoded.sdp.sdp).toContain('fzl-test')
    expect(() => decodeManualSignalToken('')).toThrow(/vazio/)
    expect(() => decodeManualSignalToken('nao-eh-token-valido')).toThrow(/inválido/)
  })

  it('conecta dois pares via BroadcastChannelSignalingAdapter e custom/websocket adapters', async () => {
    const FakeBC = createFakeBroadcastChannelClass()
    const a = new BroadcastChannelSignalingAdapter({ localPeerId: 'peer-a', BroadcastChannelCtor: FakeBC })
    const b = new BroadcastChannelSignalingAdapter({ localPeerId: 'peer-b', BroadcastChannelCtor: FakeBC })
    const receivedByB = []
    b.subscribe((msg) => receivedByB.push(msg))

    await a.connect('sala-bc')
    await b.connect('sala-bc')
    a.send({ type: 'offer', roomId: 'sala-bc', senderId: 'peer-a', sdp: { type: 'offer', sdp: 'v=0' } })
    expect(receivedByB).toHaveLength(1)
    expect(receivedByB[0].sdp.sdp).toBe('v=0')

    await a.disconnect()
    await b.disconnect()

    const sentCustom = []
    const custom = new CustomSignalingAdapter({
      send: (m) => sentCustom.push(m),
      subscribe: () => () => {},
    })
    await custom.connect('sala-c')
    custom.send({ type: 'peer-ready', roomId: 'sala-c', senderId: 'peer-x' })
    expect(custom.connected).toBe(true)
    expect(sentCustom).toHaveLength(1)

    class FakeWs {
      constructor(url) {
        this.url = url
        this.readyState = 0
        this.sent = []
        this.listeners = {}
      }
      addEventListener(ev, fn) {
        this.listeners[ev] = fn
      }
      send(data) {
        this.sent.push(data)
      }
      close() {}
      triggerOpen() {
        this.readyState = 1
        this.listeners.open?.()
      }
    }
    let lastWs
    const WsProxy = class extends FakeWs {
      constructor(url) {
        super(url)
        lastWs = this
      }
    }
    const wsAdapter = new WebSocketSignalingAdapter({
      url: 'wss://sig.fzl.test/ws',
      localPeerId: 'ws-1',
      WebSocketCtor: WsProxy,
    })
    const connectPromise = wsAdapter.connect('sala-ws')
    await Promise.resolve()
    expect(lastWs.url).toContain('room=sala-ws')
    wsAdapter.send({ type: 'offer', roomId: 'sala-ws', senderId: 'ws-1' })
    lastWs.triggerOpen()
    await connectPromise
    expect(lastWs.sent.length).toBe(2) // peer-ready + oferta enfileirada
  })

  it('executa handshake serverless, mídia local, screen share via replaceTrack e DataChannel com chunks', async () => {
    const FakeBC = createFakeBroadcastChannelClass()
    const createdPcs = []
    const baseFactory = createPairedMockRtcFactory()
    const trackingFactory = (cfg) => {
      const pc = baseFactory(cfg)
      createdPcs.push(pc)
      return pc
    }

    const hostA = createMockHost()
    const hostB = createMockHost()

    const camAudio = createMockTrack('audio', 'mic-1')
    const camVideo = createMockTrack('video', 'cam-front')
    const backVideo = createMockTrack('video', 'cam-back')
    const screenVideo = createMockTrack('video', 'screen-1')

    const rtcA = new FzlWebRtcController(hostA, {
      localPeerId: 'peer-a',
      BroadcastChannelCtor: FakeBC,
      createPeerConnection: trackingFactory,
      getUserMedia: vi.fn(async (constraints) => {
        if (constraints.audio === false) return createMockStream([backVideo])
        return createMockStream([camAudio, camVideo])
      }),
      getDisplayMedia: vi.fn(async () => createMockStream([screenVideo])),
    })

    const rtcB = new FzlWebRtcController(hostB, {
      localPeerId: 'peer-b',
      BroadcastChannelCtor: FakeBC,
      createPeerConnection: trackingFactory,
    })

    await rtcA.startLocalMedia({ audio: true, video: true })
    expect(rtcA.toggleAudio()).toBe(false)
    expect(camAudio.enabled).toBe(false)
    expect(rtcA.toggleVideo(false)).toBe(false)

    const offerToken = await rtcA.createServerlessOffer({ dataChannel: true })
    const answerToken = await rtcB.acceptServerlessOffer(offerToken)
    await rtcA.acceptServerlessAnswer(answerToken)

    expect(createdPcs).toHaveLength(2)
    createdPcs[0].linkRemote(createdPcs[1])

    expect(rtcA.connectionState).toBe('connected')
    expect(rtcA.dataChannelOpen).toBe(true)

    await rtcA.startScreenShare()
    expect(rtcA.screenSharing).toBe(true)
    const videoSender = createdPcs[0].getSenders().find((s) => s.track?.kind === 'video' || s.track === screenVideo)
    expect(videoSender.replaceTrack).toHaveBeenCalledWith(screenVideo)

    await rtcA.stopScreenShare()
    expect(rtcA.screenSharing).toBe(false)
    expect(videoSender.replaceTrack).toHaveBeenCalledWith(camVideo)

    const facing = await rtcA.switchCamera()
    expect(facing).toBe('environment')
    expect(videoSender.replaceTrack).toHaveBeenCalledWith(backVideo)

    rtcA.sendText('Olá FZL P2P', 'Alice')
    rtcA.sendJson('sync', { step: 2 })
    expect(rtcB.messages).toHaveLength(1)
    expect(rtcB.messages[0].text).toBe('Olá FZL P2P')
    expect(hostB.dispatched.some((e) => e.type === 'fzl-webrtc-data')).toBe(true)

    // Envia arquivo maior que 16KB para validar chunking + remontagem
    const payload = new Uint8Array(24000).fill(65)
    const fakeFile = {
      name: 'relatorio.bin',
      type: 'application/octet-stream',
      arrayBuffer: async () => payload.buffer,
    }
    const transfer = await rtcA.sendFile(fakeFile)
    expect(transfer.completed).toBe(true)
    expect(transfer.progress).toBe(100)
    const receivedEvent = hostB.dispatched.find((e) => e.type === 'fzl-webrtc-file-received')
    expect(receivedEvent).toBeTruthy()
    expect(receivedEvent.detail.name).toBe('relatorio.bin')
    expect(receivedEvent.detail.size).toBe(24000)

    rtcA.restartIce()
    expect(createdPcs[0].restartIce).toHaveBeenCalledTimes(1)

    const manual = new ManualInviteSignalingAdapter()
    await manual.connect('sala-m')
    manual.emitIncoming({ type: 'peer-ready', senderId: 'p2', roomId: 'sala-m' })
    await manual.disconnect()

    await rtcA.hangup()
    await rtcB.hangup()
    expect(rtcA.connectionState).toBe('closed')
  })

  it('monta e renderiza os 3 Web Components WebRTC sem erros', async () => {
    const check = document.createElement('fzl-webrtc-device-check')
    const call = document.createElement('fzl-webrtc-call')
    const data = document.createElement('fzl-webrtc-data-channel')
    mounted.push(check, call, data)
    document.body.append(check, call, data)

    await Promise.all([check.updateComplete, call.updateComplete, data.updateComplete])

    expect(check.shadowRoot.textContent).toContain('Iniciar Teste de Câmera e Microfone')
    expect(call.shadowRoot.textContent).toContain('Entrar na Sala')
    expect(data.shadowRoot.textContent).toContain('Conectar Canal P2P')
  })

  it('runIceCheck() chama createOffer() e setLocalDescription() antes de aguardar candidatos ICE e coleta host mDNS + srflx', async () => {
    const check = document.createElement('fzl-webrtc-device-check')
    const sequence = []
    check.createPeerConnection = () => {
      const pc = {
        iceGatheringState: 'new',
        localDescription: null,
        onicecandidate: null,
        onicecandidateerror: null,
        onicegatheringstatechange: null,
        createDataChannel: vi.fn(),
        close: vi.fn(),
        createOffer: vi.fn(async () => {
          sequence.push('createOffer')
          return { type: 'offer', sdp: 'v=0\r\n' }
        }),
        setLocalDescription: vi.fn(async (desc) => {
          sequence.push('setLocalDescription')
          pc.localDescription = desc
          queueMicrotask(() => {
            pc.onicecandidate?.({
              candidate: {
                candidate: 'candidate:1 1 udp 2122260223 abcdef.local 54321 typ host',
                type: 'host',
              },
            })
            pc.onicecandidate?.({
              candidate: {
                candidate: 'candidate:2 1 udp 1686052607 203.0.113.5 54321 typ srflx raddr 0.0.0.0 rport 0',
                type: 'srflx',
              },
            })
            pc.iceGatheringState = 'complete'
            pc.onicecandidate?.({ candidate: null })
          })
        }),
      }
      return pc
    }
    mounted.push(check)
    document.body.appendChild(check)
    await check.updateComplete

    const res = await check.runIceCheck()
    expect(sequence).toEqual(['createOffer', 'setLocalDescription'])
    expect(res.ok).toBe(true)
    expect(res.candidatesCount).toBe(2)
    expect(res.hasHost).toBe(true)
    expect(res.hasMdnsHost).toBe(true)
    expect(res.hasSrflx).toBe(true)
    expect(res.verdict).toBe('p2p-internet-ready')
  })

  it('inspectWebRtcEnvironment() e buildWebRtcRecommendations() identificam Brave PWA, rótulos anonimizados e orientam ajuste', async () => {
    const env = await inspectWebRtcEnvironment({
      win: {
        isSecureContext: true,
        location: { origin: 'https://wagnermarques.github.io', protocol: 'https:', hostname: 'wagnermarques.github.io' },
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
        RTCPeerConnection: function FakePc() {},
      },
      nav: {
        userAgent: 'Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36',
        brave: { isBrave: async () => true },
        permissions: { query: async () => ({ state: 'prompt' }) },
        mediaDevices: {
          getUserMedia: async () => ({}),
          getDisplayMedia: async () => ({}),
          enumerateDevices: async () => [{ kind: 'audioinput', deviceId: '1', label: '' }],
        },
      },
    })

    expect(env.isBrave).toBe(true)
    expect(env.browserName).toBe('Brave')
    expect(env.isPwaStandalone).toBe(true)
    expect(env.deviceLabelsAnonymized).toBe(true)

    const recs = buildWebRtcRecommendations(env, {
      ok: false,
      candidatesCount: 0,
      candidateTypes: [],
      durationMs: 2500,
    })
    expect(recs.some((r) => r.includes('brave://settings/privacy'))).toBe(true)
    expect(recs.some((r) => r.includes('Ctrl+T'))).toBe(true)
    expect(recs.some((r) => r.includes('Iniciar Teste de Câmera e Microfone'))).toBe(true)
  })
})
