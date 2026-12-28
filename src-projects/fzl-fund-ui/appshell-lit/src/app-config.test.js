import { describe, expect, it } from 'vitest'
import {
  CONFIG_FILE,
  DEFAULT_MOCK_ORGANIZATION,
  applyEnvOverrides,
  configSource,
  envName,
  mergeAppConfig,
  resolveAppConfig,
  validateAppConfig,
  validateOrganization,
  validateSocialAuth,
  validateWakeLock,
  validateInstallPrompt,
} from './app-config.js'

describe('validateAppConfig', () => {
  it('aceita a config da demo e as opções conhecidas', () => {
    const config = {
      title: 'App',
      storagePrefix: 'app',
      accessibility: false,
      analytics: { id: 'G-ABC123', requireConsent: true, privacyUrl: '#/p' },
      push: { vapidPublicKey: 'BAbc_-' },
      debug: true,
      manifest: { theme_color: '#000' },
    }
    expect(validateAppConfig(config)).toBe(config)
  })

  it('opção desconhecida quebra (um "titulo" não pode sumir em silêncio)', () => {
    expect(() => validateAppConfig({ titulo: 'X' })).toThrow(/"titulo" não é uma opção conhecida/)
    expect(() => validateAppConfig({ analytics: { measurementId: 'G-1' } })).toThrow(/analytics: "measurementId"/)
  })

  it('recusa segredos em qualquer nível', () => {
    expect(() => validateAppConfig({ push: { vapidPrivateKey: 'x' } })).toThrow(/push.vapidPrivateKey" parece um segredo/)
    expect(() => validateAppConfig({ manifest: { clientSecret: 'x' } })).toThrow(/segredo/)
    expect(() => validateAppConfig({ workbox: { runtimeCaching: [{ password: 'x' }] } })).toThrow(/runtimeCaching.0.password/)
  })

  it('valida os tipos e formatos', () => {
    expect(() => validateAppConfig({ title: 1 })).toThrow(/"title" deve ser texto/)
    expect(() => validateAppConfig({ storagePrefix: '' })).toThrow(/não pode ser vazio/)
    expect(() => validateAppConfig({ debug: 'sim' })).toThrow(/"debug"/)
    expect(() => validateAppConfig({ analytics: { id: 'UA-123' } })).toThrow(/não é um Measurement ID/)
    expect(() => validateAppConfig({ push: { vapidPublicKey: 'não é chave' } })).toThrow(/base64url/)
  })
})

describe('backends', () => {
  it('aceita a forma completa e a mínima', () => {
    const backends = {
      api: { url: 'https://api.test/v1', auth: 'bearer', health: '/health', timeoutMs: 5000 },
      arquivos: { url: '/files' },
      ainda: { url: '' },
    }
    expect(() => validateAppConfig({ backends, push: { backend: 'api', path: '/push' } })).not.toThrow()
  })

  it('recusa nome, url, auth, health e timeout inválidos, e opção desconhecida', () => {
    const bad = (backend, name = 'api') => () => validateAppConfig({ backends: { [name]: backend } })
    expect(bad({ url: 'x' }, 'Api')).toThrow(/minúsculo/)
    expect(bad({})).toThrow(/"backends.api.url" é obrigatória/)
    expect(bad({ url: 'api.test' })).toThrow(/deve começar com http/)
    expect(bad({ url: '/a', auth: 'basic' })).toThrow(/"none" ou "bearer"/)
    expect(bad({ url: '/a', health: 'health' })).toThrow(/começando com \//)
    expect(bad({ url: '/a', timeoutMs: 0 })).toThrow(/inteiro positivo/)
    expect(bad({ url: '/a', baseUrl: '/b' })).toThrow(/backends.api: "baseUrl"/)
  })

  it('push.backend precisa de path e de um backend declarado', () => {
    expect(() => validateAppConfig({ push: { backend: 'api' } })).toThrow(/andam juntos/)
    expect(() => validateAppConfig({ push: { backend: 'api', path: '/p' } })).toThrow(/não está em "backends"/)
  })

  it('cada backend declarado tem sua variável de url; o nome antigo cria o "api"', () => {
    const file = { backends: { api: { url: 'http://localhost:8080' }, 'meus-arquivos': { url: '' } } }
    const { config, sources } = applyEnvOverrides(file, {
      VITE_APPSHELL_BACKENDS_API_URL: 'https://api.prod',
      VITE_APPSHELL_BACKENDS_MEUS_ARQUIVOS_URL: 'https://files.prod',
    })
    expect(config.backends).toEqual({ api: { url: 'https://api.prod' }, 'meus-arquivos': { url: 'https://files.prod' } })
    expect(sources['backends.meus-arquivos.url']).toBe('VITE_APPSHELL_BACKENDS_MEUS_ARQUIVOS_URL')

    const legacy = resolveAppConfig({}, { env: { VITE_REST_API_BASE_URL: 'http://localhost:8080/api' } })
    expect(legacy.config.backends).toEqual({ api: { url: 'http://localhost:8080/api' } })
    expect(legacy.sources['backends.api.url']).toBe('VITE_REST_API_BASE_URL')
  })

  it('url inválida vinda do ambiente quebra o build', () => {
    expect(() =>
      resolveAppConfig({ backends: { api: { url: '' } } }, { env: { VITE_APPSHELL_BACKENDS_API_URL: 'api.prod' } }),
    ).toThrow(/deve começar com http/)
  })
})

describe('variáveis de ambiente', () => {
  it('nome = VITE_APPSHELL_ + caminho em MAIÚSCULAS_COM_SUBLINHADO', () => {
    expect(envName('title')).toBe('VITE_APPSHELL_TITLE')
    expect(envName('push.vapidPublicKey')).toBe('VITE_APPSHELL_PUSH_VAPID_PUBLIC_KEY')
    expect(envName('backends.meu-api.url')).toBe('VITE_APPSHELL_BACKENDS_MEU_API_URL')
  })

  it('sobrescreve o arquivo, criando o caminho se preciso, e diz de onde veio cada valor', () => {
    const file = { title: 'Do arquivo', push: { vapidPublicKey: '' } }
    const env = { VITE_APPSHELL_ANALYTICS_ID: 'G-ENV1', VITE_APPSHELL_PUSH_VAPID_PUBLIC_KEY: 'BKey' }
    const { config, sources } = applyEnvOverrides(file, env)
    expect(config).toEqual({ title: 'Do arquivo', analytics: { id: 'G-ENV1' }, push: { vapidPublicKey: 'BKey' } })
    expect(sources).toEqual({
      title: CONFIG_FILE,
      'analytics.id': 'VITE_APPSHELL_ANALYTICS_ID',
      'push.vapidPublicKey': 'VITE_APPSHELL_PUSH_VAPID_PUBLIC_KEY',
    })
    expect(file.push.vapidPublicKey).toBe('') // não altera o original
  })

  it('nome antigo vale, mas abaixo do novo; variável vazia não apaga o padrão', () => {
    const legacy = applyEnvOverrides({}, { VITE_GA4_MEASUREMENT_ID: 'G-OLD' })
    expect(legacy.config.analytics.id).toBe('G-OLD')
    expect(legacy.sources['analytics.id']).toBe('VITE_GA4_MEASUREMENT_ID')
    const both = applyEnvOverrides({}, { VITE_GA4_MEASUREMENT_ID: 'G-OLD', VITE_APPSHELL_ANALYTICS_ID: 'G-NEW' })
    expect(both.config.analytics.id).toBe('G-NEW')
    expect(applyEnvOverrides({ title: 'Arquivo' }, { VITE_APPSHELL_TITLE: '' }).config.title).toBe('Arquivo')
  })

  it('resolveAppConfig valida o resultado: id errado vindo do ambiente quebra o build', () => {
    expect(() => resolveAppConfig({}, { env: { VITE_APPSHELL_ANALYTICS_ID: 'errado' } })).toThrow(/Measurement ID/)
  })

  it('resolveAppConfig tira as opções de build e resolve o storagePrefix', () => {
    const { config } = resolveAppConfig(
      { title: 'X', manifest: { a: 1 }, workbox: {}, accessibility: false },
      { packageName: 'meu-app' },
    )
    expect(config).toEqual({ title: 'X', storagePrefix: 'meu-app' })
    expect(resolveAppConfig({ storagePrefix: 'px' }, { packageName: 'meu-app' }).config.storagePrefix).toBe('px')
  })

  it('configSource lê de onde veio um valor', () => {
    const resolved = { config: {}, sources: { title: CONFIG_FILE } }
    expect(configSource('title', resolved)).toBe(CONFIG_FILE)
    expect(configSource('analytics.id', resolved)).toBe(null)
  })
})

describe('mergeAppConfig', () => {
  const file = {
    title: 'Do arquivo',
    storagePrefix: 'app',
    analytics: { id: 'G-1', requireConsent: true },
    push: { vapidPublicKey: 'BKey' },
  }

  it('o arquivo preenche o que o main.js não disse; cookiePrefix padrão = storagePrefix', () => {
    const onSubscribe = () => {}
    expect(mergeAppConfig({ mount: '#app', push: { onSubscribe } }, file)).toEqual({
      mount: '#app',
      title: 'Do arquivo',
      analytics: { id: 'G-1', requireConsent: true, cookiePrefix: 'app' },
      push: { vapidPublicKey: 'BKey', onSubscribe },
    })
  })

  it('o main.js vence campo a campo, e null desliga o que o arquivo ligou', () => {
    const merged = mergeAppConfig({ title: 'Do main', analytics: { id: 'G-2' }, push: null }, file)
    expect(merged.title).toBe('Do main')
    expect(merged.analytics.id).toBe('G-2')
    expect(merged.analytics.requireConsent).toBe(true)
    expect(merged.push).toBe(null)
    expect(mergeAppConfig({ analytics: null }, file).analytics).toBe(null)
  })

  it('sem arquivo, a config passa como veio', () => {
    const config = { title: 'X' }
    expect(mergeAppConfig(config, {})).toEqual(config)
  })

  it('mescla share do arquivo e do main.js, e false/null desliga', () => {
    const fileWithShare = { ...file, share: { title: 'Compartilhar App', networks: ['whatsapp'] } }
    expect(mergeAppConfig({ share: { networks: ['telegram'] } }, fileWithShare).share).toEqual({
      title: 'Compartilhar App',
      networks: ['telegram'],
    })
    expect(mergeAppConfig({ share: false }, fileWithShare).share).toBe(false)
    expect(mergeAppConfig({ share: null }, fileWithShare).share).toBe(null)
  })
})

describe('validateAppConfig — share', () => {
  it('aceita share booleano ou objeto válido', () => {
    expect(() => validateAppConfig({ share: true })).not.toThrow()
    expect(() => validateAppConfig({ share: false })).not.toThrow()
    expect(() =>
      validateAppConfig({
        share: {
          enabled: true,
          title: 'Compartilhe',
          networks: ['whatsapp', 'telegram', 'facebook', 'x', 'linkedin', 'copy'],
          text: 'Meu app',
          url: 'https://app.test',
        },
      }),
    ).not.toThrow()
  })

  it('recusa chave desconhecida em share ou tipo inválido', () => {
    expect(() => validateAppConfig({ share: { extra: 1 } })).toThrow(/share: "extra" não é uma opção conhecida/)
    expect(() => validateAppConfig({ share: 'sim' })).toThrow(/"share" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ share: { enabled: 'sim' } })).toThrow(/"share.enabled" deve ser true ou false/)
    expect(() => validateAppConfig({ share: { networks: ['invalida'] } })).toThrow(/não reconhece "invalida"/)
  })
})

