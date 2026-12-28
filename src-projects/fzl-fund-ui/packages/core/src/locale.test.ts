import { afterEach, describe, expect, it } from 'vitest'
import {
  lookupLocalizedString,
  resolveElementDirection,
  resolveElementLocale,
  type FzlLocaleDictionary,
} from './locale'

type MockRoot = { host: Element }

function makeMockElement({
  lang,
  dir,
  parent = null,
  shadowHost = null,
}: {
  lang?: string
  dir?: string
  parent?: Element | null
  shadowHost?: Element | null
} = {}): Element {
  const attrs = new Map<string, string>()
  if (lang !== undefined) attrs.set('lang', lang)
  if (dir !== undefined) attrs.set('dir', dir)

  const el = {
    parentElement: parent,
    getAttribute(name: string) {
      return attrs.has(name) ? attrs.get(name)! : null
    },
    getRootNode() {
      if (shadowHost) {
        return { host: shadowHost } as unknown as MockRoot & Node
      }
      return el as unknown as Node
    },
  }
  return el as unknown as Element
}

describe('locale helpers (@fzl/core)', () => {
  const origDocument = globalThis.document

  afterEach(() => {
    globalThis.document = origDocument
  })

  it('resolveElementLocale walks light DOM ancestors and ShadowRoot hosts', () => {
    const section = makeMockElement({ lang: 'en-US' })
    const shadowHost = makeMockElement({ parent: section })
    const leaf = makeMockElement({ shadowHost })

    expect(resolveElementLocale(leaf)).toBe('en-US')

    const overrideLeaf = makeMockElement({ lang: 'es_ES', shadowHost })
    expect(resolveElementLocale(overrideLeaf)).toBe('es-ES')
  })

  it('resolveElementLocale falls back to documentElement.lang then fallback', () => {
    const attrs = new Map<string, string>([['lang', 'fr-CA']])
    globalThis.document = {
      documentElement: {
        lang: 'fr-CA',
        dir: '',
        getAttribute: (name: string) => attrs.get(name) ?? null,
      },
    } as unknown as Document

    const orphan = makeMockElement()
    expect(resolveElementLocale(orphan)).toBe('fr-CA')

    attrs.clear()
    ;(globalThis.document.documentElement as unknown as { lang: string }).lang = ''
    expect(resolveElementLocale(orphan, 'es-ES')).toBe('es-ES')
  })

  it('resolveElementDirection honors explicit [dir] and infers RTL for RTL locales', () => {
    const rtlParent = makeMockElement({ dir: 'rtl' })
    const child = makeMockElement({ parent: rtlParent })
    expect(resolveElementDirection(child)).toBe('rtl')

    const rtlLangHost = makeMockElement({ lang: 'ar-SA' })
    expect(resolveElementDirection(rtlLangHost)).toBe('rtl')

    const hebrewEl = makeMockElement({ lang: 'he' })
    expect(resolveElementDirection(hebrewEl)).toBe('rtl')

    const ltrEl = makeMockElement({ lang: 'en-US' })
    expect(resolveElementDirection(ltrEl)).toBe('ltr')
  })

  it('lookupLocalizedString resolves exact -> base language -> fallback -> en -> key', () => {
    const dict: FzlLocaleDictionary<{ back: string; title: string; onlyEn: string }> = {
      'pt-BR': { back: 'Voltar', title: 'Trilha', onlyEn: '' },
      'en-US': { back: 'Back', title: 'Breadcrumb', onlyEn: 'Only English' },
      es: { back: 'Volver', title: 'Ruta', onlyEn: '' },
    }

    expect(lookupLocalizedString(dict, 'en-US', 'back')).toBe('Back')
    expect(lookupLocalizedString(dict, 'es-ES', 'back')).toBe('Volver')
    expect(lookupLocalizedString(dict, 'en-GB', 'back')).toBe('Back')
    expect(lookupLocalizedString(dict, 'fr-FR', 'back')).toBe('Voltar')
    expect(lookupLocalizedString(dict, 'fr-FR', 'onlyEn')).toBe('Only English')
    expect(lookupLocalizedString(dict, 'fr-FR', 'missing' as 'back')).toBe('missing')
  })
})
