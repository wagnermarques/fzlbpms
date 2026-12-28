import { LitElement, css, html } from 'lit'
import '../src/styles/theme.css'
import './home-view.js'
import './components/components-view.js'
import './developers-view.js'
import './controllers/controllers-view.js'
import './a11y-tests/a11y-overview-view.js'
import './a11y-tests/a11y-structure-view.js'
import './a11y-tests/a11y-forms-media-view.js'
import './a11y-tests/a11y-keyboard-focus-view.js'
import './a11y-tests/a11y-aria-live-view.js'
import './a11y-tests/a11y-reflow-spacing-view.js'
import { catalog, findComponent } from './components/catalog.js'
import { controllers, findController } from './controllers/catalog.js'
import { demoCatalogs } from './locales.js'
import { createAppShell, I18nController, i18nService, pattern, t } from '../src/index.js'

class DemoLocaleSwitcher extends LitElement {
  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      margin-right: 4px;
    }
    .group {
      display: inline-flex;
      gap: 2px;
    }
    button {
      background: transparent;
      border: 1px solid var(--md-sys-color-outline-variant, #cac4cf);
      color: var(--md-sys-color-on-surface-variant, #49454f);
      border-radius: 6px;
      padding: 4px 7px;
      font-size: 0.72rem;
      font-weight: 600;
      cursor: pointer;
      line-height: 1.2;
    }
    button[aria-pressed='true'] {
      background: var(--md-sys-color-primary-container, #eaddff);
      color: var(--md-sys-color-on-primary-container, #21005d);
      border-color: var(--md-sys-color-primary, #6750a4);
    }
    button:focus-visible {
      outline: 2px solid var(--md-sys-color-primary, #6750a4);
      outline-offset: 1px;
    }
  `

  constructor() {
    super()
    this._i18n = new I18nController(this)
  }

  render() {
    const activeLocale = this._i18n.locale
    return html`
      <div class="group" role="group" aria-label=${this._i18n.t('demo.localeSwitcherAria')}>
        ${i18nService.getSupportedLocales().map((loc) => {
          const shortCode = loc.code.split('-')[0].toUpperCase()
          const isSelected = activeLocale === loc.code
          return html`
            <button
              type="button"
              aria-pressed=${isSelected ? 'true' : 'false'}
              title=${loc.label}
              @click=${() => i18nService.setLocale(loc.code)}
            >
              ${shortCode}
            </button>
          `
        })}
      </div>
    `
  }
}

if (!customElements.get('demo-locale-switcher')) {
  customElements.define('demo-locale-switcher', DemoLocaleSwitcher)
}

// Só o que é código. Título, analytics, chave do push... estão no
// appshell.config.js, e o createAppShell() os recebe pelo build.
createAppShell({
  mount: '#app',
  home: () => html`<home-view></home-view>`,
  i18n: {
    catalogs: demoCatalogs,
  },
  invites: {
    enabled: true,
    defaultTtlHours: 72,
    allowMultiUseLinks: true,
    showInDrawer: true,
    purposes: {
      'workspace-member': {
        labelKey: 'demo.invites.purposes.workspaceMember',
        icon: 'group_add',
        roles: [
          { value: 'viewer', labelKey: 'demo.invites.roles.viewer' },
          { value: 'editor', labelKey: 'demo.invites.roles.editor' },
          { value: 'admin', labelKey: 'demo.invites.roles.admin' },
        ],
        defaultRole: 'editor',
        requireAuthToAccept: true,
        strictEmailMatch: 'warn',
        resolveRedirect: () => '#/developers',
      },
      'document-review': {
        labelKey: 'demo.invites.purposes.documentReview',
        icon: 'rate_review',
        roles: [
          { value: 'reviewer', labelKey: 'demo.invites.roles.reviewer' },
          { value: 'approver', labelKey: 'demo.invites.roles.approver' },
        ],
        defaultRole: 'reviewer',
        requireAuthToAccept: true,
        strictEmailMatch: 'warn',
        resolveRedirect: () => '#/componentes/document-reader',
      },
      'webrtc-call': {
        labelKey: 'demo.invites.purposes.webrtcCall',
        icon: 'video_call',
        requireAuthToAccept: false,
        allowMultiUse: true,
        defaultTtlHours: 2,
        channels: ['copy', 'whatsapp', 'telegram', 'qr', 'native'],
        resolveRedirect: () => '#/config/webrtc',
      },
    },
  },
  headerActions: () => html`<demo-locale-switcher></demo-locale-switcher>`,
  // Documentação viva e playground dos web components (demo/components/).
  routes: [
    {
      name: 'componentes',
      match: pattern('componentes'),
      title: () => t('demo.routes.componentes'),
      crumb: () => [{ label: t('demo.routes.componentes') }],
      render: () => html`<components-view></components-view>`,
    },
    {
      name: 'componente',
      match: (segments, query) =>
        pattern('componentes/:id/:impl')(segments, query) ?? pattern('componentes/:id')(segments, query),
      title: ({ params }) => findComponent(params.id)?.name ?? t('demo.routes.componenteFallback'),
      crumb: ({ params }) => [
        { label: t('demo.routes.componentes'), href: '#/componentes' },
        { label: findComponent(params.id)?.name ?? params.id },
      ],
      render: ({ params }) =>
        html`<component-docs-view .component=${findComponent(params.id)} .implId=${params.impl}></component-docs-view>`,
    },
    // Documentação dos controllers extensíveis (@fzl/webcomponents-lit/controllers)
    {
      name: 'controllers',
      match: pattern('controllers'),
      title: () => t('demo.routes.controllers'),
      crumb: () => [{ label: t('demo.routes.controllers') }],
      render: () => html`<controllers-view></controllers-view>`,
    },
    {
      name: 'controller',
      match: pattern('controllers/:id'),
      title: ({ params }) => findController(params.id)?.name ?? t('demo.routes.controllerFallback'),
      crumb: ({ params }) => [
        { label: t('demo.routes.controllers'), href: '#/controllers' },
        { label: findController(params.id)?.name ?? params.id },
      ],
      render: ({ params }) => html`<controller-docs-view .controllerId=${params.id}></controller-docs-view>`,
    },
    // Compatibilidade com rotas legadas do showcase: redireciona para a visão viva dos componentes
    {
      name: 'showcase',
      match: pattern('showcase'),
      title: () => t('demo.routes.componentes'),
      crumb: () => [{ label: t('demo.routes.componentes') }],
      render: () => html`<components-view></components-view>`,
    },
    {
      name: 'showcase-component',
      match: pattern('showcase/:id'),
      title: ({ params }) => findComponent(params.id)?.name ?? t('demo.routes.componenteFallback'),
      crumb: ({ params }) => [
        { label: t('demo.routes.componentes'), href: '#/componentes' },
        { label: findComponent(params.id)?.name ?? params.id },
      ],
      render: ({ params }) =>
        html`<component-docs-view .component=${findComponent(params.id)}></component-docs-view>`,
    },
    // Rota dedicada para o Explorador de Malhas Territoriais IBGE & SIG
    {
      name: 'mapas',
      match: pattern('mapas'),
      title: () => t('demo.routes.mapas'),
      crumb: () => [{ label: t('demo.routes.mapasCrumb') }],
      render: () => {
        import('@fzl/webcomponents-lit/geo-explorer')
        return html`
          <div style="height: calc(100vh - 110px); min-height: 600px; padding: 12px; box-sizing: border-box;">
            <fzl-geo-explorer style="width: 100%; height: 100%;"></fzl-geo-explorer>
          </div>
        `
      },
    },
    // Rota dedicada para a página de Infraestrutura de Componentes (Dijit / dojo/store)
    {
      name: 'developers',
      match: (segments, query) =>
        pattern('developers')(segments, query) ?? pattern('desenvolvedores')(segments, query),
      title: () => t('demo.routes.developers'),
      crumb: () => [{ label: t('demo.routes.developersCrumb') }],
      render: () => html`<developers-view></developers-view>`,
    },
    // Rotas de Testes Específicos de Acessibilidade (ARC Toolkit / WCAG 2.2 / LBI)
    {
      name: 'testes-acessibilidade',
      match: pattern('testes-acessibilidade'),
      title: () => t('demo.routes.a11yOverview'),
      crumb: () => [{ label: t('demo.routes.a11yOverviewCrumb') }],
      render: () => html`<a11y-overview-view></a11y-overview-view>`,
    },
    {
      name: 'testes-acessibilidade-estrutura',
      match: pattern('testes-acessibilidade/estrutura'),
      title: () => t('demo.routes.a11yStructure'),
      crumb: () => [
        { label: t('demo.routes.a11yOverviewCrumb'), href: '#/testes-acessibilidade' },
        { label: t('demo.routes.a11yStructureCrumb') },
      ],
      render: () => html`<a11y-structure-view></a11y-structure-view>`,
    },
    {
      name: 'testes-acessibilidade-formularios-midia',
      match: pattern('testes-acessibilidade/formularios-midia'),
      title: () => t('demo.routes.a11yFormsMedia'),
      crumb: () => [
        { label: t('demo.routes.a11yOverviewCrumb'), href: '#/testes-acessibilidade' },
        { label: t('demo.routes.a11yFormsMediaCrumb') },
      ],
      render: () => html`<a11y-forms-media-view></a11y-forms-media-view>`,
    },
    {
      name: 'testes-acessibilidade-teclado-foco',
      match: pattern('testes-acessibilidade/teclado-foco'),
      title: () => t('demo.routes.a11yKeyboardFocus'),
      crumb: () => [
        { label: t('demo.routes.a11yOverviewCrumb'), href: '#/testes-acessibilidade' },
        { label: t('demo.routes.a11yKeyboardFocusCrumb') },
      ],
      render: () => html`<a11y-keyboard-focus-view></a11y-keyboard-focus-view>`,
    },
    {
      name: 'testes-acessibilidade-aria-live',
      match: pattern('testes-acessibilidade/aria-live'),
      title: () => t('demo.routes.a11yAriaLive'),
      crumb: () => [
        { label: t('demo.routes.a11yOverviewCrumb'), href: '#/testes-acessibilidade' },
        { label: t('demo.routes.a11yAriaLiveCrumb') },
      ],
      render: () => html`<a11y-aria-live-view></a11y-aria-live-view>`,
    },
    {
      name: 'testes-acessibilidade-reflow-spacing',
      match: pattern('testes-acessibilidade/reflow-spacing'),
      title: () => t('demo.routes.a11yReflowSpacing'),
      crumb: () => [
        { label: t('demo.routes.a11yOverviewCrumb'), href: '#/testes-acessibilidade' },
        { label: t('demo.routes.a11yReflowSpacingCrumb') },
      ],
      render: () => html`<a11y-reflow-spacing-view></a11y-reflow-spacing-view>`,
    },
  ],
  drawer: {
    sections: [
      {
        id: 'a11y-tests',
        labelKey: 'demo.drawer.a11ySection',
        items: [
          { labelKey: 'demo.drawer.a11yHub', icon: 'accessibility_new', href: '#/testes-acessibilidade' },
          { labelKey: 'demo.drawer.a11yStructure', icon: 'account_tree', href: '#/testes-acessibilidade/estrutura' },
          { labelKey: 'demo.drawer.a11yForms', icon: 'input', href: '#/testes-acessibilidade/formularios-midia' },
          { labelKey: 'demo.drawer.a11yKeyboard', icon: 'keyboard', href: '#/testes-acessibilidade/teclado-foco' },
          { labelKey: 'demo.drawer.a11yAria', icon: 'record_voice_over', href: '#/testes-acessibilidade/aria-live' },
          { labelKey: 'demo.drawer.a11yReflow', icon: 'aspect_ratio', href: '#/testes-acessibilidade/reflow-spacing' },
        ],
      },
      {
        id: 'compliance',
        labelKey: 'demo.drawer.complianceSection',
        items: [
          { labelKey: 'demo.drawer.complianceOverview', icon: 'verified_user', href: '#/conformidade' },
          {
            labelKey: 'demo.drawer.complianceSecureDev',
            icon: 'security',
            href: '#/conformidade/desenvolvimento-seguro',
          },
          {
            labelKey: 'demo.drawer.compliancePrivacy',
            icon: 'privacy_tip',
            href: '#/conformidade/privacidade-dados',
          },
          {
            labelKey: 'demo.drawer.complianceGovernance',
            icon: 'shield',
            href: '#/conformidade/governanca-resiliencia',
          },
          {
            labelKey: 'demo.drawer.complianceSectoral',
            icon: 'policy',
            href: '#/conformidade/setorial-acessibilidade',
          },
        ],
      },
      {
        id: 'developers',
        labelKey: 'demo.drawer.developersSection',
        items: [
          { labelKey: 'demo.drawer.infraComponents', icon: 'terminal', href: '#/developers' },
        ],
      },
      {
        id: 'controllers',
        labelKey: 'demo.drawer.controllersSection',
        items: [
          { labelKey: 'demo.drawer.allControllers', icon: 'account_tree', href: '#/controllers' },
          ...controllers.map((controller) => ({
            label: controller.name,
            icon: controller.icon,
            href: `#/controllers/${controller.id}`,
          })),
        ],
      },
      {
        id: 'gis',
        labelKey: 'demo.drawer.gisSection',
        items: [
          { labelKey: 'demo.drawer.ibgeExplorer', icon: 'map', href: '#/mapas' },
        ],
      },
      {
        id: 'componentes',
        labelKey: 'demo.drawer.componentsSection',
        items: [
          { labelKey: 'demo.drawer.allComponents', icon: 'widgets', href: '#/componentes' },
          ...catalog.map((component) => ({
            label: component.name,
            icon: component.icon,
            href: `#/componentes/${component.id}`,
          })),
        ],
      },
    ],
  },
  // A demo não tem backend — onSubscribe só mostra a inscrição que um app
  // de verdade enviaria ao servidor. Para testar a chegada de um push, use
  // o botão "Push" do Chrome DevTools (Application > Service workers) no
  // `npm run serve`.
  push: {
    onSubscribe: (subscription) => console.log('[demo] guardar no backend:', subscription),
    onUnsubscribe: (subscription) => console.log('[demo] apagar do backend:', subscription.endpoint),
  },
  // Eventos do shell (lista completa em SHELL_EVENTS). Aqui só logam; um
  // app de verdade carrega/limpa dados do usuário, pausa a fila de
  // sincronização sem rede, recarrega a tela quando o PWA volta ao
  // primeiro plano... `debug: true` loga todos sem precisar listá-los.
  on: {
    'shell:ready': () => console.log('[demo] shell pronto'),
    'auth:login': ({ user, reason }) => console.log(`[demo] login de ${user.email} (${reason})`),
    'auth:logout': ({ user, reason }) => console.log(`[demo] logout de ${user.email} (${reason})`),
    'auth:signup': ({ user }) => console.log(`[demo] conta nova: ${user.email}`),
    'network:online': ({ kind }) => console.log(`[demo] conexão voltou${kind ? ` (${kind})` : ''}`),
    'network:offline': () => console.log('[demo] conexão caiu'),
    'network:change': ({ kind }) => console.log(`[demo] rede agora é ${kind}`),
    'route:change': ({ name, params, initial }) => console.log(`[demo] rota ${name}`, params, initial ? '(inicial)' : ''),
    'app:visible': () => console.log('[demo] app em primeiro plano'),
    'app:hidden': () => console.log('[demo] app em segundo plano'),
    'pwa:update-available': () => console.log('[demo] versão nova disponível'),
    'pwa:offline-ready': () => console.log('[demo] pronto para uso offline'),
    'pwa:installed': () => console.log('[demo] app instalado'),
    'consent:change': ({ consent }) => console.log(`[demo] consentimento: ${consent}`),
    'a11y:change': ({ preferences }) => console.log('[demo] acessibilidade:', preferences),
    'notification:new': ({ notification }) => console.log(`[demo] notificação: ${notification.title}`),
    'push:permission-change': ({ permission }) => console.log(`[demo] permissão de push: ${permission}`),
    'push:subscribed': () => console.log('[demo] push ativado'),
    'push:unsubscribed': () => console.log('[demo] push desativado'),
    'push:subscription-change': () => console.log('[demo] inscrição de push renovada'),
    'push:received': ({ title, body }) => console.log(`[demo] push recebido: ${title} — ${body}`),
    'push:clicked': ({ url, action }) => console.log(`[demo] push clicado (url: ${url}, ação: ${action})`),
    'backend:reachable': ({ backend }) => console.log(`[demo] backend ${backend} respondendo`),
    'backend:unreachable': ({ backend, error }) => console.log(`[demo] backend ${backend} fora: ${error}`),
    'backend:unauthorized': ({ backend }) => console.log(`[demo] backend ${backend}: 401, mandar para o login`),
    'wakelock:acquired': () => console.log('[demo] wake lock ativado (tela mantida acesa)'),
    'wakelock:released': ({ reason }) => console.log(`[demo] wake lock liberado (${reason})`),
    'wakelock:error': ({ error }) => console.log(`[demo] wake lock recusado (${error.name}: ${error.message})`),
    'wakelock:change': ({ enabled }) => console.log(`[demo] preferência de tela ativa: ${enabled}`),
    'webrtc:call-started': ({ roomId, mode }) => console.log(`[demo] WebRTC chamada iniciada (sala=${roomId}, modo=${mode})`),
    'webrtc:call-ended': ({ roomId, reason }) => console.log(`[demo] WebRTC chamada encerrada (sala=${roomId}, motivo=${reason})`),
    'webrtc:peer-connected': ({ peerId }) => console.log(`[demo] WebRTC peer conectado: ${peerId ?? '-'}`),
    'webrtc:peer-disconnected': ({ peerId }) => console.log(`[demo] WebRTC peer desconectado: ${peerId ?? '-'}`),
    'webrtc:data-received': ({ channel, kind }) => console.log(`[demo] WebRTC dados recebidos (${channel ?? 'default'}/${kind ?? 'text'})`),
    'webrtc:error': ({ error }) => console.log(`[demo] WebRTC erro (${error?.name}: ${error?.message})`),
    'invite:created': ({ invitation, url }) => console.log(`[demo] Convite criado (${invitation.purpose}): ${url}`),
    'invite:received': ({ invitation }) => console.log(`[demo] Convite recebido (${invitation.purpose})`),
    'invite:accepted': ({ invitation, redirectTo }) => console.log(`[demo] Convite aceito (${invitation.purpose}) -> ${redirectTo ?? ''}`),
    'invite:declined': ({ invitation }) => console.log(`[demo] Convite recusado (${invitation.purpose})`),
    'invite:revoked': ({ invitation }) => console.log(`[demo] Convite revogado (${invitation.id})`),
    'invite:error': ({ action, error }) => console.log(`[demo] Erro em convite (${action}):`, error),
  },
})