describe('validateAppConfig — i18n', () => {
  it('aceita configuração i18n válida', () => {
    expect(() =>
      validateAppConfig({
        i18n: {
          defaultLocale: 'pt-BR',
          fallbackLocale: 'pt-BR',
          supportedLocales: ['pt-BR', 'en-US'],
          autoDetect: true,
        },
      }),
    ).not.toThrow()
  })

  it('recusa tipo inválido e chaves desconhecidas em i18n', () => {
    expect(() => validateAppConfig({ i18n: 'pt-BR' })).toThrow(/"i18n" deve ser um objeto/)
    expect(() => validateAppConfig({ i18n: { unknown: 'val' } })).toThrow(/i18n: "unknown" não é uma opção conhecida/)
    expect(() => validateAppConfig({ i18n: { autoDetect: 'sim' } })).toThrow(/"i18n.autoDetect" deve ser true ou false/)
  })
})

describe('validateAppConfig — organization', () => {
  it('aceita organization booleano true, false ou objeto completo', () => {
    expect(validateOrganization(false)).toBeNull()
    expect(validateOrganization(null)).toBeNull()
    expect(validateOrganization(true)).toEqual(DEFAULT_MOCK_ORGANIZATION)
    const custom = {
      name: 'Minha Empresa S.A.',
      tagline: 'Soluções em Crédito',
      primaryColor: '#059669',
      footerText: '© 2026 Minha Empresa',
    }
    const validated = validateOrganization(custom)
    expect(validated.name).toBe('Minha Empresa S.A.')
    expect(validated.primaryColor).toBe('#059669')
    expect(validated.enabled).toBe(true)
  })

  it('recusa tipo inválido e chaves desconhecidas em organization', () => {
    expect(() => validateAppConfig({ organization: 'invalido' })).toThrow(/"organization" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ organization: { unknownKey: 'val' } })).toThrow(/organization: "unknownKey" não é uma opção conhecida/)
    expect(() => validateAppConfig({ organization: { enabled: 'sim' } })).toThrow(/"organization.enabled" deve ser true ou false/)
    expect(() => validateAppConfig({ organization: { allowRuntimeEdit: 'nao' } })).toThrow(/"organization.allowRuntimeEdit" deve ser true ou false/)
  })

  it('mergeAppConfig mescla organization ou desliga com false/null', () => {
    const file = { organization: { name: 'Empresa A', primaryColor: '#123456' } }
    const app = { organization: { primaryColor: '#654321' } }
    expect(mergeAppConfig(app, file).organization).toEqual({
      name: 'Empresa A',
      primaryColor: '#654321',
    })
    expect(mergeAppConfig({ organization: false }, file).organization).toBe(false)
    expect(mergeAppConfig({ organization: null }, file).organization).toBeNull()
  })

  it('sobrescreve organization.name e organization.primaryColor por variável de ambiente', () => {
    const file = { organization: { name: 'Base', primaryColor: '#111111' } }
    const { config, sources } = applyEnvOverrides(file, {
      VITE_APPSHELL_ORGANIZATION_NAME: 'Empresa Env',
      VITE_APPSHELL_ORGANIZATION_PRIMARY_COLOR: '#222222',
    })
    expect(config.organization.name).toBe('Empresa Env')
    expect(config.organization.primaryColor).toBe('#222222')
    expect(sources['organization.name']).toBe('VITE_APPSHELL_ORGANIZATION_NAME')
  })
})

