/**
 * Serviço de Internacionalização (i18n) e Localização (l10n) do Appshell.
 *
 * Gerencia o locale ativo, persistência no localStorage (com prefixo do app),
 * detecção do idioma do navegador, carregamento de catálogos e sincronização
 * com o DOM raiz (<html lang="..." dir="...">) e eventos de shell / fzl:locale-change.
 */
import { DEFAULT_CATALOGS } from '../locales/index.js'
import { storageKey } from '../storage-keys.js'

export const DEFAULT_LOCALE = 'pt-BR'
export const FALLBACK_LOCALE = 'pt-BR'

export const DEFAULT_SUPPORTED_LOCALES = [
  { code: 'pt-BR', label: 'Português (Brasil)', dir: 'ltr' },
  { code: 'en-US', label: 'English (US)', dir: 'ltr' },
  { code: 'es-ES', label: 'Español', dir: 'ltr' },
]

function defaultStorage() {
  return globalThis.localStorage ?? null
}

function resolveKey(keyFn) {
  try {
    return typeof keyFn === 'function' ? keyFn() : storageKey('i18n:locale')
  } catch {
    return 'fzl:i18n:locale'
  }
}

/** Lê o valor de chave aninhada por caminho de pontos ('auth.login') */
export function getNestedValue(obj, path) {
  if (!obj || typeof obj !== 'object') return undefined
  return path.split('.').reduce((curr, step) => (curr && typeof curr === 'object' ? curr[step] : undefined), obj)
}

/**
 * Interpolação de texto simples substituindo marcadores {param}.
 */
export function interpolate(text, params) {
  if (typeof text !== 'string') return text
  if (!params || typeof params !== 'object') return text
  return text.replace(/{([a-zA-Z0-9_]+)}/g, (match, key) => {
    return key in params ? String(params[key]) : match
  })
}

/**
 * Detecta o melhor locale a partir dos idiomas do navegador.
 */
export function detectBrowserLocale(supportedCodes = ['pt-BR', 'en-US', 'es-ES'], nav = globalThis.navigator) {
  if (!nav) return null

  const candidates = nav.languages && nav.languages.length ? nav.languages : [nav.language].filter(Boolean)

  for (const candidate of candidates) {
    // 1. Correspondência exata (ex.: pt-BR)
    const exact = supportedCodes.find((c) => c.toLowerCase() === candidate.toLowerCase())
    if (exact) return exact

    // 2. Correspondência por prefixo de idioma (ex.: pt -> pt-BR)
    const langPrefix = candidate.split('-')[0].toLowerCase()
    const prefixMatch = supportedCodes.find((c) => c.toLowerCase().startsWith(langPrefix))
    if (prefixMatch) return prefixMatch
  }

  return null
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function deepMerge(target, source) {
  const result = isPlainObject(target) ? { ...target } : {}
  if (!isPlainObject(source)) return result

  for (const [key, value] of Object.entries(source)) {
    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], value)
    } else if (isPlainObject(value)) {
      result[key] = deepMerge({}, value)
    } else {
      result[key] = value
    }
  }
  return result
}

function resolvePlural(pluralObj, locale, params) {
  const count = params?.count
  if (typeof count !== 'number' || Number.isNaN(count)) {
    return typeof pluralObj.other === 'string'
      ? pluralObj.other
      : Object.values(pluralObj).find((v) => typeof v === 'string')
  }

  if (count === 0 && typeof pluralObj.zero === 'string') {
    return pluralObj.zero
  }

  let category = 'other'
  try {
    category = new Intl.PluralRules(locale).select(count)
  } catch {
    category = count === 1 ? 'one' : 'other'
  }

  return (
    (typeof pluralObj[category] === 'string' && pluralObj[category]) ||
    (typeof pluralObj.other === 'string' && pluralObj.other) ||
    (typeof pluralObj.one === 'string' && pluralObj.one) ||
    Object.values(pluralObj).find((v) => typeof v === 'string')
  )
}

/**
 * Cria uma instância isolada do i18nService.
 */
