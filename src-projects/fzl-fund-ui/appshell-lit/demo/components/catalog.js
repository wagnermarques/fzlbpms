import litManifest from '@fzl/webcomponents-lit/custom-elements.json'
import es6Manifest from '@fzl/webcomponents-es6/custom-elements.json'
import angularManifest from '@fzl/webcomponents-angular/custom-elements.json'
import { appshellManifest } from './manifest.js'

import buttonDoc from '../../../docs/components/button.md?raw'
import crumbDoc from '../../../docs/components/crumb.md?raw'
import cardListDoc from '../../../docs/components/card-list.md?raw'
import cardDoc from '../../../docs/components/card.md?raw'
import readerChapterviewDoc from '../../../docs/components/reader-chapterview.md?raw'
import connectionStatusDoc from '../../../docs/components/connection-status.md?raw'
import appClockDoc from '../../../docs/components/app-clock.md?raw'
import appVersionDoc from '../../../docs/components/app-version.md?raw'
import navAccordionDoc from '../../../docs/components/nav-accordion.md?raw'
import appHeaderDoc from '../../../docs/components/app-header.md?raw'
import appFooterDoc from '../../../docs/components/app-footer.md?raw'
import consentBannerDoc from '../../../docs/components/consent-banner.md?raw'
import userStatusDoc from '../../../docs/components/user-status.md?raw'
import userNotificationsDoc from '../../../docs/components/user-notifications.md?raw'
import webPushDoc from '../../../docs/components/web-push.md?raw'
import avatarUploadDoc from '../../../docs/components/avatar-upload.md?raw'
import geoExplorerDoc from '../../../docs/components/geo-explorer.md?raw'
import geoMapDoc from '../../../docs/components/geo-map.md?raw'
import geoLayerManagerDoc from '../../../docs/components/geo-layer-manager.md?raw'
import geoBasemapSelectorDoc from '../../../docs/components/geo-basemap-selector.md?raw'
import geoLegendDoc from '../../../docs/components/geo-legend.md?raw'
import geoFeatureDetailsDoc from '../../../docs/components/geo-feature-details.md?raw'
import geoZoomInspectorDoc from '../../../docs/components/geo-zoom-inspector.md?raw'
import formDoc from '../../../docs/components/form.md?raw'
import textInputDoc from '../../../docs/components/text-input.md?raw'
import numberInputDoc from '../../../docs/components/number-input.md?raw'
import selectDoc from '../../../docs/components/select.md?raw'
import checkboxDoc from '../../../docs/components/checkbox.md?raw'
import sliderDoc from '../../../docs/components/slider.md?raw'
import dataGridDoc from '../../../docs/components/data-grid.md?raw'
import readerMarkBarDoc from '../../../docs/components/reader-mark-bar.md?raw'
import documentReaderDoc from '../../../docs/components/document-reader.md?raw'
import interviewTranscriberDoc from '../../../docs/components/interview-transcriber.md?raw'
import contactPickerDoc from '../../../docs/components/contact-picker.md?raw'
import cameraCaptureDoc from '../../../docs/components/camera-capture.md?raw'
import audioCaptureDoc from '../../../docs/components/audio-capture.md?raw'
import documentPickerDoc from '../../../docs/components/document-picker.md?raw'
import fileManagerDoc from '../../../docs/components/file-manager.md?raw'
import socialLoginDoc from '../../../docs/components/social-login.md?raw'
import richTextEditorDoc from '../../../docs/components/rich-text-editor.md?raw'
import webrtcCallDoc from '../../../docs/components/webrtc-call.md?raw'
import webrtcDeviceCheckDoc from '../../../docs/components/webrtc-device-check.md?raw'
import webrtcDataChannelDoc from '../../../docs/components/webrtc-data-channel.md?raw'
import inviteComposerDoc from '../../../docs/components/invite-composer.md?raw'
import inviteAcceptDoc from '../../../docs/components/invite-accept.md?raw'
import inviteManagerDoc from '../../../docs/components/invite-manager.md?raw'
import calendarDoc from '../../../docs/components/calendar.md?raw'
import miniCalendarDoc from '../../../docs/components/mini-calendar.md?raw'
import availabilityGridDoc from '../../../docs/components/availability-grid.md?raw'
import googleDocEditorDoc from '../../../docs/components/google-doc-editor.md?raw'

function demoLocalDateKey(offsetDays = 0) {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, 12, 0, 0, 0)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Categorias taxonômicas para classificação dos Web Components do ecossistema FZL. */
export const componentCategories = [
  {
    id: 'mobile',
    name: 'Mobile & Dispositivos Nativos',
    shortLabel: 'Mobile',
    icon: 'smartphone',
    emoji: '📱',
    description:
      'Integração direta com recursos de hardware do celular e APIs W3C modernas (Contact Picker, MediaDevices, Web Push) com fallback elegante para desktop.',
  },
  {
    id: 'forms',
    name: 'Formulários & Controles de Entrada',
    shortLabel: 'Formulários',
    icon: 'edit_note',
    emoji: '📝',
    description:
      'Controles de entrada de dados, validação agregada, upload/corte de imagem e botões acessíveis com suporte a disparo typematic.',
  },
  {
    id: 'data',
    name: 'Apresentação de Dados & Grades',
    shortLabel: 'Dados & Grades',
    icon: 'table_chart',
    emoji: '📊',
    description:
      'Exibição estruturada de coleções e tabelas de dados reativas conectadas ao FzlStore (dojo/store), com paginação, busca, ordenação e exportação.',
  },
  {
    id: 'navigation',
    name: 'Navegação & Estrutura de Layout',
    shortLabel: 'Navegação',
    icon: 'explore',
    emoji: '🧭',
    description:
      'Orientação espacial (wayfinding), trilhas estruturais (breadcrumbs), menus sanfonados e barras mestras de cabeçalho e rodapé.',
  },
  {
    id: 'multimedia',
    name: 'Multimídia & Pesquisa Qualitativa',
    shortLabel: 'Multimídia',
    icon: 'mic',
    emoji: '🎙️',
    description:
      'Captura de áudio em alta fidelidade, medição sonora em tempo real (VU Meter), transcrição ao vivo e instrumentação de entrevistas de campo.',
  },
  {
    id: 'geo',
    name: 'Geoespacial & Mapas (GIS)',
    shortLabel: 'Geoespacial',
    icon: 'map',
    emoji: '🗺️',
    description:
      'Visualização cartográfica interativa, gerenciamento de camadas vetoriais, alternador de mapas-base e integração às malhas estatísticas do IBGE.',
  },
  {
    id: 'reader',
    name: 'Conteúdo, Leitura & Estudo Interativo',
    shortLabel: 'Leitor & Conteúdo',
    icon: 'menu_book',
    emoji: '📖',
    description:
      'Leitura imersiva, seleção de texto sem conflito com gestos nativos, barra flutuante arrastável de marcações e seletores de capítulos em chips.',
  },
  {
    id: 'system',
    name: 'Sistema, AppShell & Conformidade (LGPD)',
    shortLabel: 'Sistema & LGPD',
    icon: 'security',
    emoji: '⚙️',
    description:
      'Módulos de infraestrutura da casca da aplicação, gestão de consentimento e privacidade (LGPD/GDPR), telemetria de rede, perfil e relógio.',
  },
]

