/**
 * Serviço de instalação PWA do appshell:
 *
 * - Captura o evento `beforeinstallprompt` cedo no ciclo de vida da página,
 *   impedindo a perda do prompt nativo antes do `<app-shell>` terminar de
 *   montar.
 * - Detecta quando o app já roda instalado (`display-mode: standalone` ou
 *   `navigator.standalone === true`) e quando o usuário conclui a instalação
 *   (`appinstalled`), limpando o estado de prompt automaticamente.
 * - Oferece fallback informativo para Safari no iOS (`iosHint: true`), onde
 *   `beforeinstallprompt` não existe nativamente.
 * - Habilitado por padrão (opt-out): qualquer aplicação consumidora pode
 *   desativar totalmente via `installPrompt: false` ou
 *   `installPrompt: { enabled: false }` em `appshell.config.js` ou
 *   `createAppShell()`. Quando desabilitado, nenhum banner é exibido, os
 *   listeners são desligados e o estado de dispensa não é gravado.
 */
import { validateInstallPrompt } from '../app-config.js'
import { storageKey } from '../storage-keys.js'

const DAY_MS = 24 * 60 * 60 * 1000
const DISMISS_SUFFIX = 'install-prompt:dismissed-until'

/** Detecta Safari no iOS (iPhone, iPad ou iPadOS Desktop UA + touch). */
export function isIosSafari(nav = globalThis.navigator) {
  if (!nav) return false
  const ua = String(nav.userAgent || '')
  const isIosUa =
    /iPad|iPhone|iPod/i.test(ua) || (ua.includes('Macintosh') && Number(nav.maxTouchPoints || 0) > 1)
  if (!isIosUa) return false
  // Chrome, Firefox, Edge e Opera no iOS usam WebKit próprio, mas nem sempre oferecem Compartilhar -> Tela de Início direto como Safari.
  const isThirdPartyIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/i.test(ua)
  const isSafari = /Safari/i.test(ua) && !isThirdPartyIosBrowser
  return isSafari
}

/** Detecta se o app já está rodando instalado em modo standalone. */
export function isStandaloneMode(win = globalThis.window, nav = globalThis.navigator) {
  if (nav?.standalone === true) return true
  if (typeof win?.matchMedia !== 'function') return false
  try {
    return Boolean(
      win.matchMedia('(display-mode: standalone)')?.matches ||
        win.matchMedia('(display-mode: fullscreen)')?.matches ||
        win.matchMedia('(display-mode: minimal-ui)')?.matches,
    )
  } catch {
    return false
  }
}