describe('validateAppConfig — analytics CMP & Consent Mode', () => {
  it('aceita cmp "internal", "cookiebot", "custom", "none" e consentMode "basic" ou "advanced"', () => {
    const config = {
      analytics: {
        id: 'G-ABC123',
        cmp: 'cookiebot',
        cookiebotId: 'cbid-12345',
        consentMode: 'advanced',
      },
    }
    expect(validateAppConfig(config)).toBe(config)
  })

  it('recusa cmp ou consentMode inválidos', () => {
    expect(() =>
      validateAppConfig({
        analytics: {
          id: 'G-ABC123',
          cmp: 'invalido',
        },
      }),
    ).toThrow(/analytics.cmp não reconhece "invalido"/)

    expect(() =>
      validateAppConfig({
        analytics: {
          id: 'G-ABC123',
          consentMode: 'invalido',
        },
      }),
    ).toThrow(/analytics.consentMode não reconhece "invalido"/)
  })

  it('sobrescreve analytics.cmp e consentMode por variável de ambiente', () => {
    const file = { analytics: { id: 'G-ABC123', cmp: 'internal', consentMode: 'basic' } }
    const { config, sources } = applyEnvOverrides(file, {
      VITE_APPSHELL_ANALYTICS_CMP: 'cookiebot',
      VITE_APPSHELL_ANALYTICS_CONSENT_MODE: 'advanced',
    })
    expect(config.analytics.cmp).toBe('cookiebot')
    expect(config.analytics.consentMode).toBe('advanced')
    expect(sources['analytics.cmp']).toBe('VITE_APPSHELL_ANALYTICS_CMP')
    expect(sources['analytics.consentMode']).toBe('VITE_APPSHELL_ANALYTICS_CONSENT_MODE')
  })
})

