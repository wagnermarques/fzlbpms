/**
 * Screen Wake Lock API (navigator.wakeLock) no appshell: impede que a tela
 * do dispositivo escureça ou bloqueie enquanto o PWA estiver visível em
 * primeiro plano, sem alterar configurações globais do sistema operacional.
 *
 * Comportamento padrão:
 * - Exige contexto seguro (HTTPS; ou localhost em desenvolvimento).
 * - Libera automaticamente quando o app vai para segundo plano (minimizado,
 *   troca de aba ou bloqueio físico) e reativa ao voltar para 'visible' via
 *   `visibilitychange`.
 * - Pode falhar/ser recusado pelo SO (ex.: bateria crítica ou economia de
 *   energia); o erro é registrado sem derrubar o app e há nova tentativa na
 *   primeira interação ou no próximo retorno de visibilidade.
 * - O app consumidor ou usuário pode controlar manualmente via
 *   `wakeLockService.request()` / `wakeLockService.release()` (temporário na
 *   sessão) ou `enable()` / `disable()` (persistido em localStorage).
 */
import { storageKey } from '../storage-keys.js'

export function createWakeLockService({
  doc = globalThis.document,
  nav = globalThis.navigator,
  storage = () => globalThis.localStorage,
} = {}) {
  const listeners = new Set()
  const releasedNotified = new WeakSet()
  const manualLocks = new WeakSet()

  let config = null
  let shouldKeepAwake = false
  let sentinel = null
  let acquiring = null
  let lastErr = null
  let visibilityBound = false
  let retryBound = false

  const prefKey = () => storageKey('wakelock:enabled')

  function notify(type, detail = {}) {
    listeners.forEach((fn) => fn({ type, ...detail }))
  }

  function readPref() {
    try {
      const raw = storage()?.getItem(prefKey())
      if (raw === 'true') return true
      if (raw === 'false') return false
      return null
    } catch {
      return null
    }
  }

  function writePref(enabled) {
    try {
      storage()?.setItem(prefKey(), enabled ? 'true' : 'false')
    } catch {
      // Sem storage, a preferência vale apenas para esta sessão.
    }
  }

  function clearInteractionRetry() {
    if (!retryBound || !doc?.removeEventListener) return
    doc.removeEventListener('pointerdown', onInteraction)
    doc.removeEventListener('keydown', onInteraction)
    retryBound = false
  }

  function onInteraction() {
    clearInteractionRetry()
    if (shouldKeepAwake && (!doc?.visibilityState || doc.visibilityState === 'visible')) {
      acquire()
    }
  }

  function armInteractionRetry() {
    if (retryBound || !doc?.addEventListener || !shouldKeepAwake || !service.isSupported()) return
    retryBound = true
    doc.addEventListener('pointerdown', onInteraction, { once: true, passive: true })
    doc.addEventListener('keydown', onInteraction, { once: true, passive: true })
  }

  function onVisibilityChange() {
    if (doc?.visibilityState === 'visible' && shouldKeepAwake && (!sentinel || sentinel.released)) {
      acquire()
    }
  }

  function bindVisibility() {
    if (visibilityBound || !doc?.addEventListener) return
    visibilityBound = true
    doc.addEventListener('visibilitychange', onVisibilityChange)
  }

  function unbindVisibility() {
    if (!visibilityBound || !doc?.removeEventListener) return
    visibilityBound = false
    doc.removeEventListener('visibilitychange', onVisibilityChange)
  }

  async function acquire() {
    if (acquiring) return acquiring
    if (!shouldKeepAwake || !service.isSupported()) return false
    if (doc?.visibilityState && doc.visibilityState !== 'visible') return false
    if (sentinel && !sentinel.released) return true

    acquiring = (async () => {
      try {
        const lock = await nav.wakeLock.request('screen')
        if (!lock) return false

        if (!shouldKeepAwake) {
          manualLocks.add(lock)
          releasedNotified.add(lock)
          try {
            await lock.release?.()
          } catch {
            // Ignora erro ao descartar bloqueio cancelado durante a aquisição.
          }
          return false
        }

        const onLockRelease = () => {
          if (sentinel === lock) sentinel = null
          if (!releasedNotified.has(lock)) {
            releasedNotified.add(lock)
            const reason = manualLocks.has(lock) || !shouldKeepAwake ? 'manual' : 'system'
            notify('released', { reason })
          }
        }

        sentinel = lock
        lastErr = null
        clearInteractionRetry()
        lock.addEventListener?.('release', onLockRelease)
        notify('acquired')
        return true
      } catch (err) {
        lastErr = {
          name: err?.name || 'Error',
          message: err?.message || String(err),
        }
        notify('error', { error: lastErr })
        if (shouldKeepAwake) armInteractionRetry()
        return false
      } finally {
        acquiring = null
      }
    })()

    return acquiring
  }

  const service = {
    /** O navegador expõe a Screen Wake Lock API (`navigator.wakeLock`). */
    isSupported() {
      return Boolean(nav && 'wakeLock' in nav && nav.wakeLock && typeof nav.wakeLock.request === 'function')
    },

    /** O app configurou `wakeLock` como habilitado (padrão: true). */
    isConfigured() {
      return Boolean(config && config.enabled !== false)
    },

    /** Preferência efetiva de manter a tela ativa (salva em storage ou padrão do app). */
    isEnabled() {
      if (!service.isConfigured()) return false
      const saved = readPref()
      return saved !== null ? saved : Boolean(config.defaultActive)
    },

    /** Há intenção ativa de manter a tela acesa enquanto o app estiver visível. */
    isDesired() {
      return Boolean(shouldKeepAwake)
    },

    /** Existe um WakeLockSentinel ativo e ainda não liberado pelo sistema. */
    isActive() {
      return Boolean(sentinel && !sentinel.released)
    },

    /** Último erro ao solicitar bloqueio de tela, ou null. */
    lastError() {
      return lastErr
    },

    /** Snapshot completo do estado atual para telas de configuração/diagnóstico. */
    getState() {
      return {
        configured: service.isConfigured(),
        supported: service.isSupported(),
        enabled: service.isEnabled(),
        desired: shouldKeepAwake,
        active: service.isActive(),
        visibilityState: doc?.visibilityState ?? 'visible',
        error: lastErr,
      }
    },

    /** Solicita o bloqueio de tela para a sessão atual e mantém reativação em visibilitychange. */
    async request() {
      bindVisibility()
      shouldKeepAwake = true
      return await acquire()
    },

    /** Libera o bloqueio manualmente (ex.: ao encerrar uma leitura) e suspende a reativação automática até novo request()/enable(). */
    async release() {
      shouldKeepAwake = false
      clearInteractionRetry()
      const current = sentinel
      sentinel = null
      if (current && !current.released) {
        manualLocks.add(current)
        try {
          await current.release?.()
        } catch {
          // Ignora erro caso o sentinel já tenha sido liberado pelo SO.
        }
        if (!releasedNotified.has(current)) {
          releasedNotified.add(current)
          notify('released', { reason: 'manual' })
        }
      }
    },

    /** Ativa, persiste a preferência e solicita o bloqueio imediatamente. */
    async enable() {
      writePref(true)
      bindVisibility()
      shouldKeepAwake = true
      notify('change', { enabled: true })
      return await acquire()
    },

    /** Desativa, persiste a preferência e libera qualquer bloqueio ativo. */
    async disable() {
      writePref(false)
      notify('change', { enabled: false })
      await service.release()
    },

    /** Remove a preferência salva deste aparelho e reaplica o padrão da configuração do app. */
    async reset() {
      try {
        storage()?.removeItem(prefKey())
      } catch {
        // Ignora erro de storage.
      }
      const enabled = service.isEnabled()
      notify('change', { enabled })
      if (enabled) return await service.request()
      await service.release()
      return false
    },

    /** Inscreve um callback para { type: 'acquired' | 'released' | 'error' | 'change', ... }. */
    subscribe(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },

    /** Configura o serviço a partir de createAppShell({ wakeLock }) e ativa se padrão/preferência estiver ligada. */
    use(newConfig) {
      config = newConfig
      if (!service.isConfigured()) {
        return service.teardown({ keepConfig: true })
      }
      bindVisibility()
      shouldKeepAwake = service.isEnabled()
      if (shouldKeepAwake) {
        return acquire()
      }
      if (sentinel) {
        return service.release()
      }
      return Promise.resolve(false)
    },

    /** Remove listeners globais e libera o bloqueio ativo. */
    async teardown({ keepConfig = false } = {}) {
      unbindVisibility()
      clearInteractionRetry()
      lastErr = null
      await service.release()
      if (!keepConfig) config = null
    },
  }

  return service
}

export const wakeLockService = createWakeLockService()