export function createInstallService({
  win = typeof window !== 'undefined' ? window : null,
  nav = typeof navigator !== 'undefined' ? navigator : null,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  now = () => Date.now(),
} = {}) {
  let config = validateInstallPrompt(undefined, 'installService')
  let deferredPrompt = null
  let installed = isStandaloneMode(win, nav)
  let dismissedInSession = false
  let listenersAttached = false
  let standaloneMedia = null

  const stateListeners = new Set()
  const eventListeners = new Set()

  const dismissKey = () => storageKey(DISMISS_SUFFIX)

  function readDismissedUntil() {
    if (!storage) return 0
    try {
      const raw = storage.getItem(dismissKey())
      const parsed = raw ? Number(raw) : 0
      return Number.isFinite(parsed) ? parsed : 0
    } catch {
      return 0
    }
  }

  function writeDismissedUntil(untilMs) {
    if (!storage) return
    try {
      storage.setItem(dismissKey(), String(untilMs))
    } catch {
      /* storage cheio ou indisponível */
    }
  }

  function clearDismissedUntil() {
    if (!storage) return
    try {
      storage.removeItem(dismissKey())
    } catch {
      /* ok */
    }
  }

  function getState() {
    const enabled = Boolean(config.enabled)
    const iosManual = isIosSafari(nav)
    const canPrompt = Boolean(enabled && !installed && deferredPrompt)
    const canShowIosHint = Boolean(enabled && !installed && !deferredPrompt && config.iosHint && iosManual)
    const isDismissed = Boolean(dismissedInSession || (config.dismissDays > 0 && readDismissedUntil() > now()))
    const mode = canPrompt ? 'native' : canShowIosHint ? 'ios' : 'none'
    const shouldShowPrompt = Boolean(enabled && !installed && !isDismissed && mode !== 'none')
    const showInDrawer = Boolean(enabled && config.showInDrawer && !installed && mode !== 'none')

    return {
      enabled,
      installed,
      canPrompt,
      canShowIosHint,
      dismissed: isDismissed,
      shouldShowPrompt,
      showInDrawer,
      mode,
    }
  }

  function notifyState() {
    const snapshot = getState()
    stateListeners.forEach((fn) => {
      try {
        fn(snapshot)
      } catch (err) {
        console.error('[appshell] install listener falhou', err)
      }
    })
  }

  function emitEvent(event) {
    eventListeners.forEach((fn) => {
      try {
        fn(event)
      } catch (err) {
        console.error('[appshell] install event listener falhou', err)
      }
    })
  }

  function onBeforeInstallPrompt(event) {
    if (!config.enabled) return
    if (typeof event?.preventDefault === 'function') {
      event.preventDefault()
    }
    deferredPrompt = event
    notifyState()
    const snapshot = getState()
    if (snapshot.shouldShowPrompt) {
      emitEvent({ type: 'install-available', mode: snapshot.mode })
    }
  }

  function onAppInstalled() {
    deferredPrompt = null
    installed = true
    dismissedInSession = false
    clearDismissedUntil()
    notifyState()
    if (config.enabled) {
      emitEvent({ type: 'installed' })
    }
  }

  function onStandaloneChange(event) {
    if (event?.matches) {
      installed = true
      deferredPrompt = null
      notifyState()
    }
  }

  function attachListeners() {
    if (!win || listenersAttached || !config.enabled) return
    listenersAttached = true
    win.addEventListener?.('beforeinstallprompt', onBeforeInstallPrompt)
    win.addEventListener?.('appinstalled', onAppInstalled)
    if (typeof win.matchMedia === 'function') {
      try {
        standaloneMedia = win.matchMedia('(display-mode: standalone)')
        standaloneMedia?.addEventListener?.('change', onStandaloneChange)
      } catch {
        standaloneMedia = null
      }
    }
  }

  function detachListeners() {
    if (!win || !listenersAttached) return
    listenersAttached = false
    win.removeEventListener?.('beforeinstallprompt', onBeforeInstallPrompt)
    win.removeEventListener?.('appinstalled', onAppInstalled)
    standaloneMedia?.removeEventListener?.('change', onStandaloneChange)
    standaloneMedia = null
  }

  if (config.enabled) {
    attachListeners()
  }

  return {
    use(nextConfig) {
      config = validateInstallPrompt(nextConfig, 'installService')
      installed = isStandaloneMode(win, nav)
      if (!config.enabled) {
        deferredPrompt = null
        detachListeners()
      } else {
        attachListeners()
      }
      notifyState()
      return { ...config }
    },

    getConfig: () => ({ ...config }),
    getState,
    isEnabled: () => Boolean(config.enabled),
    isInstalled: () => Boolean(installed),
    canPrompt: () => getState().canPrompt,
    shouldShowPrompt: () => getState().shouldShowPrompt,

    subscribe(fn) {
      stateListeners.add(fn)
      fn(getState())
      return () => stateListeners.delete(fn)
    },

    onEvent(fn) {
      eventListeners.add(fn)
      return () => eventListeners.delete(fn)
    },

    async promptInstall() {
      const current = getState()
      if (!current.enabled || current.installed) {
        return { outcome: 'unavailable' }
      }
      if (!deferredPrompt) {
        if (current.canShowIosHint) {
          return { outcome: 'ios-instructions' }
        }
        return { outcome: 'unavailable' }
      }

      const promptEvent = deferredPrompt
      deferredPrompt = null
      try {
        await promptEvent.prompt?.()
        const choice = await promptEvent.userChoice
        const outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed'
        if (outcome === 'accepted') {
          dismissedInSession = false
          clearDismissedUntil()
          notifyState()
          emitEvent({ type: 'install-accepted' })
        } else {
          dismissedInSession = true
          if (config.dismissDays > 0) {
            writeDismissedUntil(now() + config.dismissDays * DAY_MS)
          }
          notifyState()
          emitEvent({ type: 'install-dismissed', source: 'native' })
        }
        return { outcome }
      } catch {
        notifyState()
        return { outcome: 'unavailable' }
      }
    },

    dismiss() {
      if (!config.enabled) return
      dismissedInSession = true
      if (config.dismissDays > 0) {
        writeDismissedUntil(now() + config.dismissDays * DAY_MS)
      }
      notifyState()
      emitEvent({ type: 'install-dismissed', source: 'banner' })
    },

    resetDismissal() {
      dismissedInSession = false
      clearDismissedUntil()
      notifyState()
    },

    destroy() {
      detachListeners()
      deferredPrompt = null
      stateListeners.clear()
      eventListeners.clear()
    },
  }
}

export const installService = createInstallService()