describe('validateAppConfig — socialAuth', () => {
  it('aceita socialAuth válido e deduz provedores ativos pelos clientIds', () => {
    expect(validateSocialAuth(undefined)).toEqual({
      enabled: true,
      googleClientId: '',
      microsoftClientId: '',
      microsoftTenantId: 'common',
      googleScopes: '',
      microsoftScopes: '',
      requestDriveScope: false,
      providers: 'all',
    })
    expect(validateSocialAuth({ googleClientId: 'g-123.apps.googleusercontent.com' }).providers).toBe('google')
    expect(validateSocialAuth({ microsoftClientId: 'ms-456' }).providers).toBe('microsoft')
    expect(validateSocialAuth({ googleClientId: 'g-1', microsoftClientId: 'ms-2' }).providers).toBe('all')
    expect(validateSocialAuth(false).providers).toBe('none')
    expect(() =>
      validateAppConfig({
        socialAuth: {
          enabled: true,
          googleClientId: 'g-1',
          microsoftClientId: 'ms-2',
          microsoftTenantId: 'consumers',
        },
      }),
    ).not.toThrow()
  })

  it('recusa chave desconhecida ou tipo inválido em socialAuth', () => {
    expect(() => validateAppConfig({ socialAuth: 'sim' })).toThrow(/"socialAuth" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ socialAuth: { clientSecret: 'x' } })).toThrow(/parece um segredo/)
    expect(() => validateAppConfig({ socialAuth: { invalidKey: 'x' } })).toThrow(/socialAuth: "invalidKey"/)
    expect(() => validateAppConfig({ socialAuth: { googleClientId: 123 } })).toThrow(
      /"socialAuth\.googleClientId" deve ser texto/,
    )
    expect(() => validateAppConfig({ socialAuth: { requestDriveScope: 'nao' } })).toThrow(
      /"socialAuth\.requestDriveScope" deve ser true ou false/,
    )
  })

  it('mergeAppConfig mescla socialAuth e permite desligar com false/null', () => {
    const file = { socialAuth: { googleClientId: 'g-file', microsoftTenantId: 'common' } }
    expect(mergeAppConfig({ socialAuth: { microsoftClientId: 'ms-app' } }, file).socialAuth).toEqual({
      googleClientId: 'g-file',
      microsoftTenantId: 'common',
      microsoftClientId: 'ms-app',
    })
    expect(mergeAppConfig({ socialAuth: false }, file).socialAuth).toBe(false)
    expect(mergeAppConfig({ socialAuth: null }, file).socialAuth).toBeNull()
  })

  it('sobrescreve client IDs por VITE_APPSHELL_SOCIAL_AUTH_* e VITE_GOOGLE_CLIENT_ID/VITE_MICROSOFT_CLIENT_ID', () => {
    const { config, sources } = applyEnvOverrides({}, {
      VITE_APPSHELL_SOCIAL_AUTH_GOOGLE_CLIENT_ID: 'g-appshell-env',
      VITE_MICROSOFT_CLIENT_ID: 'ms-short-env',
      VITE_APPSHELL_SOCIAL_AUTH_MICROSOFT_TENANT_ID: 'organizations',
    })
    expect(config.socialAuth).toEqual({
      googleClientId: 'g-appshell-env',
      microsoftClientId: 'ms-short-env',
      microsoftTenantId: 'organizations',
    })
    expect(sources['socialAuth.googleClientId']).toBe('VITE_APPSHELL_SOCIAL_AUTH_GOOGLE_CLIENT_ID')
    expect(sources['socialAuth.microsoftClientId']).toBe('VITE_MICROSOFT_CLIENT_ID')
    expect(sources['socialAuth.microsoftTenantId']).toBe('VITE_APPSHELL_SOCIAL_AUTH_MICROSOFT_TENANT_ID')
  })
})

