import { html } from 'lit'
import 'fzl-fund-appshell--lit/styles/theme.css'
import { createAppShell, t } from 'fzl-fund-appshell--lit'
import { smarthomeCatalogs } from './locales.js'
import './views/devices-view.js'
import './views/discovery-view.js'

createAppShell({
  mount: '#app',
  home: () => html`<smarthome-devices-view></smarthome-devices-view>`,
  i18n: {
    catalogs: smarthomeCatalogs,
  },
  routes: [
    {
      path: '/discovery',
      label: () => t('nav.discovery'),
      icon: 'radar',
      render: () => html`<smarthome-discovery-view></smarthome-discovery-view>`,
    },
  ],
  drawerLinks: [
    {
      label: () => t('nav.admin'),
      icon: 'settings',
      href: '/smarthome/admin',
      external: true,
    },
  ],
})
