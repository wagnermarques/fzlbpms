import { defineAppShellConfig } from 'fzl-fund-appshell--lit/config'

export default defineAppShellConfig({
  title: 'FZL Smart Home',
  storagePrefix: 'fzl-smarthome-pwa',
  organization: {
    enabled: true,
    name: 'FZL Smart Home',
    tagline: 'Automação Residencial · Karaf & Camel',
    logo: './favicon.svg',
    primaryColor: '#0284c7',
    footerText: 'FZL Smart Home · Powered by fzl-fund-ui & Apache Karaf',
    allowRuntimeEdit: false,
  },
  accessibility: {
    fonts: ['atkinson', 'opendyslexic'],
    themes: ['light', 'dark', 'high-contrast-light', 'high-contrast-dark'],
    textScale: { min: 1, max: 2 },
    defaults: { font: 'system', theme: 'system', textScale: 1 },
  },
  installPrompt: {
    enabled: true,
    iosHint: true,
    dismissDays: 14,
    showInDrawer: true,
  },
  wakeLock: {
    enabled: true,
    defaultActive: false,
  },
  webrtc: {
    enabled: false,
  },
  invites: {
    enabled: false,
  },
  compliance: {
    enabled: false,
  },
  analytics: {
    requireConsent: true,
  },
  push: {
    vapidPublicKey: '',
  },
  socialAuth: {
    enabled: false,
  },
  backends: {
    api: { url: '/smarthome', auth: 'none', health: '/health' },
  },
})