describe('validateAppConfig — wakeLock', () => {
  it('aceita wakeLock ativo por padrão, boolean ou objeto parcial', () => {
    expect(validateWakeLock(undefined)).toEqual({ enabled: true, defaultActive: true })
    expect(validateWakeLock(true)).toEqual({ enabled: true, defaultActive: true })
    expect(validateWakeLock(false)).toEqual({ enabled: false, defaultActive: false })
    expect(validateWakeLock({ defaultActive: false })).toEqual({ enabled: true, defaultActive: false })
    expect(validateWakeLock({ enabled: false, defaultActive: true })).toEqual({ enabled: false, defaultActive: false })
    expect(() => validateAppConfig({ wakeLock: { enabled: true, defaultActive: true } })).not.toThrow()
  })

  it('recusa chave desconhecida ou tipo inválido em wakeLock', () => {
    expect(() => validateAppConfig({ wakeLock: 'sim' })).toThrow(/"wakeLock" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ wakeLock: { extra: true } })).toThrow(/wakeLock: "extra"/)
    expect(() => validateAppConfig({ wakeLock: { enabled: 'sim' } })).toThrow(/"wakeLock\.enabled" deve ser true ou false/)
    expect(() => validateAppConfig({ wakeLock: { defaultActive: 1 } })).toThrow(
      /"wakeLock\.defaultActive" deve ser true ou false/,
    )
  })

  it('mergeAppConfig mescla wakeLock e permite desligar com false/null', () => {
    const file = { wakeLock: { enabled: true, defaultActive: true } }
    expect(mergeAppConfig({ wakeLock: { defaultActive: false } }, file).wakeLock).toEqual({
      enabled: true,
      defaultActive: false,
    })
    expect(mergeAppConfig({ wakeLock: false }, file).wakeLock).toBe(false)
    expect(mergeAppConfig({ wakeLock: null }, file).wakeLock).toBeNull()
  })
})

