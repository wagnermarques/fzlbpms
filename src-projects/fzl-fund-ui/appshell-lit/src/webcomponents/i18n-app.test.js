// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FzlLocaleController } from '@fzl/webcomponents-lit/controllers'
import { demoCatalogs } from '../../demo/locales.js'
import { i18nService } from '../services/i18n-service.js'
import { resolveRouteCrumbs } from './app-crumb.js'
import './app-clock.js'
import './app-header.js'
import './app-version.js'
import './config-accessibility-view.js'
import './config-backend-view.js'
import './config-language-view.js'
import './config-notifications-view.js'
import './config-organization-view.js'
import './config-privacy-view.js'
import './config-wake-lock-view.js'
import './connection-status.js'
import './consent-banner.js'
import './not-found-view.js'
import './user-status.js'

describe('App-wide reactive i18n across AppShell & Web Components', () => {
  const mounted = []

  function mount(tag, props = {}) {
    const el = document.createElement(tag)
    Object.assign(el, props)
    document.body.appendChild(el)
    mounted.push(el)
    return el
  }

  beforeEach(() => {
    i18nService.setLocale('pt-BR')
  })

  afterEach(() => {
    while (mounted.length) {
      mounted.pop().remove()
    }
    i18nService.setLocale('pt-BR')
    document.documentElement.lang = 'pt-BR'
    document.documentElement.dir = 'ltr'
  })

  it('re-renderiza views e chrome do AppShell imediatamente ao trocar para en-US e es-ES', async () => {
    const header = mount('app-header')
    const crumb = mount('app-crumb', { path: 'Início / Config / Backend' })
    const a11yView = mount('config-accessibility-view')
    const backendView = mount('config-backend-view')
    const consent = mount('consent-banner')
    const notFound = mount('not-found-view', { path: 'x' })
    const userStatus = mount('user-status')
    const clock = mount('app-clock')

    await Promise.all([
      header.updateComplete,
      crumb.updateComplete,
      a11yView.updateComplete,
      backendView.updateComplete,
      consent.updateComplete,
      notFound.updateComplete,
      userStatus.updateComplete,
      clock.updateComplete,
    ])

    expect(crumb.shadowRoot.querySelector('.back-btn')?.textContent).toContain('Voltar')
    expect(a11yView.shadowRoot.querySelector('h1')?.textContent).toBe('Acessibilidade')
    expect(consent.shadowRoot.textContent).toContain('Aceitar')
    expect(notFound.shadowRoot.querySelector('h1')?.textContent).toBe('Página não encontrada')
    expect(userStatus.shadowRoot.textContent).toContain('Entrar')

    // Troca ao vivo para en-US (sem recarregar)
    i18nService.setLocale('en-US')
    await Promise.all([
      header.updateComplete,
      crumb.updateComplete,
      a11yView.updateComplete,
      backendView.updateComplete,
      consent.updateComplete,
      notFound.updateComplete,
      userStatus.updateComplete,
      clock.updateComplete,
    ])

    expect(crumb.shadowRoot.querySelector('.back-btn')?.textContent).toContain('Back')
    expect(crumb.shadowRoot.querySelector('nav')?.getAttribute('aria-label')).toBe('Breadcrumb navigation')
    expect(a11yView.shadowRoot.querySelector('h1')?.textContent).toBe('Accessibility')
    expect(consent.shadowRoot.textContent).toContain('Decline')
    expect(notFound.shadowRoot.querySelector('h1')?.textContent).toBe('Page not found')
    expect(notFound.shadowRoot.textContent).toContain('Go to home')
    expect(userStatus.shadowRoot.textContent).toContain('Sign In')

    // Troca ao vivo para es-ES
    i18nService.setLocale('es-ES')
    await Promise.all([
      crumb.updateComplete,
      a11yView.updateComplete,
      consent.updateComplete,
      notFound.updateComplete,
      userStatus.updateComplete,
    ])

    expect(crumb.shadowRoot.querySelector('.back-btn')?.textContent).toContain('Volver')
    expect(a11yView.shadowRoot.querySelector('h1')?.textContent).toBe('Accesibilidad')
    expect(header.shadowRoot.querySelector('md-icon-button')?.getAttribute('aria-label')).toBe('Menú')
    expect(consent.shadowRoot.textContent).toContain('Rechazar')
    expect(notFound.shadowRoot.querySelector('h1')?.textContent).toBe('Página no encontrada')
    expect(userStatus.shadowRoot.textContent).toContain('Iniciar Sesión')
  })

  it('resolveRouteCrumbs traduz breadcrumbs estruturais do shell e rotas com labelKey', () => {
    const routes = [
      {
        name: 'custom-route',
        crumb: [{ labelKey: 'demo.drawer.ibgeExplorer' }],
      },
    ]
    i18nService.use({ catalogs: demoCatalogs })

    i18nService.setLocale('en-US')
    expect(resolveRouteCrumbs({ name: 'config-acessibilidade' })).toEqual([
      { label: 'Home', href: '#/' },
      { label: 'Settings' },
      { label: 'Accessibility' },
    ])
    expect(resolveRouteCrumbs({ name: 'custom-route' }, routes)).toEqual([
      { label: 'Home', href: '#/' },
      { label: 'IBGE Mesh Explorer' },
    ])

    i18nService.setLocale('es-ES')
    expect(resolveRouteCrumbs({ name: 'config-privacidade' })).toEqual([
      { label: 'Inicio', href: '#/' },
      { label: 'Configuración' },
      { label: 'Privacidad' },
    ])
  })

  it('FzlLocaleController acompanha atributos [lang]/[dir] ancestrais e evento fzl:locale-change', async () => {
    const wrapper = document.createElement('div')
    wrapper.setAttribute('lang', 'en-US')
    const host = document.createElement('div')
    wrapper.appendChild(host)
    document.body.appendChild(wrapper)
    mounted.push(wrapper)

    const requestUpdate = vi.fn()
    const ctrl = new FzlLocaleController(
      Object.assign(host, { requestUpdate }),
      {
        dictionary: {
          'pt-BR': { back: 'Voltar' },
          'en-US': { back: 'Back' },
          'es-ES': { back: 'Volver' },
        },
      },
    )
    ctrl.hostConnected()

    expect(ctrl.locale).toBe('en-US')
    expect(ctrl.dir).toBe('ltr')
    expect(ctrl.t('back')).toBe('Back')

    wrapper.setAttribute('lang', 'ar-SA')
    await Promise.resolve()
    await new Promise((r) => setTimeout(r, 0))

    expect(ctrl.locale).toBe('ar-SA')
    expect(ctrl.dir).toBe('rtl')
    expect(requestUpdate).toHaveBeenCalled()

    wrapper.removeAttribute('lang')
    i18nService.setLocale('es-ES')
    await new Promise((r) => setTimeout(r, 0))
    expect(ctrl.locale).toBe('es-ES')
    expect(ctrl.t('back')).toBe('Volver')

    ctrl.hostDisconnected()
  })
})
