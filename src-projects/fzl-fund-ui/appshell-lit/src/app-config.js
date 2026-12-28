/**
 * O appshell.config.js de cada app: esquema, validação, sobrescrita por
 * variável de ambiente e a leitura no navegador.
 *
 * Regra da casa: *valores* no appshell.config.js (título, prefixo de
 * storage, acessibilidade, analytics, push, backends...), *código* no
 * createAppShell() do main.js (rotas, home, drawer, provedor de auth,
 * listeners). O arquivo é lido pelo vite.config.js, no Node, e chega ao
 * navegador pelo preset como a constante de build __APPSHELL_CONFIG__ —
 * createAppShell() o mescla sozinho, sem o main.js repetir nada.
 *
 * Nada de segredo aqui: o arquivo vai para o git e o conteúdo dele para o
 * JavaScript que todo navegador baixa. Chave com cara de segredo (secret,
 * password, private...) é erro.
 *
 * O que muda por implantação (URL do backend, id do GA4...) o arquivo traz
 * como padrão — normalmente o de desenvolvimento — e cada ambiente
 * sobrescreve por variável de ambiente, sem editar o arquivo:
 *
 *   title                -> VITE_APPSHELL_TITLE
 *   analytics.id         -> VITE_APPSHELL_ANALYTICS_ID
 *   push.vapidPublicKey  -> VITE_APPSHELL_PUSH_VAPID_PUBLIC_KEY
 *   backends.api.url     -> VITE_APPSHELL_BACKENDS_API_URL
 *
 * (o nome é o caminho em MAIÚSCULAS_COM_SUBLINHADO, após VITE_APPSHELL_).
 * Os nomes antigos (VITE_GA4_MEASUREMENT_ID...) continuam valendo, abaixo
 * dos novos — ver LEGACY_ENV.
 *
 * Módulo puro: nada de DOM nem de constante de build no import (o
 * vite.config.js o carrega no Node).
 */

import { COMPLIANCE_PROFILE_IDS, COMPLIANCE_STANDARD_IDS } from './compliance/standards.js'

export const CONFIG_FILE = 'appshell.config.js'
export const ENV_PREFIX = 'VITE_APPSHELL_'
export const GA4_ID_PATTERN = /^G-[A-Z0-9]+$/i
export const VAPID_KEY_PATTERN = /^[A-Za-z0-9_-]+=*$/

/** Chaves de nível superior do arquivo. As de build (base, manifest,
 *  includeAssets, workbox) só o preset do Vite usa. */
const KNOWN_KEYS = [
  'title',
  'storagePrefix',
  'accessibility',
  'analytics',
  'push',
  'backends',
  'share',
  'debug',
  'i18n',
  'organization',
  'socialAuth',
  'wakeLock',
  'webrtc',
  'invites',
  'compliance',
  'installPrompt',
  'base',
  'manifest',
  'includeAssets',
  'workbox',
]
const BUILD_ONLY_KEYS = ['base', 'manifest', 'includeAssets', 'workbox', 'accessibility']
const ANALYTICS_KEYS = [
  'provider',
  'id',
  'cookiePrefix',
  'params',
  'requireConsent',
  'privacyUrl',
  'cmp',
  'cookiebotId',
  'consentMode',
]
export const CMP_PROVIDERS = ['internal', 'cookiebot', 'custom', 'none']
export const CONSENT_MODES = ['basic', 'advanced']
const PUSH_KEYS = ['vapidPublicKey', 'backend', 'path']
const BACKEND_KEYS = ['url', 'auth', 'health', 'timeoutMs']
const SHARE_KEYS = ['enabled', 'title', 'networks', 'text', 'url']
const I18N_KEYS = ['defaultLocale', 'fallbackLocale', 'supportedLocales', 'autoDetect']
export const ORGANIZATION_KEYS = [
  'enabled',
  'name',
  'logo',
  'logoDark',
  'tagline',
  'primaryColor',
  'accentColor',
  'supportEmail',
  'website',
  'footerText',
  'backendUrl',
  'allowRuntimeEdit',
]
export const SOCIAL_AUTH_KEYS = [
  'enabled',
  'googleClientId',
  'microsoftClientId',
  'microsoftTenantId',
  'googleScopes',
  'microsoftScopes',
  'requestDriveScope',
  'providers',
]
export const WAKE_LOCK_KEYS = ['enabled', 'defaultActive']
export const INSTALL_PROMPT_KEYS = ['enabled', 'iosHint', 'dismissDays', 'showInDrawer']

export const WEBRTC_KEYS = [
  'enabled',
  'signaling',
  'signalingUrl',
  'channelName',
  'iceServers',
  'turnBackend',
  'turnPath',
  'keepAwakeDuringCall',
  'requireConsent',
  'features',
]

export const WEBRTC_FEATURE_KEYS = ['audio', 'video', 'screenShare', 'dataChannel', 'fileTransfer']

export const WEBRTC_SIGNALING_MODES = ['manual', 'broadcast', 'websocket', 'custom']

export const DEFAULT_WEBRTC_ICE_SERVERS = ['stun:stun.l.google.com:19302']

export const INVITES_CHANNELS = ['copy', 'whatsapp', 'telegram', 'email', 'qr', 'native']
export const INVITES_STRICT_EMAIL_MODES = ['ignore', 'warn', 'block']
export const INVITES_CONFIG_KEYS = [
  'enabled',
  'backend',
  'basePath',
  'routePrefix',
  'defaultTtlHours',
  'allowMultiUseLinks',
  'channels',
  'showInDrawer',
  'notifyOnReceive',
  'strictEmailMatch',
  'purposes',
]
export const INVITES_RUNTIME_KEYS = ['provider', 'onAccept', 'onDecline', 'onCreate']
export const INVITES_PURPOSE_KEYS = [
  'id',
  'label',
  'labelKey',
  'description',
  'descriptionKey',
  'icon',
  'roles',
  'defaultRole',
  'requireAuthToAccept',
  'strictEmailMatch',
  'allowMultiUse',
  'defaultTtlHours',
  'channels',
  'defaultRedirect',
  'resolveRedirect',
]