describe('validateAppConfig — webrtc (opt-in)', () => {
  it('desabilita WebRTC por padrão quando omitido, false ou null', () => {
    expect(validateAppConfig({}).webrtc).toBeUndefined()
    expect(() => validateAppConfig({ webrtc: false })).not.toThrow()
    expect(() => validateAppConfig({ webrtc: null })).not.toThrow()
  })

  it('valida tipos e recusa chaves desconhecidas em webrtc', () => {
    expect(() => validateAppConfig({ webrtc: true })).not.toThrow()
    expect(() => validateAppConfig({ webrtc: { enabled: true, signalingUrl: 'wss://sig.test/ws' } })).not.toThrow()
    expect(() => validateAppConfig({ webrtc: 'sim' })).toThrow(/"webrtc" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ webrtc: { unknownOpt: 1 } })).toThrow(/webrtc: "unknownOpt"/)
    expect(() => validateAppConfig({ webrtc: { signalingUrl: 'http://invalid' } })).toThrow(
      /"webrtc\.signalingUrl" deve começar com ws:\/\/, wss:\/\/ ou \//,
    )
    expect(() => validateAppConfig({ webrtc: { features: { badFlag: true } } })).toThrow(
      /webrtc\.features: "badFlag"/,
    )
  })

  it('mergeAppConfig mescla webrtc somente quando presente e permite desligar', () => {
    expect(mergeAppConfig({ title: 'X' }, { title: 'Y' }).webrtc).toBeUndefined()
    const file = {
      webrtc: {
        enabled: true,
        signalingUrl: 'wss://a.test/ws',
        features: { audio: true, video: true },
      },
    }
    expect(mergeAppConfig({ webrtc: { features: { video: false } } }, file).webrtc).toEqual({
      enabled: true,
      signalingUrl: 'wss://a.test/ws',
      features: { audio: true, video: false },
    })
    expect(mergeAppConfig({ webrtc: false }, file).webrtc).toBe(false)
    expect(mergeAppConfig({ webrtc: null }, file).webrtc).toBeNull()
  })

  it('sobrescreve webrtc.signalingUrl via VITE_APPSHELL_WEBRTC_SIGNALING_URL', () => {
    const { config, sources } = applyEnvOverrides(
      { webrtc: { enabled: true, signalingUrl: '' } },
      { VITE_APPSHELL_WEBRTC_SIGNALING_URL: 'wss://env.sig.test/ws' },
    )
    expect(config.webrtc.signalingUrl).toBe('wss://env.sig.test/ws')
    expect(sources['webrtc.signalingUrl']).toBe('VITE_APPSHELL_WEBRTC_SIGNALING_URL')
  })
})

