/**
 * Dictionary of localized UI strings keyed by BCP-47 locale tag
 * (or base language subtag such as `"pt"`, `"en"`, `"es"`).
 */
export type FzlLocaleDictionary<
  T extends Record<string, string> = Record<string, string>,
> = Record<string, T>

const RTL_LANGUAGE_SUBTAGS = new Set([
  'ar',
  'arc',
  'dv',
  'fa',
  'ha',
  'he',
  'iw',
  'khw',
  'ks',
  'ku',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
])

function normalizeLocaleTag(tag: string | null | undefined): string {
  return String(tag ?? '')
    .trim()
    .replace(/_/g, '-')
}

function getParentAcrossShadow(node: Element): Element | null {
  if (node.parentElement) {
    return node.parentElement
  }
  const root = typeof node.getRootNode === 'function' ? node.getRootNode() : null
  if (root && 'host' in root && root.host) {
    if (typeof Element === 'undefined' || root.host instanceof Element) {
      return root.host as Element
    }
  }
  return null
}

function isRtlLanguage(locale: string): boolean {
  const base = normalizeLocaleTag(locale).split('-')[0]?.toLowerCase() ?? ''
  return RTL_LANGUAGE_SUBTAGS.has(base)
}

/**
 * Resolves the effective BCP-47 locale for a DOM element by walking
 * `[lang]` attributes up through light DOM and Shadow DOM hosts, then
 * falling back to `document.documentElement.lang` and finally `fallback`.
 */
export function resolveElementLocale(
  el: Element | null | undefined,
  fallback = 'pt-BR',
): string {
  let curr: Element | null = el ?? null
  while (curr) {
    const lang = normalizeLocaleTag(curr.getAttribute?.('lang'))
    if (lang) {
      return lang
    }
    curr = getParentAcrossShadow(curr)
  }

  if (typeof document !== 'undefined' && document.documentElement) {
    const docLang = normalizeLocaleTag(document.documentElement.getAttribute('lang') || document.documentElement.lang)
    if (docLang) {
      return docLang
    }
  }

  return normalizeLocaleTag(fallback) || 'pt-BR'
}

/**
 * Resolves the effective text direction (`"ltr"` or `"rtl"`) for an element
 * using nearest explicit `[dir]` attributes (crossing Shadow DOM hosts) and
 * deriving RTL automatically for known RTL languages when no element `[dir]` overrides it.
 */
export function resolveElementDirection(
  el: Element | null | undefined,
  locale?: string,
): 'ltr' | 'rtl' {
  const docEl = typeof document !== 'undefined' ? document.documentElement : null
  let curr: Element | null = el ?? null

  while (curr && curr !== docEl) {
    const rawDir = curr.getAttribute?.('dir')?.trim().toLowerCase()
    if (rawDir === 'ltr' || rawDir === 'rtl') {
      return rawDir
    }
    curr = getParentAcrossShadow(curr)
  }

  const effectiveLocale = normalizeLocaleTag(locale) || resolveElementLocale(el, '')
  if (effectiveLocale && isRtlLanguage(effectiveLocale)) {
    return 'rtl'
  }

  if (docEl) {
    const docDir = (docEl.getAttribute('dir') || docEl.dir || '').trim().toLowerCase()
    if (docDir === 'ltr' || docDir === 'rtl') {
      return docDir
    }
  }

  return 'ltr'
}

function findLocaleEntry<T extends Record<string, string>>(
  dictionary: FzlLocaleDictionary<T>,
  targetTag: string,
): T | undefined {
  const normalized = normalizeLocaleTag(targetTag).toLowerCase()
  if (!normalized) return undefined

  const entries = Object.entries(dictionary)

  for (const [key, value] of entries) {
    if (normalizeLocaleTag(key).toLowerCase() === normalized && value) {
      return value
    }
  }

  const base = normalized.split('-')[0]
  if (!base) return undefined

  for (const [key, value] of entries) {
    if (normalizeLocaleTag(key).toLowerCase() === base && value) {
      return value
    }
  }

  for (const [key, value] of entries) {
    if (normalizeLocaleTag(key).toLowerCase().startsWith(`${base}-`) && value) {
      return value
    }
  }

  return undefined
}

/**
 * Resolves a localized string key from a dictionary with graceful fallback:
 * exact locale -> base language -> fallbackLocale -> English -> key name.
 */
export function lookupLocalizedString<T extends Record<string, string>>(
  dictionary: FzlLocaleDictionary<T>,
  locale: string,
  key: keyof T,
  fallbackLocale = 'pt-BR',
): string {
  const candidates = [locale, fallbackLocale, 'en-US', 'en']
  for (const candidate of candidates) {
    const dict = findLocaleEntry(dictionary, candidate)
    const value = dict?.[key]
    if (typeof value === 'string' && value.length > 0) {
      return value
    }
  }
  return String(key)
}