export const DEFAULT_MOCK_ORGANIZATION = {
  enabled: true,
  name: 'FZL Capital & Investimentos',
  tagline: 'Gestão Estratégica de Fundos & Ativos',
  logo: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="32" height="32"><defs><linearGradient id="fzlGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%230284c7"/><stop offset="100%" stop-color="%230369a1"/></linearGradient></defs><rect width="40" height="40" rx="8" fill="url(%23fzlGrad)"/><path d="M10 13 H24 V17 H15 V20 H22 V24 H15 V28 H10 Z" fill="%23ffffff"/><circle cx="28" cy="25" r="3.5" fill="%2338bdf8"/></svg>',
  logoDark: '',
  primaryColor: '#0284c7',
  accentColor: '#38bdf8',
  supportEmail: 'contato@fzlcapital.com.br',
  website: 'https://fzlcapital.com.br',
  footerText: '© 2026 FZL Capital & Investimentos S.A. Todos os direitos reservados.',
  allowRuntimeEdit: true,
  backendUrl: '',
}
export const SUPPORTED_SHARE_NETWORKS = [
  'whatsapp',
  'telegram',
  'facebook',
  'x',
  'twitter',
  'linkedin',
  'copy',
  'clipboard',
  'native',
  'email',
]
const BACKEND_AUTH = ['none', 'bearer']
const BACKEND_NAME = /^[a-z][a-z0-9-]*$/
export const DEFAULT_TIMEOUT_MS = 15000
const ANALYTICS_PROVIDERS = ['none', 'ga4']
const SECRET_KEY = /secret|passw|private|credential/i

/** Caminhos que o ambiente pode sobrescrever, além de backends.<nome>.url
 *  de cada backend declarado (ver overridablePaths). */
export const OVERRIDABLE_PATHS = [
  'title',
  'analytics.id',
  'analytics.privacyUrl',
  'analytics.cmp',
  'analytics.cookiebotId',
  'analytics.consentMode',
  'push.vapidPublicKey',
  'share.text',
  'share.url',
  'i18n.defaultLocale',
  'organization.name',
  'organization.primaryColor',
  'socialAuth.googleClientId',
  'socialAuth.microsoftClientId',
  'socialAuth.microsoftTenantId',
  'socialAuth.googleScopes',
  'socialAuth.microsoftScopes',
  'webrtc.signalingUrl',
  'invites.basePath',
]

/** Nomes antigos, aceitos abaixo dos VITE_APPSHELL_*. */
export const LEGACY_ENV = {
  title: 'VITE_APP_TITLE',
  'analytics.id': 'VITE_GA4_MEASUREMENT_ID',
  'push.vapidPublicKey': 'VITE_PUSH_VAPID_PUBLIC_KEY',
  // Também cria o backend "api" quando o arquivo não o declara: era o
  // único backend que o appshell conhecia antes de `backends` existir.
  'backends.api.url': 'VITE_REST_API_BASE_URL',
  'socialAuth.googleClientId': 'VITE_GOOGLE_CLIENT_ID',
  'socialAuth.microsoftClientId': 'VITE_MICROSOFT_CLIENT_ID',
  'socialAuth.microsoftTenantId': 'VITE_MICROSOFT_TENANT_ID',
}

/** Os caminhos sobrescrevíveis desta config: os fixos, a URL de cada
 *  backend declarado e backends.api.url (do nome antigo). */
export function overridablePaths(config) {
  const backendUrls = Object.keys(config?.backends ?? {}).map((name) => `backends.${name}.url`)
  return [...new Set([...OVERRIDABLE_PATHS, ...backendUrls, 'backends.api.url'])]
}