/** Catálogo da documentação viva (#/componentes). Cada componente aponta
 *  para a sua especificação em docs/components/ (o texto) e para as
 *  implementações do monorepo; a API (atributos, eventos, slots, parts) e
 *  os controles do palco saem do custom-elements.json de cada pacote. */
export const catalog = [
  {
    id: 'button',
    category: 'forms',
    name: 'Button',
    icon: 'smart_button',
    summary:
      'Botão interativo padronizado, acessível e tematizável via Design Tokens (--fzl-*), com suporte a variantes (primary, secondary, danger), escalas de tamanho (sm, md, lg) e estado desabilitado.',
    doc: buttonDoc,
    slotText: 'Salvar',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-button',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/button'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-button',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
      {
        id: 'angular',
        label: 'Angular',
        tag: 'fzl-ng-button',
        packageName: '@fzl/webcomponents-angular',
        manifest: angularManifest,
        load: () => import('@fzl/webcomponents-angular'),
      },
    ],
  },
  {
    id: 'crumb',
    category: 'navigation',
    name: 'Crumb (Breadcrumb)',
    icon: 'linear_scale',
    summary:
      'Trilha de navegação estrutural (WCAG 2.4.8) que exibe o caminho completo da visão atual na navegação e oferece o botão "Voltar" para retornar à visão anterior.',
    doc: crumbDoc,
    slotText: '',
    initialValues: {
      path: 'Início / Componentes / Crumb',
      'back-label': 'Voltar',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-crumb',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/crumb'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-crumb',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
      {
        id: 'angular',
        label: 'Angular',
        tag: 'fzl-ng-crumb',
        packageName: '@fzl/webcomponents-angular',
        manifest: angularManifest,
        load: () => import('@fzl/webcomponents-angular'),
      },
    ],
  },
  {
    id: 'card-list',
    category: 'data',
    name: 'Card List',
    icon: 'dashboard_customize',
    summary:
      'Lista interativa de cards estruturados com suporte a modos de layout (grid, vertical, horizontal), rolagem configurável, ordenação dinâmica, reordenação manual por arrastar-e-soltar / botões acessíveis, filtragem de busca e variação colapsável estilo acordeão com rolagem interna para textos longos.',
    doc: cardListDoc,
    slotText: '',
    initialValues: {
      layout: 'grid',
      'max-height': '500px',
      'allow-sort': true,
      'allow-filter': true,
      'allow-reorder': true,
      'collapsible-cards': true,
      'card-body-max-height': '160px',
      'storage-key': 'fzl-demo-tasks-order',
      'storage-type': 'local',
      'sort-by': '',
      'sort-order': 'asc',
      items: JSON.stringify([
        {
          id: 'task-1',
          title: 'Revisar módulo de Arquitetura Apache Camel',
          subtitle: 'Integração OSGi',
          description: 'Concluir a refatoração das rotas e documentar parâmetros no Blueprint OSGi.',
          category: 'Cursos',
          priority: 'ALTA',
          status: 'EM_ANDAMENTO',
          date: '2026-10-31',
          actionLabel: 'Concluir',
          tags: ['camel', 'karaf']
        },
        {
          id: 'task-2',
          title: 'Pagamento da fatura de serviços Cloud',
          subtitle: 'Infraestrutura AWS',
          description: 'Efetuar pagamento da mensalidade e conciliar notas fiscais no sistema.',
          category: 'Financeiro',
          priority: 'MEDIA',
          status: 'PENDENTE',
          date: '2026-11-05',
          actionLabel: 'Pagar',
          tags: ['financeiro', 'cloud']
        },
        {
          id: 'task-3',
          title: 'Comprar itens de mercado para a semana',
          subtitle: 'Despensa do escritório',
          description: 'Frutas, verduras, café em grãos e itens essenciais de reposição.',
          category: 'Pessoal',
          priority: 'BAIXA',
          status: 'PENDENTE',
          date: '2026-11-02',
          actionLabel: 'Ver lista',
          tags: ['pessoal']
        },
        {
          id: 'task-4',
          title: 'Deploy da nova versão do Appshell',
          subtitle: 'Pipeline CI/CD',
          description: 'Publicar bundle no GitHub Pages e notificar equipe via canal de DevOps.',
          category: 'DevOps',
          priority: 'URGENTE',
          status: 'PENDENTE',
          date: '2026-10-30',
          actionLabel: 'Executar',
          tags: ['deploy', 'release']
        },
        {
          id: 'task-5',
          title: 'Parecer Jurídico & Termos Regulatórios de Fundos',
          subtitle: 'Análise de Enquadramento CVM',
          description: '1. O presente parecer analisa a conformidade do fundo de investimento estruturado sob as resoluções da CVM.\n\n2. Da segregação patrimonial: os ativos integrantes da carteira não se comunicam com o patrimônio da administradora ou custodiante.\n\n3. Do cálculo da cota diária: os critérios de precificação a mercado (Mark-to-Market) devem ser rigorosamente observados ao término de cada dia útil bancário.\n\n4. Dos fatores de risco e disclosure: recomenda-se expressa notificação aos cotistas quanto aos prazos de cotização e liquidação financeira nos resgates extraordinários.',
          category: 'Compliance',
          priority: 'ALTA',
          status: 'EM_ANDAMENTO',
          date: '2026-11-10',
          actionLabel: 'Homologar',
          tags: ['cvm', 'juridico', 'compliance']
        }
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-card-list',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/card-list'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-card-list',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
      {
        id: 'angular',
        label: 'Angular',
        tag: 'fzl-ng-card-list',
        packageName: '@fzl/webcomponents-angular',
        manifest: angularManifest,
        load: () => import('@fzl/webcomponents-angular'),
      },
    ],
  },
  {
    id: 'card',
    category: 'data',
    name: 'Card',
    icon: 'view_agenda',
    summary:
      'Cartão estruturado individual com título, subtítulo, selo de status, modo acordeão retrátil, corpo com rolagem configurável e botão de ação.',
    doc: cardDoc,
    slotText: 'Conteúdo detalhado do cartão com título, selo de status, expansão em acordeão e ação no rodapé.',
    initialValues: {
      title: 'Parecer Técnico #42',
      subtitle: 'Auditoria e Conformidade',
      badge: 'EM_ANDAMENTO',
      'badge-variant': 'info',
      'action-label': 'Abrir',
      collapsible: true,
      expanded: true,
      'body-max-height': '180px',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-card',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/card'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-card',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
      {
        id: 'angular',
        label: 'Angular',
        tag: 'fzl-ng-card',
        packageName: '@fzl/webcomponents-angular',
        manifest: angularManifest,
        load: () => import('@fzl/webcomponents-angular'),
      },
    ],
  },
  {
    id: 'reader-chapterview',
    category: 'reader',
    name: 'Reader ChapterView (Chip)',
    icon: 'label',
    summary:
      'Componente padronizado de chip / tag / badge para leitores, barras de filtros, seleção de capítulos e categorização.',
    doc: readerChapterviewDoc,
    slotText: '',
    initialValues: {
      label: 'Gênesis 1',
      value: 'gen-1',
      count: 31,
      selected: false,
      removable: true,
      disabled: false,
      variant: 'default',
      color: '',
      'remove-aria-label': 'Remover capítulo',
    },
    implementations: [
      {
        id: 'chip',
        label: 'Chip Individual (Lit)',
        tag: 'fzl-reader-chapterview',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/reader-chapterview'),
        initialValues: {
          label: 'Gênesis 1',
          value: 'gen-1',
          count: 31,
          selected: false,
          removable: true,
          disabled: false,
          variant: 'default',
          color: '',
          'remove-aria-label': 'Remover capítulo',
        },
      },
      {
        id: 'group',
        label: 'Grupo de Chips (Lit)',
        tag: 'fzl-reader-chapterview-group',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/reader-chapterview'),
        initialValues: {
          'selection-mode': 'single',
          selected: 'cap-1',
          wrap: true,
          'aria-label': 'Seletor de capítulos e tags',
          items: JSON.stringify([
            { label: 'Gênesis 1', value: 'cap-1', count: 31 },
            { label: 'Gênesis 2', value: 'cap-2', count: 25 },
            { label: 'Gênesis 3', value: 'cap-3', count: 24 },
            { label: 'Doutrina', value: 'tag-doutrina', color: '#1a73e8' },
            { label: 'Oração', value: 'tag-oracao', color: '#1e8e3e' },
            { label: 'Estudo Bíblico', value: 'tag-estudo', color: '#6750a4' },
            { label: 'Tag Removível', value: 'tag-removivel', removable: true },
          ]),
        },
      },
    ],
  },
  {
    id: 'reader-chapterview-group',
    category: 'reader',
    name: 'Reader ChapterView Group',
    icon: 'view_timeline',
    summary:
      'Contêiner de agrupamento para chips com suporte a seleção única/múltipla, navegação roving tabindex e quebra flexível de linha.',
    doc: readerChapterviewDoc,
    slotText: '',
    initialValues: {
      'selection-mode': 'single',
      selected: 'cap-1',
      wrap: true,
      'aria-label': 'Seletor de capítulos e tags',
      items: JSON.stringify([
        { label: 'Gênesis 1', value: 'cap-1', count: 31 },
        { label: 'Gênesis 2', value: 'cap-2', count: 25 },
        { label: 'Gênesis 3', value: 'cap-3', count: 24 },
        { label: 'Doutrina', value: 'tag-doutrina', color: '#1a73e8' },
        { label: 'Oração', value: 'tag-oracao', color: '#1e8e3e' },
        { label: 'Estudo Bíblico', value: 'tag-estudo', color: '#6750a4' },
        { label: 'Tag Removível', value: 'tag-removivel', removable: true },
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-reader-chapterview-group',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/reader-chapterview'),
      },
    ],
  },
  {
    id: 'avatar-upload',
    category: 'forms',
    name: 'Avatar Upload & Crop',
    icon: 'account_circle',
    summary:
      'Web Component acessível para upload e recorte redondo ("crop circular") de fotos de perfil com pan, zoom, rotação e saídas em Data URL e Blob prontas para qualquer backend.',
    doc: avatarUploadDoc,
    slotText: '',
    initialValues: {
      name: 'Wagner Marques',
      size: 130,
      'button-label': 'Alterar foto',
      'crop-title': 'Recortar foto de perfil',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-avatar-upload',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/avatar-upload'),
      },
    ],
  },
  {
    id: 'connection-status',
    category: 'system',
    name: 'Connection Status',
    icon: 'wifi',
    summary:
      'Indicador reativo do estado da conexão de rede (Online / Offline) e do tipo de enlace fornecido pelo networkService, anunciando alterações para leitores de tela (WCAG 4.1.3).',
    doc: connectionStatusDoc,
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'connection-status',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/connection-status.js'),
      },
    ],
  },
  {
    id: 'app-clock',
    category: 'system',
    name: 'App Clock',
    icon: 'schedule',
    summary:
      'Exibe o dia da semana, data e hora local formatados em pt-BR com algarismos tabulares (tabular-nums), atualizando a cada segundo.',
    doc: appClockDoc,
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'app-clock',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/app-clock.js'),
      },
    ],
  },
  {
    id: 'app-version',
    category: 'system',
    name: 'App Version',
    icon: 'tag',
    summary:
      'Exibe a versão empacotada da aplicação (injetada em tempo de build a partir do package.json via __APP_VERSION__), facilitando o diagnóstico e suporte.',
    doc: appVersionDoc,
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'app-version',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/app-version.js'),
      },
    ],
  },
  {
    id: 'nav-accordion',
    category: 'navigation',
    name: 'Nav Accordion',
    icon: 'expand_more',
    summary:
      'Grupo expansível para menus de navegação lateral (drawer). Encapsula <details> e <summary> nativos para acessibilidade por teclado e leitores de tela, suportando aninhamento.',
    doc: navAccordionDoc,
    slotText: 'Item 1 • Item 2 • Item 3',
    initialValues: {
      label: 'Seção de Navegação',
      expanded: true,
      nested: false,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'nav-accordion',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/nav-accordion.js'),
      },
    ],
  },
  {
    id: 'app-header',
    category: 'navigation',
    name: 'App Header',
    icon: 'web_asset',
    summary:
      'Cabeçalho superior do appshell: contém o botão de abertura do menu lateral, o título clicável da aplicação, um slot para ações rápidas e o componente <user-status>.',
    doc: appHeaderDoc,
    slotText: '',
    initialValues: {
      heading: 'Fund Appshell',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'app-header',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/app-header.js'),
      },
    ],
  },
  {
    id: 'app-footer',
    category: 'navigation',
    name: 'App Footer',
    icon: 'bottom_panel_open',
    summary:
      'Rodapé fixo do appshell que reúne <connection-status>, <app-clock>, um slot para indicadores extras do aplicativo consumidor e <app-version>.',
    doc: appFooterDoc,
    slotText: '',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'app-footer',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/app-footer.js'),
      },
    ],
  },
  {
    id: 'consent-banner',
    category: 'system',
    name: 'Consent Banner (LGPD)',
    icon: 'cookie',
    summary:
      'Banner de consentimento para medição de uso (Google Analytics 4 / Consent Mode v2). Segue a LGPD dando o mesmo peso visual para "Recusar" e "Aceitar".',
    doc: consentBannerDoc,
    slotText: '',
    initialValues: {
      privacyUrl: '#/config/privacidade',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'consent-banner',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/consent-banner.js'),
      },
    ],
  },
  {
    id: 'user-status',
    category: 'system',
    name: 'User Status & Notifications',
    icon: 'notifications',
    summary:
      'Exibe o botão "Entrar" quando deslogado ou, quando autenticado, o sino de notificações (<user-notifications>) com contador de avisos não lidos e o avatar com menu da conta.',
    doc: userStatusDoc,
    slotText: '',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'user-status',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/user-status.js'),
      },
    ],
  },
  {
    id: 'user-notifications',
    category: 'system',
    name: 'User Notifications',
    icon: 'notifications_active',
    summary:
      'Sino de notificações reativo conectado ao notificationService com badge de contagem não lida, popover top-layer e ação para marcar todas como lidas.',
    doc: userNotificationsDoc,
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'user-notifications',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/user-notifications.js'),
      },
    ],
  },
  {
    id: 'web-push',
    category: 'mobile',
    name: 'Web Push',
    icon: 'send_to_mobile',
    summary:
      'Componente configurável de Web Push (<fzl-web-push> / <web-push-component>) com comportamento headless por padrão e exibição condicional (prompt de permissão, alertas e toasts de mensagens).',
    doc: webPushDoc,
    slotText: '',
    initialValues: {
      'display-mode': 'badge',
      topics: 'alertas,processos',
      'auto-prompt': false,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-web-push',
        packageName: 'fzl-fund-appshell--lit',
        manifest: appshellManifest,
        load: () => import('../../src/webcomponents/web-push.js'),
      },
    ],
  },
  {
    id: 'geo-explorer',
    category: 'geo',
    name: 'Explorador Geográfico & Malhas IBGE',
    icon: 'map',
    summary:
      'Suíte de componentes cartográficos e SIG com Leaflet, grade de tiles Slippy Map (Z/X/Y), Auto-LOD e malhas territoriais do IBGE.',
    doc: geoExplorerDoc,
    slotText: '',
    initialValues: {
      lat: -14.235,
      lng: -51.925,
      zoom: 4,
      basemap: 'carto-positron',
      'show-debug-grid': false,
      'auto-lod': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-explorer',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-explorer'),
      },
    ],
  },
  {
    id: 'geo-map',
    category: 'geo',
    name: 'Geo Map (Mapa Leaflet)',
    icon: 'public',
    summary:
      'Viewport cartográfico Leaflet encapsulado em Shadow DOM com troca de basemaps, grade matemática Z/X/Y e camadas vetoriais do IBGE.',
    doc: geoMapDoc,
    initialValues: {
      center: JSON.stringify([-14.235, -51.925]),
      zoom: 4,
      minZoom: 0,
      maxZoom: 18,
      basemap: 'carto-positron',
      showGrid: true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-map',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-map'),
      },
    ],
  },
  {
    id: 'geo-layer-manager',
    category: 'geo',
    name: 'Geo Layer Manager (Auto-LOD)',
    icon: 'layers',
    summary:
      'Gerenciador de malhas territoriais do IBGE (País, Regiões, UFs, Municípios) com Auto-LOD por nível de zoom e métricas de camadas ativas.',
    doc: geoLayerManagerDoc,
    initialValues: {
      autoLod: true,
      currentZoom: 4,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-layer-manager',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-layer-manager'),
      },
    ],
  },
  {
    id: 'geo-basemap-selector',
    category: 'geo',
    name: 'Geo Basemap Selector',
    icon: 'satellite_alt',
    summary:
      'Seletor de provedores de tiles (Carto, OSM, Esri Satélite, OpenTopoMap) com inspeção em tempo real do template e URL Z/X/Y.',
    doc: geoBasemapSelectorDoc,
    initialValues: {
      basemap: 'carto-positron',
      centerZoom: 4,
      centerX: 6,
      centerY: 9,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-basemap-selector',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-basemap-selector'),
      },
    ],
  },
  {
    id: 'geo-legend',
    category: 'geo',
    name: 'Geo Legend (Legenda Temática)',
    icon: 'palette',
    summary:
      'Legenda cartográfica padronizada com as 5 macrorregiões brasileiras do IBGE por padrão ou lista customizada de classes.',
    doc: geoLegendDoc,
    initialValues: {
      items: JSON.stringify([
        { label: 'Norte (N)', color: '#16a34a', id: 'N' },
        { label: 'Nordeste (NE)', color: '#ea580c', id: 'NE' },
        { label: 'Centro-Oeste (CO)', color: '#ca8a04', id: 'CO' },
        { label: 'Sudeste (SE)', color: '#2563eb', id: 'SE' },
        { label: 'Sul (S)', color: '#7c3aed', id: 'S' },
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-legend',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-legend'),
      },
    ],
  },
  {
    id: 'geo-feature-details',
    category: 'geo',
    name: 'Geo Feature Details',
    icon: 'info',
    summary:
      'Painel tabular de propriedades da feição territorial selecionada ou sob o cursor (nome, sigla, código IBGE, região e área aproximada).',
    doc: geoFeatureDetailsDoc,
    initialValues: {
      properties: JSON.stringify({
        nome: 'São Paulo',
        sigla: 'SP',
        codigo_ibge: '35',
        regiao: 'Sudeste',
        area_km2: 248219,
      }),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-feature-details',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-feature-details'),
      },
    ],
  },
  {
    id: 'geo-zoom-inspector',
    category: 'geo',
    name: 'Geo Zoom Inspector',
    icon: 'zoom_in',
    summary:
      'Inspetor matemático de zoom e pirâmide quadtree Slippy Map com presets semânticos e cálculo de tiles (2^Z × 2^Z, 4^Z) em tempo real.',
    doc: geoZoomInspectorDoc,
    initialValues: {
      zoom: 4,
      centerLat: -14.235,
      centerLng: -51.925,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-geo-zoom-inspector',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/geo-zoom-inspector'),
      },
    ],
  },
  {
    id: 'form',
    category: 'forms',
    name: 'Formulário & Controles de Entrada',
    icon: 'edit_note',
    summary:
      'Formulário orquestrador inspirado no dijit/form/Form e controles básicos (_FormWidget: text-input, number-input, select, checkbox, slider) com validação e serialização de dados.',
    doc: formDoc,
    slotText: '<fzl-text-input name="exemplo" label="Campo de Exemplo" placeholder="Digite algo..." required></fzl-text-input>',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-form',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/form'),
      },
    ],
  },
  {
    id: 'text-input',
    category: 'forms',
    name: 'Text Input',
    icon: 'text_fields',
    summary:
      'Campo de texto acessível inspirado no ValidationTextBox com rótulo integrado, botão de limpeza, validação (required, pattern, minlength, maxlength) e participação em <fzl-form>.',
    doc: textInputDoc,
    initialValues: {
      name: 'email',
      type: 'email',
      label: 'E-mail institucional',
      placeholder: 'nome@empresa.com',
      'helper-text': 'Campo com validação em tempo real.',
      required: true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-text-input',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/text-input'),
      },
    ],
  },
  {
    id: 'number-input',
    category: 'forms',
    name: 'Number Input',
    icon: 'pin',
    summary:
      'Campo numérico e monetário inspirado no NumberSpinner/NumberTextBox com prefixo, sufixo, limites min/max, passo configurável e botões +/- com disparo contínuo (typematic).',
    doc: numberInputDoc,
    initialValues: {
      name: 'valor',
      label: 'Valor da cota',
      prefix: 'R$ ',
      min: 0,
      max: 10000,
      step: 50,
      value: 250,
      'helper-text': 'Use os botões +/- ou as setas para ajustar.',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-number-input',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/number-input'),
      },
    ],
  },
  {
    id: 'select',
    category: 'forms',
    name: 'Select (Lista Suspensa)',
    icon: 'arrow_drop_down_circle',
    summary:
      'Seletor acessível inspirado no dijit/form/Select com lista de opções em JSON ou <option> no slot, validação obrigatória e integração com <fzl-form>.',
    doc: selectDoc,
    initialValues: {
      name: 'segmento',
      label: 'Segmento do fundo',
      placeholder: 'Selecione…',
      value: 'logistica',
      options: JSON.stringify([
        { value: 'logistica', label: 'Logística' },
        { value: 'renda', label: 'Renda Urbana' },
        { value: 'papel', label: 'Papel / CRI' },
      ]),
      'helper-text': 'Classificação principal da carteira.',
      required: true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-select',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/select'),
      },
    ],
  },
  {
    id: 'checkbox',
    category: 'forms',
    name: 'Checkbox',
    icon: 'check_box',
    summary:
      'Caixa de seleção acessível inspirada no dijit/form/CheckBox com rótulo clicável, delegatesFocus e participação automática em <fzl-form>.',
    doc: checkboxDoc,
    initialValues: {
      name: 'aceite',
      label: 'Concordo com os termos de uso',
      checked: true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-checkbox',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/checkbox'),
      },
    ],
  },
  {
    id: 'slider',
    category: 'forms',
    name: 'Slider (Controle Deslizante)',
    icon: 'tune',
    summary:
      'Controle deslizante acessível inspirado no dijit/form/Slider para uso dentro de formulários (<fzl-form> e <form> nativo) ou de forma avulsa (ex.: opacidade de camadas em mapas), com orientação horizontal/vertical, botões typematic −/+ e régua de marcações.',
    doc: sliderDoc,
    initialValues: {
      label: 'Opacidade da camada',
      min: 5,
      max: 80,
      step: 5,
      value: 35,
      suffix: '%',
      orientation: 'horizontal',
      'show-value': true,
      'show-buttons': true,
      'show-ticks': true,
      'tick-labels': '5%, 25%, 50%, 80%',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-slider',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/slider'),
      },
    ],
  },
  {
    id: 'rich-text-editor',
    category: 'forms',
    name: 'Rich Text & Table Editor',
    icon: 'edit_note',
    summary:
      'Editor de texto rico (WYSIWYG) e tabelas reativo com visual padronizado, botões de formatação, sanitização integrada e suporte nativo a Shadow DOM.',
    doc: richTextEditorDoc,
    slotText: '',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-rich-text-editor',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/rich-text-editor'),
      },
    ],
  },
  {
    id: 'data-grid',
    category: 'data',
    name: 'DataGrid Reativo',
    icon: 'table_chart',
    summary:
      'Grade de dados tabular reativa inspirada no dojox/grid/DataGrid e dgrid, integrada ao FzlStore (dojo/store) com ordenação, busca e seleção.',
    doc: dataGridDoc,
    slotText: '',
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-data-grid',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/data-grid'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-data-grid',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
      {
        id: 'angular',
        label: 'Angular',
        tag: 'fzl-ng-data-grid',
        packageName: '@fzl/webcomponents-angular',
        manifest: angularManifest,
        load: () => import('@fzl/webcomponents-angular'),
      },
    ],
  },
  {
    id: 'reader-mark-bar',
    category: 'reader',
    name: 'Barra de Marcação do Leitor (Draggable Floating Island)',
    icon: 'brush',
    summary:
      'Barra flutuante arrastável com paleta de cores e ações de estudo bíblico/leitura, sem conflito com o Touch-to-Search do Android e gestos do sistema.',
    doc: readerMarkBarDoc,
    slotText: '',
    initialValues: {
      mode: 'floating',
      visible: true,
      'selected-text': 'O Senhor é o meu pastor; de nada terei falta.',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-reader-mark-bar',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/reader-mark-bar'),
      },
    ],
  },
  {
    id: 'reader-content',
    category: 'reader',
    name: 'Área de Leitura & Grifos Interativos',
    icon: 'menu_book',
    summary:
      'Container interativo de leitura com seleção de texto em tempo real, suporte aos 3 modos de barra (flutuante arrastável, topo e balão) e aplicação persistente de grifos.',
    doc: readerMarkBarDoc,
    slotText: '',
    initialValues: {
      mode: 'floating',
      'passage-title': 'Salmos 23',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-reader-content',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/reader-content'),
      },
    ],
  },
  {
    id: 'document-reader',
    category: 'reader',
    name: 'Leitor de Documentos (tela cheia)',
    icon: 'chrome_reader_mode',
    summary:
      'Leitor genérico de textos longos (texto puro ou blocks do FzlDocxReaderController) com barra compacta, A−/A+, largura de leitura e tela cheia (Fullscreen API com fallback imersivo para iOS).',
    doc: documentReaderDoc,
    initialValues: {
      'document-title': 'Entrevista 03 — Participante B',
      meta: 'DOCX · 412 palavras',
      compact: true,
      'reading-width': 'narrow',
      'font-size': 18,
      text:
        'Entrevistador: Pode contar como foi o primeiro contato com o projeto?\n\n' +
        'Participante: Foi por indicação de uma colega. No começo eu não entendia bem a proposta, ' +
        'achava que era só mais uma planilha para preencher. Depois de algumas semanas percebi que ' +
        'as informações voltavam para a gente de um jeito organizado.\n\n' +
        'Entrevistador: E o que mudou na rotina da equipe?\n\n' +
        'Participante: A gente passou a se reunir menos para discutir números e mais para decidir. ' +
        'Antes cada um tinha a sua versão dos dados. Hoje existe uma fonte só, e isso reduziu muito ' +
        'o retrabalho.\n\n' +
        'Entrevistador: Houve resistência?\n\n' +
        'Participante: Houve, principalmente de quem estava acostumado com o processo antigo. ' +
        'O que ajudou foi mostrar resultados pequenos logo no início.',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-document-reader',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/document-reader'),
      },
    ],
  },
  {
    id: 'interview-transcriber',
    category: 'multimedia',
    name: 'Gravador & Transcritor Qualitativo',
    icon: 'mic',
    summary:
      'Componente para gravação de voz (MediaRecorder), medição de nível sonoro com VU Meter (Web Audio API), transcrição assistida ao vivo (Web Speech API) e persistência estruturada de entrevistas qualitativas no backend.',
    doc: interviewTranscriberDoc,
    slotText: '',
    initialValues: {
      'participant-id': 'P-01',
      interviewer: 'Pesquisador Responsável',
      topic: 'Avaliação Qualitativa de Fundos & Percepção de Risco',
      language: 'pt-BR',
      'auto-transcribe': true,
      'allow-download': true,
      'consent-confirmed': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-interview-transcriber',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/interview-transcriber'),
      },
    ],
  },
  {
    id: 'audio-capture',
    category: 'multimedia',
    categories: ['multimedia', 'mobile'],
    name: 'Captura de Áudio (IndexedDB)',
    icon: 'graphic_eq',
    summary:
      'Gravador de áudio via MediaRecorder com medidor de nível, pausa/retomada e limite de duração; por padrão salva o binário de cada gravação no IndexedDB do navegador, com biblioteca para ouvir, baixar e excluir.',
    doc: audioCaptureDoc,
    slotText: '',
    initialValues: {
      storage: 'indexeddb',
      'db-name': 'fzl-audio-capture',
      'store-name': 'recordings',
      'max-duration': 300,
      'show-library': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-audio-capture',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/audio-capture'),
      },
    ],
  },
  {
    id: 'contact-picker',
    category: 'mobile',
    name: 'Seletor de Contatos Mobile',
    icon: 'contacts',
    summary:
      'Seletor nativo de contatos móveis (W3C Contact Picker API: navigator.contacts.select) com fallback para vCard (.vcf) e digitação manual.',
    doc: contactPickerDoc,
    slotText: '',
    initialValues: {
      'button-label': 'Selecionar Contato',
      multiple: true,
      properties: 'name,tel,email',
      'allow-import-vcard': true,
      'allow-manual-add': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-contact-picker',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/contact-picker'),
      },
    ],
  },
  {
    id: 'camera-capture',
    category: 'mobile',
    name: 'Câmera, Foto & Vídeo',
    icon: 'photo_camera',
    summary:
      'Captura mobile de fotos em alta resolução e gravação de vídeos via MediaRecorder com troca de câmera (frontal/traseira), lanterna (torch), overlays de enquadramento e revisão.',
    doc: cameraCaptureDoc,
    slotText: '',
    initialValues: {
      mode: 'both',
      'facing-mode': 'environment',
      overlay: 'document',
      'max-video-duration': 30,
      'allow-torch': true,
      'allow-flip': true,
      countdown: 0,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-camera-capture',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/camera-capture'),
      },
    ],
  },
  {
    id: 'document-picker',
    category: 'reader',
    categories: ['reader', 'mobile'],
    name: 'Seletor, Leitor & Bookmark de Documentos',
    icon: 'folder_open',
    summary:
      'Pesquisa e abre documentos do sistema de arquivos (mobile ou desktop) para leitura imediata offline, organização em Bookmarks com tags ou upload para o backend.',
    doc: documentPickerDoc,
    slotText: '',
    initialValues: {
      mode: 'all',
      accept: '.txt,.md,.pdf,.csv,.json,.doc,.docx',
      multiple: true,
      'allow-folder-scan': true,
      'start-in': 'documents',
      'enforce-start-in': true,
      'preload-samples': true,
      'storage-provider': 'google-drive',
      'google-drive-folder-id': '1fzl_pasta_processos_exemplo',
      'google-drive-convert-to-docs': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-document-picker',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/document-picker'),
      },
    ],
  },
  {
    id: 'file-manager',
    category: 'reader',
    categories: ['reader', 'mobile', 'data'],
    name: 'Gerenciador de Arquivos & Leitura',
    icon: 'folder_managed',
    summary:
      'Explorador de arquivos estilo filesystem que lista documentos locais e no servidor, indicando status (favoritado, uploaded, sincronizado) e permitindo retomar a leitura imediatamente.',
    doc: fileManagerDoc,
    slotText: '',
    initialValues: {
      'view-mode': 'table',
      'current-folder': '/',
      'preload-samples': true,
      'include-local-bookmarks': true,
      'storage-provider': 'google-drive',
      'google-drive-folder-id': '1fzl_pasta_processos_exemplo',
      'google-drive-convert-to-docs': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-file-manager',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/file-manager'),
      },
    ],
  },
  {
    id: 'social-login',
    category: 'mobile',
    categories: ['mobile', 'system', 'feedback'],
    name: 'Login Social com Google & Microsoft',
    icon: 'account_circle',
    summary:
      'Autenticação client-side com contas públicas do Google (Google Identity Services) e Microsoft (OAuth2/MSAL), com zero dependências externas de backend.',
    doc: socialLoginDoc,
    slotText: '',
    initialValues: {
      providers: 'all',
      layout: 'buttons',
      'show-divider': true,
      'divider-text': 'ou continue com e-mail',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-social-login',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/social-login'),
      },
    ],
  },
  {
    id: 'webrtc-device-check',
    category: 'multimedia',
    categories: ['multimedia', 'mobile', 'system'],
    name: 'WebRTC Device & STUN/ICE Check',
    icon: 'perm_camera_mic',
    summary:
      'Diagnóstico pré-chamada para testar câmera, microfone (VU Meter), seleção de dispositivos de entrada/saída e conectividade STUN/TURN (coleta de candidatos ICE).',
    doc: webrtcDeviceCheckDoc,
    slotText: '',
    initialValues: {
      'ice-servers': 'stun:stun.l.google.com:19302',
      'show-ice-check': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-webrtc-device-check',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/webrtc-device-check'),
      },
    ],
  },
  {
    id: 'webrtc-call',
    category: 'multimedia',
    categories: ['multimedia', 'mobile'],
    name: 'WebRTC Chamada Áudio/Vídeo & Tela',
    icon: 'video_call',
    summary:
      'Widget completo de videoconferência P2P 1:1 com troca de câmera, compartilhamento de tela via replaceTrack, chat P2P via RTCDataChannel e sinalização plugável (BroadcastChannel, Convite Serverless ou WebSocket).',
    doc: webrtcCallDoc,
    slotText: '',
    initialValues: {
      'signaling-mode': 'broadcast',
      'room-id': 'sala-demo-fzl',
      'display-name': 'Participante',
      'ice-servers': 'stun:stun.l.google.com:19302',
      'enable-screen-share': true,
      'enable-chat': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-webrtc-call',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/webrtc-call'),
      },
    ],
  },
  {
    id: 'webrtc-data-channel',
    category: 'multimedia',
    categories: ['multimedia', 'data', 'mobile'],
    name: 'WebRTC DataChannel & Arquivos P2P',
    icon: 'sync_alt',
    summary:
      'Canal de dados WebRTC RTCDataChannel criptografado ponto a ponto (DTLS) para chat, payloads JSON e transferência de arquivos em chunks sem exigir câmera ou microfone.',
    doc: webrtcDataChannelDoc,
    slotText: '',
    initialValues: {
      'signaling-mode': 'broadcast',
      'room-id': 'dados-demo-fzl',
      'display-name': 'Par Local',
      'ice-servers': 'stun:stun.l.google.com:19302',
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-webrtc-data-channel',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/webrtc-data-channel'),
      },
    ],
  },
  {
    id: 'invite-composer',
    category: 'system',
    categories: ['system', 'mobile'],
    name: 'Invite Composer',
    icon: 'person_add',
    summary:
      'Gerador padronizado de convites multi-finalidade (nominais via Contact Picker ou links compartilháveis single/multi-uso) com WhatsApp, Telegram, E-mail, Web Share API e QR Code SVG offline.',
    doc: inviteComposerDoc,
    initialValues: {
      purpose: 'workspace-member',
      'resource-id': 'ws-alpha',
      'resource-name': 'Fundo Alpha Multiestratégia',
      mode: 'personal',
      'allow-mode-switch': true,
      'allow-multi-use': true,
      'allow-contact-picker': true,
      'show-qr': true,
      purposes: JSON.stringify([
        {
          id: 'workspace-member',
          label: 'Membro da área de trabalho',
          defaultRole: 'editor',
          roles: [
            { value: 'viewer', label: 'Leitor' },
            { value: 'editor', label: 'Editor' },
            { value: 'admin', label: 'Administrador' },
          ],
        },
        {
          id: 'webrtc-call',
          label: 'Sala de vídeo WebRTC',
          requireAuthToAccept: false,
          allowMultiUse: true,
          defaultTtlHours: 2,
        },
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-invite-composer',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/invite-composer'),
      },
    ],
  },
  {
    id: 'invite-accept',
    category: 'system',
    name: 'Invite Accept',
    icon: 'mark_email_read',
    summary:
      'Cartão de visualização e resposta a convites (#/convite/:token) com suporte a fluxos autenticados ou link de convidado, checagem de e-mail nominal e aceite/recusa.',
    doc: inviteAcceptDoc,
    initialValues: {
      token: 'demo-token-fzl',
      'require-auth': false,
      'strict-email-match': 'warn',
      invitation: JSON.stringify({
        id: 'inv-demo-1',
        token: 'demo-token-fzl',
        purpose: 'webrtc-call',
        resourceId: 'sala-comite',
        resourceName: 'Comitê de Investimentos Q4',
        role: 'Participante',
        mode: 'link',
        inviter: { id: 'usr-1', name: 'Ana Gestora', email: 'ana@fzlcapital.com.br' },
        message: 'Participe da revisão trimestral do fundo às 15h.',
        status: 'pending',
        maxUses: 0,
        usesCount: 1,
        createdAt: '2026-12-01T12:00:00.000Z',
        expiresAt: '2099-12-31T23:59:59.000Z',
        requireAuthToAccept: false,
      }),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-invite-accept',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/invite-accept'),
      },
    ],
  },
  {
    id: 'invite-manager',
    category: 'system',
    name: 'Invite Manager',
    icon: 'inbox',
    summary:
      'Painel com abas Recebidos e Enviados, filtros por status e finalidade, cópia de link, reenvio e revogação de convites.',
    doc: inviteManagerDoc,
    initialValues: {
      'active-tab': 'received',
      'status-filter': 'all',
      'show-new-button': true,
      received: JSON.stringify([
        {
          id: 'rec-1',
          token: 'tok-rec-1',
          purpose: 'workspace-member',
          resourceName: 'Comitê Renda Fixa',
          role: 'editor',
          mode: 'personal',
          inviter: { id: 'u-1', name: 'Carlos Diretor', email: 'carlos@fzl.com.br' },
          invitee: { email: 'voce@fzl.com.br' },
          status: 'pending',
          maxUses: 1,
          usesCount: 0,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ]),
      sent: JSON.stringify([
        {
          id: 'sent-1',
          token: 'tok-sent-1',
          purpose: 'webrtc-call',
          resourceName: 'Sala de Alinhamento',
          mode: 'link',
          inviter: { id: 'u-self', name: 'Você' },
          status: 'pending',
          maxUses: 10,
          usesCount: 3,
          createdAt: '2026-12-02T09:00:00.000Z',
        },
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-invite-manager',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/invite-manager'),
      },
    ],
  },
  {
    id: 'calendar',
    category: 'data',
    categories: ['data', 'forms'],
    name: 'Calendar (Agenda & Tarefas)',
    icon: 'calendar_month',
    summary:
      'Calendário estilo Google Calendar para tasktodayapp e apps colaborativos: visualizações Dia, 3 Dias, Semana, Sem. Útil, Mês e Agenda, eventos sobrepostos, tarefas marcáveis e backlog sem horário.',
    doc: calendarDoc,
    initialValues: {
      view: 'week',
      date: demoLocalDateKey(0),
      'kind-filter': 'all',
      'show-sidebar': true,
      'show-unscheduled-tasks': true,
      'show-completed-tasks': true,
      editable: true,
      items: JSON.stringify([
        {
          id: 'cal-1',
          kind: 'event',
          title: 'Daily TaskToday & Alinhamento',
          start: `${demoLocalDateKey(0)}T09:00`,
          end: `${demoLocalDateKey(0)}T09:45`,
          calendarId: 'meetings',
          meetingUrl: 'https://meet.example.com/tasktoday',
        },
        {
          id: 'cal-2',
          kind: 'event',
          title: 'Revisão de Portfólio (Sobreposta)',
          start: `${demoLocalDateKey(0)}T09:30`,
          end: `${demoLocalDateKey(0)}T10:30`,
          calendarId: 'work',
          location: 'Sala 3B',
        },
        {
          id: 'cal-3',
          kind: 'task',
          title: 'Publicar build PWA do AppShell',
          start: `${demoLocalDateKey(0)}T11:00`,
          end: `${demoLocalDateKey(0)}T12:00`,
          calendarId: 'work',
          priority: 'high',
          completed: false,
        },
        {
          id: 'cal-4',
          kind: 'task',
          title: 'Conferir checklist de segurança (Hoje)',
          start: demoLocalDateKey(0),
          calendarId: 'deadlines',
          priority: 'urgent',
          completed: false,
        },
        {
          id: 'cal-5',
          kind: 'event',
          title: 'Sprint de Validação TaskTodayApp',
          start: demoLocalDateKey(0),
          end: demoLocalDateKey(2),
          allDay: true,
          calendarId: 'personal',
        },
        {
          id: 'cal-6',
          kind: 'task',
          title: 'Documentar novos Web Components (Backlog)',
          calendarId: 'work',
          priority: 'high',
          completed: false,
        },
        {
          id: 'cal-7',
          kind: 'task',
          title: 'Organizar metas da semana (Backlog)',
          calendarId: 'personal',
          priority: 'medium',
          completed: false,
        },
      ]),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-calendar',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/calendar'),
      },
    ],
  },
  {
    id: 'mini-calendar',
    category: 'data',
    name: 'Mini Calendar',
    icon: 'date_range',
    summary:
      'Seletor mensal compacto com navegação por teclado (grid ARIA), destaque do dia atual e indicadores visuais de eventos e tarefas.',
    doc: miniCalendarDoc,
    initialValues: {
      value: demoLocalDateKey(0),
      indicators: JSON.stringify({
        [demoLocalDateKey(0)]: { events: 2, tasks: 2, pendingTasks: 2 },
        [demoLocalDateKey(1)]: { events: 1, tasks: 1, pendingTasks: 0 },
      }),
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-mini-calendar',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/mini-calendar'),
      },
    ],
  },
  {
    id: 'availability-grid',
    category: 'data',
    name: 'Availability Grid',
    icon: 'grid_on',
    summary:
      'Grade interativa de disponibilidade semanal com pincéis (disponível, preferencial, indisponível), ações rápidas e modo mapa de calor.',
    doc: availabilityGridDoc,
    initialValues: {
      mode: 'edit',
      'active-state': 'available',
      'include-weekend': true,
      'show-quick-actions': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-lit-availability-grid',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/availability-grid'),
      },
      {
        id: 'es6',
        label: 'Vanilla ES6',
        tag: 'fzl-es6-availability-grid',
        packageName: '@fzl/webcomponents-es6',
        manifest: es6Manifest,
        load: () => import('@fzl/webcomponents-es6'),
      },
    ],
  },
  {
    id: 'google-doc-editor',
    category: 'reader',
    categories: ['reader', 'forms'],
    name: 'Google Doc Editor',
    icon: 'description',
    summary:
      'Vinculador e visualizador de documentos do Google Docs com extração automática de ID, abertura segura, cópia de URL e pré-visualização embutida.',
    doc: googleDocEditorDoc,
    initialValues: {
      mode: 'card',
      title: 'Ata de Comitê FZL',
      description: 'Documento colaborativo vinculado ao ecossistema Google Docs.',
      'allow-url-edit': true,
    },
    implementations: [
      {
        id: 'lit',
        label: 'Lit',
        tag: 'fzl-google-doc-editor',
        packageName: '@fzl/webcomponents-lit',
        manifest: litManifest,
        load: () => import('@fzl/webcomponents-lit/google-doc-editor'),
      },
    ],
  },
]

export function findComponent(id) {
  return catalog.find((component) => component.id === id)
}

export function findCategory(categoryId) {
  return componentCategories.find((category) => category.id === categoryId)
}

export function getComponentCategories(component) {
  if (!component) return []
  const ids =
    Array.isArray(component.categories) && component.categories.length > 0
      ? component.categories
      : component.category
        ? [component.category]
        : []
  return ids.map((id) => findCategory(id)).filter(Boolean)
}

export function hasCategory(component, categoryId) {
  if (!component) return false
  if (Array.isArray(component.categories) && component.categories.length > 0) {
    return component.categories.includes(categoryId)
  }
  return component.category === categoryId
}