export function createI18nService(options = {}) {
  const {
    autoDetect = true,
    storage = defaultStorage(),
    key: keyFn = () => storageKey('i18n:locale'),
    catalogs = DEFAULT_CATALOGS,
  } = options

  let defaultLocale = options.defaultLocale ?? DEFAULT_LOCALE
  let fallbackLocale = options.fallbackLocale ?? FALLBACK_LOCALE
  let supportedList = (options.supportedLocales ?? DEFAULT_SUPPORTED_LOCALES).map((item) =>
    typeof item === 'string' ? { code: item, label: item, dir: 'ltr' } : { ...item },
  )
  let supportedCodes = supportedList.map((item) => item.code)

  const listeners = new Set()
  const loadedCatalogs = {}
  for (const [code, dict] of Object.entries(catalogs || {})) {
    loadedCatalogs[code] = deepMerge({}, dict)
  }

  // Resolução inicial
  function readSavedLocale() {
    try {
      const saved = storage?.getItem(resolveKey(keyFn))
      if (saved && supportedCodes.includes(saved)) {
        return saved
      }
    } catch {
      // Storage indisponível
    }
    return null
  }

  const initialLocale =
    readSavedLocale() ||
    (autoDetect ? detectBrowserLocale(supportedCodes) : null) ||
    defaultLocale ||
    FALLBACK_LOCALE

  let currentLocale = supportedCodes.includes(initialLocale) ? initialLocale : defaultLocale

  function updateDom(locale, dir) {
    if (typeof globalThis.document !== 'undefined' && globalThis.document?.documentElement) {
      globalThis.document.documentElement.lang = locale
      globalThis.document.documentElement.dir = dir
    }
    if (
      typeof globalThis.window !== 'undefined' &&
      typeof globalThis.window.dispatchEvent === 'function' &&
      typeof globalThis.CustomEvent === 'function'
    ) {
      globalThis.window.dispatchEvent(
        new CustomEvent('fzl:locale-change', {
          detail: { locale, dir },
        }),
      )
    }
  }

  function notifyListeners() {
    const meta = supportedList.find((l) => l.code === currentLocale)
    const dir = meta?.dir || 'ltr'
    const payload = { locale: currentLocale, dir }
    listeners.forEach((fn) => {
      try {
        fn(payload)
      } catch (err) {
        console.error('[appshell] erro em listener de i18n:', err)
      }
    })
  }

  // Aplicação inicial no DOM se disponível
  const initialMeta = supportedList.find((l) => l.code === currentLocale) || { dir: 'ltr' }
  updateDom(currentLocale, initialMeta.dir || 'ltr')

  return {
    getLocale() {
      return currentLocale
    },

    getDirection() {
      const meta = supportedList.find((l) => l.code === currentLocale)
      return meta?.dir || 'ltr'
    },

    getSupportedLocales() {
      return [...supportedList]
    },

    setLocale(code) {
      if (!supportedCodes.includes(code)) {
        throw new Error(`i18nService: locale "${code}" não é suportado (use ${supportedCodes.join(', ')})`)
      }

      currentLocale = code
      const dir = this.getDirection()

      try {
        storage?.setItem(resolveKey(keyFn), code)
      } catch {
        // Storage com cota excedida ou restrito
      }

      updateDom(code, dir)
      notifyListeners()
    },

    subscribe(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },

    registerCatalog(code, dict, { notify = true } = {}) {
      if (!isPlainObject(dict)) return
      loadedCatalogs[code] = deepMerge(loadedCatalogs[code] || {}, dict)
      if (notify) {
        notifyListeners()
      }
    },

    registerCatalogs(catalogsMap) {
      if (!isPlainObject(catalogsMap)) return
      for (const [code, dict] of Object.entries(catalogsMap)) {
        if (isPlainObject(dict)) {
          loadedCatalogs[code] = deepMerge(loadedCatalogs[code] || {}, dict)
        }
      }
      notifyListeners()
    },

    use(config = {}) {
      if (!config || typeof config !== 'object') return

      if (Array.isArray(config.supportedLocales) && config.supportedLocales.length > 0) {
        supportedList = config.supportedLocales.map((item) =>
          typeof item === 'string' ? { code: item, label: item, dir: 'ltr' } : { ...item },
        )
        supportedCodes = supportedList.map((item) => item.code)
      }

      if (typeof config.fallbackLocale === 'string' && config.fallbackLocale.trim()) {
        fallbackLocale = config.fallbackLocale.trim()
      }

      if (typeof config.defaultLocale === 'string' && supportedCodes.includes(config.defaultLocale)) {
        defaultLocale = config.defaultLocale
        if (!readSavedLocale() && !detectBrowserLocale(supportedCodes)) {
          currentLocale = defaultLocale
        }
      }

      if (isPlainObject(config.catalogs)) {
        for (const [code, dict] of Object.entries(config.catalogs)) {
          if (isPlainObject(dict)) {
            loadedCatalogs[code] = deepMerge(loadedCatalogs[code] || {}, dict)
          }
        }
      }

      updateDom(currentLocale, this.getDirection())
      notifyListeners()
    },

    t(key, params) {
      const activeDict = loadedCatalogs[currentLocale]
      let value = getNestedValue(activeDict, key)

      // Fallback para idioma padrão caso a chave não exista no locale ativo
      if (value === undefined && currentLocale !== fallbackLocale) {
        const fallbackDict = loadedCatalogs[fallbackLocale]
        value = getNestedValue(fallbackDict, key)
      }

      if (isPlainObject(value)) {
        value = resolvePlural(value, currentLocale, params)
      }

      // Se não encontrou em nenhum lugar, devolve a própria chave
      if (typeof value !== 'string') {
        return key
      }

      return interpolate(value, params)
    },

    formatDate(date, dateOptions) {
      const d = date instanceof Date ? date : new Date(date)
      return new Intl.DateTimeFormat(currentLocale, dateOptions).format(d)
    },

    formatNumber(number, numberOptions) {
      return new Intl.NumberFormat(currentLocale, numberOptions).format(number)
    },

    formatCurrency(amount, currency = 'BRL', currencyOptions = {}) {
      return new Intl.NumberFormat(currentLocale, {
        style: 'currency',
        currency,
        ...currencyOptions,
      }).format(amount)
    },

    formatRelativeTime(value, unit, relativeOptions) {
      return new Intl.RelativeTimeFormat(currentLocale, relativeOptions).format(value, unit)
    },
  }
}

function isTestRuntime() {
  return Boolean(
    globalThis.__vitest_worker__ || (typeof process !== 'undefined' && process.env?.VITEST),
  )
}

export const i18nService = createI18nService({ autoDetect: !isTestRuntime() })

export const t = (key, params) => i18nService.t(key, params)