function fail(message) {
  throw new Error(`${CONFIG_FILE}: ${message}`)
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function requireKnownKeys(object, known, where) {
  for (const key of Object.keys(object)) {
    if (!known.includes(key)) {
      fail(`${where}"${key}" não é uma opção conhecida (use ${known.map((k) => `"${k}"`).join(', ')})`)
    }
  }
}

function optionalString(value, where) {
  if (value !== undefined && typeof value !== 'string') fail(`"${where}" deve ser texto`)
}

/** Recusa qualquer chave, em qualquer nível, com nome de segredo. */
function rejectSecrets(value, path = []) {
  if (Array.isArray(value)) return value.forEach((item, i) => rejectSecrets(item, [...path, i]))
  if (!isPlainObject(value)) return
  for (const [key, child] of Object.entries(value)) {
    const here = [...path, key]
    if (SECRET_KEY.test(key)) {
      fail(
        `"${here.join('.')}" parece um segredo. Este arquivo vai para o git e para o navegador de todo usuário — segredos ficam só no backend.`,
      )
    }
    rejectSecrets(child, here)
  }
}

/** Valida analytics e devolve { provider: 'none' } ou a config do GA4.
 *  Usada para o arquivo e, de novo, pelo createAppShell() sobre o
 *  resultado mesclado; `where` só muda a mensagem.
 *
 *  requireConsent vale true por padrão: sob a LGPD o cookie do GA4 precisa
 *  de consentimento, e esquecer de pedir é o erro caro. privacyUrl, se
 *  houver, vira o link "Saiba mais" do banner.
 *
 *  id vazio/ausente desliga o analytics em vez de dar erro: o id costuma
 *  vir do ambiente, que normalmente não o tem em desenvolvimento — quebrar
 *  o `npm run dev` por isso seria pior que rodar sem medição. Já um id
 *  *preenchido* e fora do formato é erro: aí é engano de digitação, e um
 *  id errado só se descobre semanas depois, quando o relatório aparece
 *  vazio. */
export function validateAnalytics(analytics, where = 'createAppShell') {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  if (analytics === null || analytics === undefined) return { provider: 'none' }
  if (!isPlainObject(analytics)) err('"analytics" deve ser um objeto')

  const {
    provider = 'ga4',
    id = '',
    cookiePrefix,
    params = {},
    requireConsent = true,
    privacyUrl,
    cmp = 'internal',
    cookiebotId,
    consentMode = 'basic',
  } = analytics

  if (!ANALYTICS_PROVIDERS.includes(provider)) {
    err(`analytics.provider não reconhece "${provider}" (use "ga4" ou "none")`)
  }
  if (provider === 'none' || !id) return { provider: 'none' }
  if (!GA4_ID_PATTERN.test(id)) {
    err(`analytics.id "${id}" não é um Measurement ID do GA4 (G-XXXXXXXXXX)`)
  }
  if (!CMP_PROVIDERS.includes(cmp)) {
    err(`analytics.cmp não reconhece "${cmp}" (use ${CMP_PROVIDERS.map((c) => `"${c}"`).join(', ')})`)
  }
  if (!CONSENT_MODES.includes(consentMode)) {
    err(`analytics.consentMode não reconhece "${consentMode}" (use ${CONSENT_MODES.map((m) => `"${m}"`).join(', ')})`)
  }
  if (cookiebotId !== undefined && typeof cookiebotId !== 'string') {
    err('analytics.cookiebotId deve ser uma string')
  }
  if (cookiePrefix !== undefined && typeof cookiePrefix !== 'string') {
    err('analytics.cookiePrefix deve ser uma string')
  }
  if (typeof params !== 'object' || params === null) {
    err('analytics.params deve ser um objeto')
  }
  if (typeof requireConsent !== 'boolean') {
    err('analytics.requireConsent deve ser true ou false')
  }
  if (privacyUrl !== undefined && typeof privacyUrl !== 'string') {
    err('analytics.privacyUrl deve ser uma string')
  }

  return { provider: 'ga4', id, cookiePrefix, params, requireConsent, privacyUrl, cmp, cookiebotId, consentMode }
}

/** URL de backend: vazia (não configurado), absoluta http(s) ou caminho
 *  da mesma origem ('/api', atrás do mesmo servidor ou do proxy do Vite). */
function isBackendUrl(url) {
  return url === '' || url.startsWith('/') || /^https?:\/\/[^/]/.test(url)
}

function validateBackends(backends) {
  if (!isPlainObject(backends)) fail('"backends" deve ser um objeto { nome: { url, ... } }')
  for (const [name, backend] of Object.entries(backends)) {
    const where = `backends.${name}`
    if (!BACKEND_NAME.test(name)) fail(`"${where}": nome deve ser minúsculo, começando por letra (ex.: "api", "arquivos")`)
    if (!isPlainObject(backend)) fail(`"${where}" deve ser um objeto { url, auth?, health?, timeoutMs? }`)
    requireKnownKeys(backend, BACKEND_KEYS, `${where}: `)
    const { url, auth = 'none', health, timeoutMs } = backend
    if (typeof url !== 'string') fail(`"${where}.url" é obrigatória (texto; vazia = ainda não configurado)`)
    if (!isBackendUrl(url)) fail(`"${where}.url" deve começar com http://, https:// ou / — veio "${url}"`)
    if (!BACKEND_AUTH.includes(auth)) fail(`"${where}.auth" deve ser "none" ou "bearer"`)
    if (health !== undefined && (typeof health !== 'string' || !health.startsWith('/'))) {
      fail(`"${where}.health" deve ser um caminho começando com / (ex.: "/health")`)
    }
    if (timeoutMs !== undefined && !(Number.isInteger(timeoutMs) && timeoutMs > 0)) {
      fail(`"${where}.timeoutMs" deve ser um inteiro positivo (milissegundos)`)
    }
  }
}

function validateI18n(i18n) {
  if (!isPlainObject(i18n)) fail('"i18n" deve ser um objeto')
  requireKnownKeys(i18n, I18N_KEYS, 'i18n: ')
  const { defaultLocale, fallbackLocale, supportedLocales, autoDetect } = i18n
  optionalString(defaultLocale, 'i18n.defaultLocale')
  optionalString(fallbackLocale, 'i18n.fallbackLocale')
  if (autoDetect !== undefined && typeof autoDetect !== 'boolean') {
    fail('"i18n.autoDetect" deve ser true ou false')
  }
  if (supportedLocales !== undefined) {
    if (!Array.isArray(supportedLocales)) fail('"i18n.supportedLocales" deve ser um array')
    for (const loc of supportedLocales) {
      if (typeof loc === 'string') continue
      if (!isPlainObject(loc) || typeof loc.code !== 'string') {
        fail('"i18n.supportedLocales" deve conter strings de locale ou objetos { code, label, dir? }')
      }
    }
  }
}

export function validateOrganization(org, where = CONFIG_FILE) {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  if (org === undefined || org === null || org === false) return null
  if (org === true) return { ...DEFAULT_MOCK_ORGANIZATION }
  if (!isPlainObject(org)) err('"organization" deve ser um objeto ou boolean')
  requireKnownKeys(org, ORGANIZATION_KEYS, 'organization: ')

  const {
    enabled = true,
    name = DEFAULT_MOCK_ORGANIZATION.name,
    logo = DEFAULT_MOCK_ORGANIZATION.logo,
    logoDark = '',
    tagline = DEFAULT_MOCK_ORGANIZATION.tagline,
    primaryColor = DEFAULT_MOCK_ORGANIZATION.primaryColor,
    accentColor = DEFAULT_MOCK_ORGANIZATION.accentColor,
    supportEmail = DEFAULT_MOCK_ORGANIZATION.supportEmail,
    website = DEFAULT_MOCK_ORGANIZATION.website,
    footerText = DEFAULT_MOCK_ORGANIZATION.footerText,
    backendUrl = '',
    allowRuntimeEdit = true,
  } = org

  if (typeof enabled !== 'boolean') err('"organization.enabled" deve ser true ou false')
  if (enabled === false) return { enabled: false }

  optionalString(name, 'organization.name')
  optionalString(logo, 'organization.logo')
  optionalString(logoDark, 'organization.logoDark')
  optionalString(tagline, 'organization.tagline')
  optionalString(primaryColor, 'organization.primaryColor')
  optionalString(accentColor, 'organization.accentColor')
  optionalString(supportEmail, 'organization.supportEmail')
  optionalString(website, 'organization.website')
  optionalString(footerText, 'organization.footerText')
  optionalString(backendUrl, 'organization.backendUrl')
  if (typeof allowRuntimeEdit !== 'boolean') err('"organization.allowRuntimeEdit" deve ser true ou false')

  return {
    enabled,
    name,
    logo,
    logoDark,
    tagline,
    primaryColor,
    accentColor,
    supportEmail,
    website,
    footerText,
    backendUrl,
    allowRuntimeEdit,
  }
}

export function validateSocialAuth(socialAuth, where = CONFIG_FILE) {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  const checkOptionalString = (value, field) => {
    if (value !== undefined && typeof value !== 'string') err(`"${field}" deve ser texto`)
  }

  if (socialAuth === false) {
    return {
      enabled: false,
      googleClientId: '',
      microsoftClientId: '',
      microsoftTenantId: 'common',
      googleScopes: '',
      microsoftScopes: '',
      requestDriveScope: false,
      providers: 'none',
    }
  }
  if (socialAuth === undefined || socialAuth === null || socialAuth === true) {
    return {
      enabled: true,
      googleClientId: '',
      microsoftClientId: '',
      microsoftTenantId: 'common',
      googleScopes: '',
      microsoftScopes: '',
      requestDriveScope: false,
      providers: 'all',
    }
  }
  if (!isPlainObject(socialAuth)) err('"socialAuth" deve ser um objeto ou boolean')
  for (const key of Object.keys(socialAuth)) {
    if (!SOCIAL_AUTH_KEYS.includes(key)) {
      err(`socialAuth: "${key}" não é uma opção conhecida (use ${SOCIAL_AUTH_KEYS.map((k) => `"${k}"`).join(', ')})`)
    }
  }

  const {
    enabled = true,
    googleClientId = '',
    microsoftClientId = '',
    microsoftTenantId = 'common',
    googleScopes = '',
    microsoftScopes = '',
    requestDriveScope = false,
    providers: explicitProviders,
  } = socialAuth

  if (typeof enabled !== 'boolean') err('"socialAuth.enabled" deve ser true ou false')
  checkOptionalString(googleClientId, 'socialAuth.googleClientId')
  checkOptionalString(microsoftClientId, 'socialAuth.microsoftClientId')
  checkOptionalString(microsoftTenantId, 'socialAuth.microsoftTenantId')
  checkOptionalString(googleScopes, 'socialAuth.googleScopes')
  checkOptionalString(microsoftScopes, 'socialAuth.microsoftScopes')
  if (typeof requestDriveScope !== 'boolean') err('"socialAuth.requestDriveScope" deve ser true ou false')
  if (explicitProviders !== undefined && !['all', 'google', 'microsoft', 'none'].includes(explicitProviders)) {
    err('"socialAuth.providers" deve ser "all", "google", "microsoft" ou "none"')
  }

  const gId = googleClientId.trim()
  const msId = microsoftClientId.trim()
  let providers = explicitProviders || 'all'
  if (enabled === false) providers = 'none'
  else if (!explicitProviders) {
    if (gId && !msId) providers = 'google'
    else if (!gId && msId) providers = 'microsoft'
  }

  return {
    enabled,
    googleClientId: gId,
    microsoftClientId: msId,
    microsoftTenantId: microsoftTenantId.trim() || 'common',
    googleScopes: googleScopes.trim(),
    microsoftScopes: microsoftScopes.trim(),
    requestDriveScope,
    providers,
  }
}

export function validateWakeLock(wakeLock, where = CONFIG_FILE) {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  if (wakeLock === false || wakeLock === null) {
    return { enabled: false, defaultActive: false }
  }
  if (wakeLock === undefined || wakeLock === true) {
    return { enabled: true, defaultActive: true }
  }
  if (!isPlainObject(wakeLock)) err('"wakeLock" deve ser um objeto ou boolean')
  for (const key of Object.keys(wakeLock)) {
    if (!WAKE_LOCK_KEYS.includes(key)) {
      err(`wakeLock: "${key}" não é uma opção conhecida (use ${WAKE_LOCK_KEYS.map((k) => `"${k}"`).join(', ')})`)
    }
  }
  const { enabled = true, defaultActive = true } = wakeLock
  if (typeof enabled !== 'boolean') err('"wakeLock.enabled" deve ser true ou false')
  if (typeof defaultActive !== 'boolean') err('"wakeLock.defaultActive" deve ser true ou false')
  if (enabled === false) return { enabled: false, defaultActive: false }
  return { enabled: true, defaultActive }
}

/** Valida a configuração opt-out do prompt de instalação PWA
 *  (`installPrompt.enabled` é true por padrão; apps podem desabilitar com
 *  `installPrompt: false` ou `installPrompt: { enabled: false }`). */
export function validateInstallPrompt(installPrompt, where = CONFIG_FILE) {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  const disabled = (dismissDays = 14) => ({
    enabled: false,
    iosHint: false,
    dismissDays,
    showInDrawer: false,
  })
  if (installPrompt === false || installPrompt === null) {
    return disabled()
  }
  if (installPrompt === undefined || installPrompt === true) {
    return { enabled: true, iosHint: true, dismissDays: 14, showInDrawer: true }
  }
  if (!isPlainObject(installPrompt)) err('"installPrompt" deve ser um objeto ou boolean')
  for (const key of Object.keys(installPrompt)) {
    if (!INSTALL_PROMPT_KEYS.includes(key)) {
      err(
        `installPrompt: "${key}" não é uma opção conhecida (use ${INSTALL_PROMPT_KEYS.map((k) => `"${k}"`).join(', ')})`,
      )
    }
  }
  const { enabled = true, iosHint = true, dismissDays = 14, showInDrawer = true } = installPrompt
  if (typeof enabled !== 'boolean') err('"installPrompt.enabled" deve ser true ou false')
  if (typeof iosHint !== 'boolean') err('"installPrompt.iosHint" deve ser true ou false')
  if (typeof dismissDays !== 'number' || !Number.isFinite(dismissDays) || dismissDays < 0) {
    err('"installPrompt.dismissDays" deve ser um número >= 0')
  }
  if (typeof showInDrawer !== 'boolean') err('"installPrompt.showInDrawer" deve ser true ou false')
  if (enabled === false) return disabled(dismissDays)
  return { enabled: true, iosHint, dismissDays, showInDrawer }
}

/** Valida a configuração opt-in de WebRTC (`webrtc.enabled` é false por padrão). */
export function validateWebRtc(webrtc, where = 'createAppShell') {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  const disabled = () => ({
    enabled: false,
    signalingUrl: '',
    iceServers: [...DEFAULT_WEBRTC_ICE_SERVERS],
    turnBackend: '',
    turnPath: '',
    keepAwakeDuringCall: false,
    features: { audio: false, video: false, screenShare: false, dataChannel: false },
  })
  if (webrtc === undefined || webrtc === null || webrtc === false) return disabled()
  if (webrtc === true) {
    return {
      enabled: true,
      signalingUrl: '',
      iceServers: [...DEFAULT_WEBRTC_ICE_SERVERS],
      turnBackend: '',
      turnPath: '',
      keepAwakeDuringCall: true,
      features: { audio: true, video: true, screenShare: true, dataChannel: true },
    }
  }
  if (!isPlainObject(webrtc)) {
    err('"webrtc" deve ser um objeto ou boolean')
  }
  const checkKeys = (obj, known, prefix) => {
    for (const key of Object.keys(obj)) {
      if (!known.includes(key)) {
        err(`${prefix}"${key}" não é uma opção conhecida (use ${known.map((k) => `"${k}"`).join(', ')})`)
      }
    }
  }
  checkKeys(webrtc, WEBRTC_KEYS, 'webrtc: ')
  const {
    enabled = false,
    signalingUrl = '',
    iceServers = [...DEFAULT_WEBRTC_ICE_SERVERS],
    turnBackend = '',
    turnPath = '',
    keepAwakeDuringCall = true,
    features = {},
  } = webrtc
  if (typeof enabled !== 'boolean') err('"webrtc.enabled" deve ser true ou false')
  if (typeof signalingUrl !== 'string') err('"webrtc.signalingUrl" deve ser texto')
  const trimmedUrl = signalingUrl.trim()
  if (trimmedUrl && !/^(wss?:\/\/|\/)/.test(trimmedUrl)) {
    err('"webrtc.signalingUrl" deve começar com ws://, wss:// ou /')
  }
  if (!Array.isArray(iceServers)) err('"webrtc.iceServers" deve ser uma lista')
  for (const server of iceServers) {
    if (typeof server === 'string') {
      if (!server.trim()) err('"webrtc.iceServers" não pode conter strings vazias')
    } else if (isPlainObject(server)) {
      if (!server.urls || (typeof server.urls !== 'string' && !Array.isArray(server.urls))) {
        err('Cada objeto em "webrtc.iceServers" precisa de "urls"')
      }
    } else {
      err('Cada entrada em "webrtc.iceServers" deve ser string (stun:/turn:) ou objeto { urls }')
    }
  }
  if (typeof turnBackend !== 'string') err('"webrtc.turnBackend" deve ser texto')
  if (typeof turnPath !== 'string') err('"webrtc.turnPath" deve ser texto')
  if (typeof keepAwakeDuringCall !== 'boolean') err('"webrtc.keepAwakeDuringCall" deve ser true ou false')
  if (!isPlainObject(features)) err('"webrtc.features" deve ser um objeto')
  checkKeys(features, WEBRTC_FEATURE_KEYS, 'webrtc.features: ')
  for (const key of WEBRTC_FEATURE_KEYS) {
    if (features[key] !== undefined && typeof features[key] !== 'boolean') {
      err(`"webrtc.features.${key}" deve ser true ou false`)
    }
  }
  if (enabled === false) {
    return {
      ...disabled(),
      signalingUrl: trimmedUrl,
      iceServers: [...iceServers],
      turnBackend,
      turnPath,
    }
  }
  return {
    enabled: true,
    signalingUrl: trimmedUrl,
    iceServers: [...iceServers],
    turnBackend,
    turnPath,
    keepAwakeDuringCall,
    features: {
      audio: features.audio ?? true,
      video: features.video ?? true,
      screenShare: features.screenShare ?? true,
      dataChannel: features.dataChannel ?? true,
    },
  }
}

/** Valida a configuração opt-in de Convites (`invites.enabled` é false por padrão). */
export function validateInvites(invites, where = 'createAppShell') {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  const isBuildConfig = where === CONFIG_FILE
  const defaults = () => ({
    enabled: false,
    backend: '',
    basePath: '/invites',
    routePrefix: 'convite',
    defaultTtlHours: 72,
    allowMultiUseLinks: true,
    channels: [...INVITES_CHANNELS],
    showInDrawer: true,
    notifyOnReceive: true,
    strictEmailMatch: 'warn',
    purposes: {},
    ...(isBuildConfig ? {} : { provider: null, onAccept: null, onDecline: null, onCreate: null }),
  })

  if (invites === undefined || invites === null || invites === false) return defaults()
  if (invites === true) {
    return { ...defaults(), enabled: true }
  }
  if (!isPlainObject(invites)) {
    err('"invites" deve ser um objeto ou boolean')
  }

  const allowedKeys = isBuildConfig
    ? INVITES_CONFIG_KEYS
    : [...INVITES_CONFIG_KEYS, ...INVITES_RUNTIME_KEYS]
  for (const key of Object.keys(invites)) {
    if (!allowedKeys.includes(key)) {
      err(`invites: "${key}" não é uma opção conhecida (use ${allowedKeys.map((k) => `"${k}"`).join(', ')})`)
    }
  }

  const {
    enabled = true,
    backend = '',
    basePath = '/invites',
    routePrefix = 'convite',
    defaultTtlHours = 72,
    allowMultiUseLinks = true,
    channels = [...INVITES_CHANNELS],
    showInDrawer = true,
    notifyOnReceive = true,
    strictEmailMatch = 'warn',
    purposes = {},
    provider = null,
    onAccept = null,
    onDecline = null,
    onCreate = null,
  } = invites

  if (typeof enabled !== 'boolean') err('"invites.enabled" deve ser true ou false')
  if (typeof backend !== 'string') err('"invites.backend" deve ser texto')
  if (typeof basePath !== 'string') err('"invites.basePath" deve ser texto')
  if (basePath && !basePath.startsWith('/')) err('"invites.basePath" deve começar com /')
  if (typeof routePrefix !== 'string' || !routePrefix.trim()) err('"invites.routePrefix" deve ser texto não vazio')
  if (typeof defaultTtlHours !== 'number' || !Number.isFinite(defaultTtlHours) || defaultTtlHours <= 0) {
    err('"invites.defaultTtlHours" deve ser número positivo')
  }
  if (typeof allowMultiUseLinks !== 'boolean') err('"invites.allowMultiUseLinks" deve ser true ou false')
  if (typeof showInDrawer !== 'boolean') err('"invites.showInDrawer" deve ser true ou false')
  if (typeof notifyOnReceive !== 'boolean') err('"invites.notifyOnReceive" deve ser true ou false')
  if (!INVITES_STRICT_EMAIL_MODES.includes(strictEmailMatch)) {
    err(`"invites.strictEmailMatch" deve ser ${INVITES_STRICT_EMAIL_MODES.join(', ')}`)
  }
  if (!Array.isArray(channels)) err('"invites.channels" deve ser um array')
  for (const ch of channels) {
    if (typeof ch !== 'string' || !INVITES_CHANNELS.includes(ch)) {
      err(`"invites.channels" não reconhece "${ch}"`)
    }
  }
  if (!isPlainObject(purposes)) err('"invites.purposes" deve ser um objeto { [id]: config }')

  const normalizedPurposes = {}
  for (const [id, rawPurpose] of Object.entries(purposes)) {
    if (!isPlainObject(rawPurpose)) err(`"invites.purposes.${id}" deve ser um objeto`)
    for (const pKey of Object.keys(rawPurpose)) {
      if (!INVITES_PURPOSE_KEYS.includes(pKey)) {
        err(`invites.purposes.${id}: "${pKey}" não é uma opção conhecida`)
      }
      if (isBuildConfig && pKey === 'resolveRedirect') {
        err(`invites.purposes.${id}: "resolveRedirect" deve ficar no createAppShell() (não em appshell.config.js)`)
      }
    }
    if (rawPurpose.roles !== undefined) {
      if (!Array.isArray(rawPurpose.roles)) err(`"invites.purposes.${id}.roles" deve ser um array`)
      for (const role of rawPurpose.roles) {
        if (!isPlainObject(role) || typeof role.value !== 'string' || !role.value) {
          err(`Cada entrada em "invites.purposes.${id}.roles" precisa de "value"`)
        }
      }
    }
    if (
      rawPurpose.strictEmailMatch !== undefined &&
      !INVITES_STRICT_EMAIL_MODES.includes(rawPurpose.strictEmailMatch)
    ) {
      err(`"invites.purposes.${id}.strictEmailMatch" inválido`)
    }
    if (rawPurpose.channels !== undefined) {
      if (!Array.isArray(rawPurpose.channels)) err(`"invites.purposes.${id}.channels" deve ser array`)
      for (const ch of rawPurpose.channels) {
        if (!INVITES_CHANNELS.includes(ch)) err(`"invites.purposes.${id}.channels" não reconhece "${ch}"`)
      }
    }
    if (rawPurpose.resolveRedirect !== undefined && typeof rawPurpose.resolveRedirect !== 'function') {
      err(`"invites.purposes.${id}.resolveRedirect" deve ser uma função`)
    }
    normalizedPurposes[id] = { ...rawPurpose, id: rawPurpose.id || id }
  }

  if (!isBuildConfig) {
    if (provider !== null) {
      if (typeof provider !== 'object') err('"invites.provider" deve ser um objeto')
      for (const op of ['create', 'resolveToken', 'accept', 'decline', 'revoke']) {
        if (typeof provider[op] !== 'function') {
          err(`"invites.provider.${op}" é obrigatório e deve ser função`)
        }
      }
    }
    for (const [hookName, hookFn] of [
      ['onAccept', onAccept],
      ['onDecline', onDecline],
      ['onCreate', onCreate],
    ]) {
      if (hookFn !== null && typeof hookFn !== 'function') {
        err(`"invites.${hookName}" deve ser uma função`)
      }
    }
  }

  return {
    enabled: Boolean(enabled),
    backend: backend.trim(),
    basePath: basePath || '/invites',
    routePrefix: routePrefix.trim().replace(/^[/#]+|[/#]+$/g, ''),
    defaultTtlHours,
    allowMultiUseLinks,
    channels: [...channels],
    showInDrawer,
    notifyOnReceive,
    strictEmailMatch,
    purposes: normalizedPurposes,
    ...(isBuildConfig ? {} : { provider, onAccept, onDecline, onCreate }),
  }
}

export const COMPLIANCE_KEYS = [
  'enabled',
  'profile',
  'applicableStandards',
  'checks',
  'attestations',
  'showInDrawer',
  'routePrefix',
  'auditReport',
]

export function validateCompliance(compliance, where = 'createAppShell') {
  const err = (message) => {
    throw new Error(`${where}: ${message}`)
  }
  const isBuildConfig = where === CONFIG_FILE
  if (compliance === undefined || compliance === null || compliance === false) {
    return {
      enabled: false,
      profile: 'general',
      applicableStandards: null,
      checks: [],
      attestations: {},
      showInDrawer: true,
      routePrefix: 'conformidade',
      auditReport: null,
    }
  }
  if (compliance === true) {
    return {
      enabled: true,
      profile: 'general',
      applicableStandards: null,
      checks: [],
      attestations: {},
      showInDrawer: true,
      routePrefix: 'conformidade',
      auditReport: null,
    }
  }
  if (!isPlainObject(compliance)) err('"compliance" deve ser um objeto ou boolean')
  for (const key of Object.keys(compliance)) {
    if (!COMPLIANCE_KEYS.includes(key)) {
      err(`compliance: "${key}" não é uma opção conhecida (use ${COMPLIANCE_KEYS.map((k) => `"${k}"`).join(', ')})`)
    }
    if (isBuildConfig && key === 'checks') {
      err('compliance.checks deve ser passado em createAppShell() (não em appshell.config.js)')
    }
  }

  const {
    enabled = true,
    profile = 'general',
    applicableStandards = null,
    checks = [],
    attestations = {},
    showInDrawer = true,
    routePrefix = 'conformidade',
    auditReport = null,
  } = compliance

  if (typeof enabled !== 'boolean') err('"compliance.enabled" deve ser true ou false')
  if (typeof profile !== 'string' || !COMPLIANCE_PROFILE_IDS.includes(profile)) {
    err(`"compliance.profile" deve ser um de: ${COMPLIANCE_PROFILE_IDS.join(', ')}`)
  }
  if (applicableStandards !== null) {
    if (!Array.isArray(applicableStandards)) err('"compliance.applicableStandards" deve ser um array')
    for (const stdId of applicableStandards) {
      if (typeof stdId !== 'string' || !COMPLIANCE_STANDARD_IDS.includes(stdId)) {
        err(`"compliance.applicableStandards" não reconhece "${stdId}"`)
      }
    }
  }
  if (!isBuildConfig) {
    if (!Array.isArray(checks)) err('"compliance.checks" deve ser um array')
    for (const check of checks) {
      if (!isPlainObject(check) || !check.id || typeof check.run !== 'function') {
        err('Cada entrada em "compliance.checks" precisa de "id" e função "run"')
      }
    }
  }
  if (!isPlainObject(attestations)) err('"compliance.attestations" deve ser um objeto { [controlId]: { status, ... } }')
  if (typeof showInDrawer !== 'boolean') err('"compliance.showInDrawer" deve ser true ou false')
  if (typeof routePrefix !== 'string' || !routePrefix.trim()) err('"compliance.routePrefix" deve ser texto não vazio')

  return {
    enabled: Boolean(enabled),
    profile,
    applicableStandards: applicableStandards ? [...new Set(applicableStandards)] : null,
    checks: isBuildConfig ? [] : checks,
    attestations: { ...attestations },
    showInDrawer,
    routePrefix: routePrefix.trim().replace(/^[/#]+|[/#]+$/g, ''),
    auditReport,
  }
}

/** Valida o appshell.config.js (as opções de acessibilidade ficam com
 *  resolveAccessibility, no defineAppShellConfig). Devolve a própria config. */
export function validateAppConfig(config) {
  if (!isPlainObject(config)) fail('a config deve ser um objeto')
  requireKnownKeys(config, KNOWN_KEYS, '')
  rejectSecrets(config)

  const { title, storagePrefix, analytics, push, backends, share, debug } = config
  optionalString(title, 'title')
  optionalString(storagePrefix, 'storagePrefix')
  if (storagePrefix === '') fail('"storagePrefix" não pode ser vazio (omita para usar o name do package.json)')
  if (debug !== undefined && typeof debug !== 'boolean') fail('"debug" deve ser true ou false')

  if (analytics !== undefined) {
    if (!isPlainObject(analytics)) fail('"analytics" deve ser um objeto')
    requireKnownKeys(analytics, ANALYTICS_KEYS, 'analytics: ')
    validateAnalytics(analytics, CONFIG_FILE)
  }

  if (push !== undefined) {
    if (!isPlainObject(push)) fail('"push" deve ser um objeto')
    requireKnownKeys(push, PUSH_KEYS, 'push: ')
    optionalString(push.vapidPublicKey, 'push.vapidPublicKey')
    if (push.vapidPublicKey && !VAPID_KEY_PATTERN.test(push.vapidPublicKey)) {
      fail('"push.vapidPublicKey" deve ser a chave *pública* VAPID em base64url')
    }
    optionalString(push.backend, 'push.backend')
    optionalString(push.path, 'push.path')
    if (Boolean(push.backend) !== Boolean(push.path)) {
      fail('"push.backend" e "push.path" andam juntos (o shell faz POST da inscrição em path, nesse backend)')
    }
    if (push.backend && !backends?.[push.backend]) {
      fail(`"push.backend" aponta para "${push.backend}", que não está em "backends"`)
    }
  }

  if (backends !== undefined) validateBackends(backends)
  if (config.i18n !== undefined) validateI18n(config.i18n)
  if (config.organization !== undefined) validateOrganization(config.organization, CONFIG_FILE)
  if (config.socialAuth !== undefined) validateSocialAuth(config.socialAuth, CONFIG_FILE)
  if (config.wakeLock !== undefined) validateWakeLock(config.wakeLock, CONFIG_FILE)
  if (config.webrtc !== undefined) validateWebRtc(config.webrtc, CONFIG_FILE)
  if (config.invites !== undefined) {
    const validatedInvites = validateInvites(config.invites, CONFIG_FILE)
    if (validatedInvites.backend && backends && !backends[validatedInvites.backend]) {
      fail(`"invites.backend" aponta para "${validatedInvites.backend}", que não está em "backends"`)
    }
  }
  if (config.compliance !== undefined) validateCompliance(config.compliance, CONFIG_FILE)
  if (config.installPrompt !== undefined) validateInstallPrompt(config.installPrompt, CONFIG_FILE)

  if (share !== undefined) {
    if (typeof share !== 'boolean') {
      if (!isPlainObject(share)) fail('"share" deve ser um objeto ou boolean')
      requireKnownKeys(share, SHARE_KEYS, 'share: ')
      if (share.enabled !== undefined && typeof share.enabled !== 'boolean') {
        fail('"share.enabled" deve ser true ou false')
      }
      optionalString(share.title, 'share.title')
      optionalString(share.text, 'share.text')
      optionalString(share.url, 'share.url')
      if (share.networks !== undefined) {
        if (!Array.isArray(share.networks)) fail('"share.networks" deve ser um array')
        for (const net of share.networks) {
          if (typeof net !== 'string' || !SUPPORTED_SHARE_NETWORKS.includes(net.toLowerCase())) {
            fail(`"share.networks" não reconhece "${net}"`)
          }
        }
      }
    }
  }

  return config
}

/** 'push.vapidPublicKey' -> 'VITE_APPSHELL_PUSH_VAPID_PUBLIC_KEY' */
export function envName(path) {
  return (
    ENV_PREFIX +
    path
      .split('.')
      .map((part) => part.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/-/g, '_').toUpperCase())
      .join('_')
  )
}

function getPath(object, path) {
  return path.split('.').reduce((node, key) => node?.[key], object)
}

/** Grava em uma cópia, criando os objetos intermediários. */
function setPath(object, path, value) {
  const keys = path.split('.')
  const last = keys.pop()
  let node = object
  for (const key of keys) {
    node[key] = isPlainObject(node[key]) ? { ...node[key] } : {}
    node = node[key]
  }
  node[last] = value
}

/**
 * Aplica as variáveis de ambiente sobre a config do arquivo. Devolve
 * { config, sources }: sources diz, para cada caminho sobrescrevível com
 * valor, de onde ele veio (o nome da variável ou o arquivo) — a tela de
 * Config mostra isso. Variável vazia não conta (VITE_X= no .env.example
 * não apaga o padrão do arquivo).
 */
export function applyEnvOverrides(config, env = {}, paths = overridablePaths(config), legacy = LEGACY_ENV) {
  const result = structuredClone(config)
  const sources = {}
  for (const path of paths) {
    const candidates = [envName(path), legacy[path]].filter(Boolean)
    const name = candidates.find((n) => typeof env[n] === 'string' && env[n] !== '')
    if (name) {
      setPath(result, path, env[name])
      sources[path] = name
    } else if (getPath(config, path) !== undefined && getPath(config, path) !== '') {
      sources[path] = CONFIG_FILE
    }
  }
  return { config: result, sources }
}

/**
 * O que o preset entrega ao navegador: a config do arquivo já com o
 * ambiente aplicado, validada de novo (um id do GA4 errado vindo do
 * ambiente também quebra o build), sem as chaves só de build e com o
 * storagePrefix resolvido. Roda no Node.
 */
export function resolveAppConfig(config, { env = {}, packageName } = {}) {
  validateAppConfig(config)
  const { config: overridden, sources } = applyEnvOverrides(config, env)
  validateAppConfig(overridden)
  const runtime = Object.fromEntries(Object.entries(overridden).filter(([key]) => !BUILD_ONLY_KEYS.includes(key)))
  runtime.storagePrefix = overridden.storagePrefix ?? packageName
  return { config: runtime, sources }
}

/** No navegador: o que o preset resolveu no build. Fora do Vite (um teste
 *  sem o preset), vazio. */
export const appConfig =
  typeof __APPSHELL_CONFIG__ !== 'undefined' ? __APPSHELL_CONFIG__ : { config: {}, sources: {} }

/** De onde veio o valor de um caminho: nome da variável de ambiente,
 *  'appshell.config.js' ou null (não configurado). */
export function configSource(path, resolved = appConfig) {
  return resolved.sources[path] ?? null
}

/**
 * Mescla a config do arquivo com a do createAppShell(). O main.js vence
 * campo a campo — mas o normal é ele nem repetir o que está no arquivo.
 * analytics.cookiePrefix, se ninguém disser, é o prefixo de storage: dois
 * apps na mesma origem não dividem os cookies do GA4.
 */
export function mergeAppConfig(config, file = appConfig.config) {
  if (!config || typeof config !== 'object') return config
  const merged = { ...config }
  if (merged.title === undefined && file.title !== undefined) merged.title = file.title
  if (merged.debug === undefined && file.debug !== undefined) merged.debug = file.debug

  if (config.analytics !== null && (file.analytics || config.analytics)) {
    merged.analytics = { ...file.analytics, ...config.analytics }
    if (merged.analytics.cookiePrefix === undefined && file.storagePrefix) {
      merged.analytics.cookiePrefix = file.storagePrefix
    }
  }
  if (config.push !== null && (file.push || config.push)) {
    merged.push = { ...file.push, ...config.push }
  }
  if (config.share !== null && (file.share !== undefined || config.share !== undefined)) {
    if (config.share === false || (config.share === undefined && file.share === false)) {
      merged.share = false
    } else {
      const fileShare = isPlainObject(file.share) ? file.share : (file.share ? { enabled: true } : {})
      const configShare = isPlainObject(config.share) ? config.share : (config.share ? { enabled: true } : {})
      merged.share = { ...fileShare, ...configShare }
    }
  } else if (config.share === null) {
    merged.share = null
  }
  if (config.i18n !== null && (file.i18n || config.i18n)) {
    merged.i18n = { ...file.i18n, ...config.i18n }
  }
  if (config.organization !== null && (file.organization !== undefined || config.organization !== undefined)) {
    if (config.organization === false || (config.organization === undefined && file.organization === false)) {
      merged.organization = false
    } else {
      const fileOrg = isPlainObject(file.organization)
        ? file.organization
        : file.organization
          ? { ...DEFAULT_MOCK_ORGANIZATION }
          : {}
      const configOrg = isPlainObject(config.organization)
        ? config.organization
        : config.organization
          ? { ...DEFAULT_MOCK_ORGANIZATION }
          : {}
      merged.organization = { ...fileOrg, ...configOrg }
    }
  } else if (config.organization === null) {
    merged.organization = null
  }
  if (config.socialAuth !== null && (file.socialAuth !== undefined || config.socialAuth !== undefined)) {
    if (config.socialAuth === false || (config.socialAuth === undefined && file.socialAuth === false)) {
      merged.socialAuth = false
    } else {
      const fileSocial = isPlainObject(file.socialAuth) ? file.socialAuth : {}
      const configSocial = isPlainObject(config.socialAuth) ? config.socialAuth : {}
      merged.socialAuth = { ...fileSocial, ...configSocial }
    }
  } else if (config.socialAuth === null) {
    merged.socialAuth = null
  }
  if (config.wakeLock !== null && (file.wakeLock !== undefined || config.wakeLock !== undefined)) {
    if (config.wakeLock === false || (config.wakeLock === undefined && file.wakeLock === false)) {
      merged.wakeLock = false
    } else {
      const fileWakeLock = isPlainObject(file.wakeLock)
        ? file.wakeLock
        : file.wakeLock
          ? { enabled: true, defaultActive: true }
          : {}
      const configWakeLock = isPlainObject(config.wakeLock)
        ? config.wakeLock
        : config.wakeLock
          ? { enabled: true, defaultActive: true }
          : {}
      merged.wakeLock = { ...fileWakeLock, ...configWakeLock }
    }
  } else if (config.wakeLock === null) {
    merged.wakeLock = null
  }
  if (config.webrtc !== null && (file.webrtc !== undefined || config.webrtc !== undefined)) {
    if (config.webrtc === false || (config.webrtc === undefined && file.webrtc === false)) {
      merged.webrtc = false
    } else {
      const fileWebRtc = isPlainObject(file.webrtc)
        ? file.webrtc
        : file.webrtc
          ? { enabled: true }
          : {}
      const configWebRtc = isPlainObject(config.webrtc)
        ? config.webrtc
        : config.webrtc
          ? { enabled: true }
          : {}
      const nextWebRtc = { ...fileWebRtc, ...configWebRtc }
      if (isPlainObject(fileWebRtc.features) || isPlainObject(configWebRtc.features)) {
        nextWebRtc.features = {
          ...(isPlainObject(fileWebRtc.features) ? fileWebRtc.features : {}),
          ...(isPlainObject(configWebRtc.features) ? configWebRtc.features : {}),
        }
      }
      merged.webrtc = nextWebRtc
    }
  } else if (config.webrtc === null) {
    merged.webrtc = null
  }
  if (config.invites !== null && (file.invites !== undefined || config.invites !== undefined)) {
    if (config.invites === false || (config.invites === undefined && file.invites === false)) {
      merged.invites = false
    } else {
      const fileInvites = isPlainObject(file.invites) ? file.invites : file.invites ? { enabled: true } : {}
      const configInvites = isPlainObject(config.invites)
        ? config.invites
        : config.invites
          ? { enabled: true }
          : {}
      const nextInvites = { ...fileInvites, ...configInvites }
      if (isPlainObject(fileInvites.purposes) || isPlainObject(configInvites.purposes)) {
        nextInvites.purposes = {
          ...(isPlainObject(fileInvites.purposes) ? fileInvites.purposes : {}),
          ...(isPlainObject(configInvites.purposes) ? configInvites.purposes : {}),
        }
      }
      merged.invites = nextInvites
    }
  } else if (config.invites === null) {
    merged.invites = null
  }
  if (config.compliance !== null && (file.compliance !== undefined || config.compliance !== undefined)) {
    if (config.compliance === false || (config.compliance === undefined && file.compliance === false)) {
      merged.compliance = false
    } else {
      const fileComp = isPlainObject(file.compliance) ? file.compliance : file.compliance ? { enabled: true } : {}
      const configComp = isPlainObject(config.compliance)
        ? config.compliance
        : config.compliance
          ? { enabled: true }
          : {}
      const nextComp = { ...fileComp, ...configComp }
      if (isPlainObject(fileComp.attestations) || isPlainObject(configComp.attestations)) {
        nextComp.attestations = {
          ...(isPlainObject(fileComp.attestations) ? fileComp.attestations : {}),
          ...(isPlainObject(configComp.attestations) ? configComp.attestations : {}),
        }
      }
      merged.compliance = nextComp
    }
  } else if (config.compliance === null) {
    merged.compliance = null
  }
  if (config.installPrompt !== null && (file.installPrompt !== undefined || config.installPrompt !== undefined)) {
    if (config.installPrompt === false || (config.installPrompt === undefined && file.installPrompt === false)) {
      merged.installPrompt = false
    } else {
      const fileInstall = isPlainObject(file.installPrompt)
        ? file.installPrompt
        : file.installPrompt
          ? { enabled: true }
          : {}
      const configInstall = isPlainObject(config.installPrompt)
        ? config.installPrompt
        : config.installPrompt
          ? { enabled: true }
          : {}
      merged.installPrompt = { ...fileInstall, ...configInstall }
    }
  } else if (config.installPrompt === null) {
    merged.installPrompt = null
  }
  return merged
}
