// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { wakeLockService } from '../services/wake-lock-service.js'
import './config-wake-lock-view.js'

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

describe('ConfigWakeLockView (<config-wake-lock-view>)', () => {
  let el
  let sentinel
  let originalWakeLockDesc
  let storageMock

  function installFakeWakeLock({ rejectWith = null } = {}) {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: vi.fn(async () => {
          if (rejectWith) throw rejectWith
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
          }
          sentinel = s
          return s
        }),
      },
    })
  }

  beforeEach(() => {
    originalWakeLockDesc = Object.getOwnPropertyDescriptor(navigator, 'wakeLock')
    storageMock = memoryStorage()
    vi.stubGlobal('localStorage', storageMock)
  })

  afterEach(async () => {
    el?.remove()
    el = null
    await wakeLockService.teardown()
    if (originalWakeLockDesc) {
      Object.defineProperty(navigator, 'wakeLock', originalWakeLockDesc)
    } else {
      delete navigator.wakeLock
    }
    vi.unstubAllGlobals()
  })

  it('exibe estado ativo por padrão e botão para liberar bloqueio na sessão', async () => {
    installFakeWakeLock()
    await wakeLockService.use({ enabled: true, defaultActive: true })

    el = document.createElement('config-wake-lock-view')
    document.body.appendChild(el)
    await el.updateComplete

    const text = el.shadowRoot.textContent
    expect(text).toContain('Tela ativa')
    expect(text).toContain('Suportado neste navegador')
    expect(text).toContain('Ativa (padrão do app)')
    expect(text).toContain('Ativo — a tela permanecerá acesa')

    const toggle = el.shadowRoot.querySelector('md-switch')
    expect(toggle.selected).toBe(true)

    const releaseBtn = el.shadowRoot.querySelector('md-outlined-button')
    expect(releaseBtn.textContent).toContain('Liberar bloqueio nesta sessão')
    releaseBtn.click()
    await vi.waitFor(() => expect(wakeLockService.isActive()).toBe(false))
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Inativo')
    expect(el.shadowRoot.querySelector('md-outlined-button').textContent).toContain('Solicitar bloqueio agora')
  })

  it('alterna preferência via md-switch e persiste no armazenamento', async () => {
    installFakeWakeLock()
    await wakeLockService.use({ enabled: true, defaultActive: true })

    el = document.createElement('config-wake-lock-view')
    document.body.appendChild(el)
    await el.updateComplete

    const toggle = el.shadowRoot.querySelector('md-switch')
    toggle.selected = false
    toggle.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(wakeLockService.isEnabled()).toBe(false))
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Desativada pelo usuário')
    expect(wakeLockService.isActive()).toBe(false)

    toggle.selected = true
    toggle.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(wakeLockService.isActive()).toBe(true))
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Ativa (padrão do app)')
  })

  it('informa indisponibilidade quando navigator.wakeLock não existe e exibe recusa do sistema sem quebrar', async () => {
    delete navigator.wakeLock
    await wakeLockService.use({ enabled: true, defaultActive: true })

    el = document.createElement('config-wake-lock-view')
    document.body.appendChild(el)
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Não suportado neste navegador/contexto')
    expect(el.shadowRoot.textContent).toContain('Indisponível neste navegador ou contexto')

    // Agora com API presente mas recusada (bateria baixa)
    const err = new Error('Low battery mode')
    err.name = 'NotAllowedError'
    installFakeWakeLock({ rejectWith: err })
    await wakeLockService.use({ enabled: true, defaultActive: true })
    await el.updateComplete

    expect(el.shadowRoot.textContent).toContain('Recusado/liberado pelo sistema (NotAllowedError: Low battery mode)')
  })
})
