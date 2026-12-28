// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { webrtcService } from '../services/webrtc-service.js'
import './config-webrtc-view.js'

function memoryStorage() {
  const data = {}
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => (data[k] = String(v)),
    removeItem: (k) => delete data[k],
    clear: () => {
      for (const k of Object.keys(data)) delete data[k]
    },
  }
}

describe('ConfigWebRtcView (<config-webrtc-view>)', () => {
  let el
  let storageMock

  beforeEach(() => {
    storageMock = memoryStorage()
    vi.stubGlobal('localStorage', storageMock)
    webrtcService.use({
      enabled: true,
      signalingUrl: 'wss://signal.fzl.test/ws',
      iceServers: ['stun:stun.l.google.com:19302'],
      keepAwakeDuringCall: true,
    })
  })

  afterEach(() => {
    el?.remove()
    el = null
    webrtcService.teardown()
    vi.unstubAllGlobals()
  })

  it('exibe diagnóstico de capacidades, STUN e URL de sinalização configurada', async () => {
    el = document.createElement('config-webrtc-view')
    document.body.appendChild(el)
    await el.updateComplete

    const text = el.shadowRoot.textContent
    expect(text).toContain('Áudio, Vídeo & WebRTC')
    expect(text).toContain('stun:stun.l.google.com:19302')
    expect(text).toContain('wss://signal.fzl.test/ws')
    expect(el.shadowRoot.querySelector('fzl-webrtc-device-check')).not.toBeNull()

    const video = el.shadowRoot.querySelector('video')
    expect(video).not.toBeNull()
    expect(video.querySelector('source')?.getAttribute('src')).toBe('tutorials/webrtc-cross-device-tutorial.mp4')
    const tracks = [...video.querySelectorAll('track[kind="captions"]')]
    expect(tracks.map((t) => t.getAttribute('srclang'))).toEqual(['pt-BR', 'en'])
    expect(el.shadowRoot.querySelector('details summary')?.textContent).toContain('Abrir Transcrição')
  })

  it('salva e restaura preferências locais de sinalização e dispositivos', async () => {
    el = document.createElement('config-webrtc-view')
    document.body.appendChild(el)
    await el.updateComplete

    const select = el.shadowRoot.querySelector('#webrtc-pref-mode')
    select.value = 'manual'
    select.dispatchEvent(new Event('change'))

    const input = el.shadowRoot.querySelector('#webrtc-pref-url')
    input.value = 'wss://override.test/ws'
    input.dispatchEvent(new Event('input'))

    el.shadowRoot.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await el.updateComplete

    expect(webrtcService.getPreferences()).toMatchObject({
      preferredSignalingMode: 'manual',
      signalingUrlOverride: 'wss://override.test/ws',
    })
    expect(el.shadowRoot.querySelector('[role="status"]').textContent).toContain('Preferências WebRTC salvas')

    el.shadowRoot.querySelector('fzl-webrtc-device-check').dispatchEvent(
      new CustomEvent('fzl-device-change', {
        detail: { audioDeviceId: 'mic-9', videoDeviceId: 'cam-2', audioOutputId: 'spk-1' },
      }),
    )
    await el.updateComplete
    expect(webrtcService.getPreferences()).toMatchObject({
      audioDeviceId: 'mic-9',
      videoDeviceId: 'cam-2',
      audioOutputId: 'spk-1',
    })

    el.shadowRoot.querySelector('md-text-button').click()
    await el.updateComplete
    expect(webrtcService.getPreferences().preferredSignalingMode).toBe('broadcast')
    expect(webrtcService.getEffectiveSignalingUrl()).toBe('wss://signal.fzl.test/ws')
  })

  it('exibe diagnóstico de navegador e aviso Brave PWA Standalone quando detectado', async () => {
    const spy = vi.spyOn(webrtcService, 'diagnoseBrowser').mockResolvedValueOnce({
      isBrave: true,
      browserName: 'Brave',
      isPwaStandalone: true,
      isSecureContext: true,
      origin: 'https://wagnermarques.github.io',
      protocol: 'https:',
      cameraPermission: 'prompt',
      microphonePermission: 'prompt',
    })

    el = document.createElement('config-webrtc-view')
    document.body.appendChild(el)
    await vi.waitFor(() => {
      el.requestUpdate()
      expect(el.shadowRoot.textContent).toContain('PWA Instalado (Standalone)')
    })

    const text = el.shadowRoot.textContent
    expect(text).toContain('Brave')
    expect(text).toContain('brave://settings/privacy')
    expect(text).toContain('Ctrl + T')
    spy.mockRestore()
  })
})