describe('validateAppConfig — invites (opt-in)', () => {
  it('aceita invites desabilitado ou habilitado com finalidades e papéis válidos', () => {
    expect(() => validateAppConfig({ invites: false })).not.toThrow()
    expect(() =>
      validateAppConfig({
        backends: { api: { url: 'https://api.test' } },
        invites: {
          enabled: true,
          backend: 'api',
          basePath: '/api/invites',
          routePrefix: 'convite',
          defaultTtlHours: 48,
          allowMultiUseLinks: true,
          channels: ['copy', 'whatsapp', 'qr'],
          strictEmailMatch: 'warn',
          purposes: {
            'workspace-member': {
              label: 'Membro',
              roles: [{ value: 'viewer' }, { value: 'editor' }],
              defaultRole: 'editor',
            },
          },
        },
      }),
    ).not.toThrow()
  })

  it('recusa opções inválidas ou backend inexistente em invites', () => {
    expect(() => validateAppConfig({ invites: 'sim' })).toThrow(/"invites" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ invites: { unknownOpt: 1 } })).toThrow(/invites: "unknownOpt"/)
    expect(() => validateAppConfig({ invites: { basePath: 'invites' } })).toThrow(/deve começar com \//)
    expect(() => validateAppConfig({ invites: { channels: ['fax'] } })).toThrow(/não reconhece "fax"/)
    expect(() =>
      validateAppConfig({ backends: {}, invites: { enabled: true, backend: 'missing' } }),
    ).toThrow(/não está em "backends"/)
  })

  it('mergeAppConfig mescla invites.purposes e permite desligar com false/null', () => {
    const file = {
      invites: {
        enabled: true,
        defaultTtlHours: 72,
        purposes: { a: { label: 'A' } },
      },
    }
    expect(
      mergeAppConfig({ invites: { purposes: { b: { label: 'B' } } } }, file).invites,
    ).toEqual({
      enabled: true,
      defaultTtlHours: 72,
      purposes: { a: { label: 'A' }, b: { label: 'B' } },
    })
    expect(mergeAppConfig({ invites: false }, file).invites).toBe(false)
    expect(mergeAppConfig({ invites: null }, file).invites).toBeNull()
  })

  it('sobrescreve invites.basePath via VITE_APPSHELL_INVITES_BASE_PATH', () => {
    const { config, sources } = applyEnvOverrides(
      { invites: { enabled: true, basePath: '/invites' } },
      { VITE_APPSHELL_INVITES_BASE_PATH: '/v2/invites' },
    )
    expect(config.invites.basePath).toBe('/v2/invites')
    expect(sources['invites.basePath']).toBe('VITE_APPSHELL_INVITES_BASE_PATH')
  })
})

describe('installPrompt (opt-out)', () => {
  it('vem habilitado por padrão e aceita opt-out via false, null ou { enabled: false }', () => {
    expect(validateInstallPrompt(undefined)).toEqual({
      enabled: true,
      iosHint: true,
      dismissDays: 14,
      showInDrawer: true,
    })
    expect(validateInstallPrompt(false)).toEqual({
      enabled: false,
      iosHint: false,
      dismissDays: 14,
      showInDrawer: false,
    })
    expect(validateInstallPrompt({ enabled: false })).toEqual({
      enabled: false,
      iosHint: false,
      dismissDays: 14,
      showInDrawer: false,
    })
  })

  it('valida opções no appshell.config.js e preserva opt-out no mergeAppConfig', () => {
    expect(() => validateAppConfig({ installPrompt: false })).not.toThrow()
    expect(() => validateAppConfig({ installPrompt: { enabled: true, dismissDays: 30, iosHint: false } })).not.toThrow()
    expect(() => validateAppConfig({ installPrompt: 'sim' })).toThrow(/"installPrompt" deve ser um objeto ou boolean/)
    expect(() => validateAppConfig({ installPrompt: { extra: 1 } })).toThrow(/installPrompt: "extra"/)
    expect(() => validateAppConfig({ installPrompt: { dismissDays: -1 } })).toThrow(/installPrompt\.dismissDays/)

    expect(mergeAppConfig({}, { installPrompt: false }).installPrompt).toBe(false)
    expect(mergeAppConfig({ installPrompt: false }, { installPrompt: true }).installPrompt).toBe(false)
    expect(mergeAppConfig({ installPrompt: { enabled: false } }, { installPrompt: { dismissDays: 5 } }).installPrompt).toEqual({
      dismissDays: 5,
      enabled: false,
    })
  })
})


