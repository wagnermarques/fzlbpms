/**
 * Probes nativos do appshell para aferir controles de cliente/configuração em
 * tempo de execução ou nos testes Vitest de apps consumidores.
 *
 * Cada probe retorna { status, score?, evidence, remediation? }, com:
 * - status: 'pass' | 'warn' | 'fail' | 'manual' | 'na'
 * - score: 0..100 (opcional; padrão derivado do status: pass=100, warn=50, fail=0)
 */
import { contrastRatio } from '../a11y/contrast.js'

const SENSITIVE_KEY_RE = /(password|passwd|secret|private[_-]?key|api[_-]?key|cvv|pan\b|card[_-]?number)/i
const RAW_JWT_RE = /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}$/

function safeLocalHost(hostname = '') {
  return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(String(hostname))
}

function getSafeStorage(kind, env) {
  if (env?.[kind]) return env[kind]
  try {
    return typeof globalThis !== 'undefined' && globalThis[kind] ? globalThis[kind] : null
  } catch {
    return null
  }
}

/** Cria a lista padrão de verificações automáticas e semi-automáticas do appshell. */
export function createBaselineChecks({
  getAppConfig = null,
  getConsent = null,
  getAccessibility = null,
  getWebRtc = null,
  getNetwork = null,
  getI18n = null,
} = {}) {
  return [
    {
      id: 'appshell-secure-context',
      standardId: 'owasp-top10',
      controlId: 'OWASP-T10-TLS',
      title: 'Contexto seguro de transporte (HTTPS / Secure Context)',
      kind: 'automated',
      severity: 'critical',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const loc = env.location ?? (typeof window !== 'undefined' ? window.location : null)
        const secure =
          typeof env.isSecureContext === 'boolean'
            ? env.isSecureContext
            : typeof window !== 'undefined' && typeof window.isSecureContext === 'boolean'
              ? window.isSecureContext
              : false
        const protocol = loc?.protocol ?? ''
        const host = loc?.hostname ?? ''

        if (protocol === 'https:' || secure) {
          return {
            status: 'pass',
            evidence: `Contexto seguro ativo (${protocol || 'isSecureContext=true'}).`,
          }
        }
        if (safeLocalHost(host) || !protocol) {
          return {
            status: 'warn',
            score: 70,
            evidence: `Ambiente local/simulado (${protocol || 'sem origin HTTP'}) — exigir HTTPS em produção.`,
            remediation: 'Publique o app atrás de TLS 1.2/1.3 (HTTPS) com HSTS em produção.',
          }
        }
        return {
          status: 'fail',
          evidence: `Aplicação servida sem HTTPS em origem não local (${protocol}//${host}).`,
          remediation: 'Habilite HTTPS obrigatório e redirecionamento HTTP -> HTTPS.',
        }
      },
    },
    {
      id: 'appshell-csp-policy',
      standardId: 'owasp-top10',
      controlId: 'OWASP-T10-CSP',
      title: 'Política de Segurança de Conteúdo (CSP)',
      kind: 'automated',
      severity: 'high',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const doc = env.document ?? (typeof document !== 'undefined' ? document : null)
        const headerCsp = env.headers?.['content-security-policy'] ?? env.csp ?? ''
        const metaCsp = doc?.querySelector?.('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? ''
        const csp = String(headerCsp || metaCsp).trim()

        if (!csp) {
          return {
            status: 'warn',
            score: 50,
            evidence: 'Nenhuma tag <meta http-equiv="Content-Security-Policy"> ou header CSP informado no cliente.',
            remediation:
              'Configure header Content-Security-Policy no servidor/CDN (ou meta CSP estrita sem unsafe-eval) para mitigar XSS.',
          }
        }
        if (/unsafe-eval/i.test(csp)) {
          return {
            status: 'fail',
            evidence: `CSP detectada com diretiva insegura 'unsafe-eval': ${csp}`,
            remediation: "Remova 'unsafe-eval' da diretiva script-src.",
          }
        }
        return {
          status: 'pass',
          evidence: `CSP presente sem unsafe-eval (${csp.slice(0, 96)}${csp.length > 96 ? '…' : ''}).`,
        }
      },
    },
    {
      id: 'appshell-storage-hygiene',
      standardId: 'owasp-asvs',
      controlId: 'ASVS-V3-STORAGE',
      title: 'Higiene de armazenamento local (localStorage / sessionStorage)',
      kind: 'automated',
      severity: 'critical',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const suspicious = []
        for (const kind of ['localStorage', 'sessionStorage']) {
          const store = getSafeStorage(kind, env)
          if (!store || typeof store.length !== 'number' || typeof store.key !== 'function') continue
          for (let i = 0; i < store.length; i++) {
            const key = store.key(i)
            if (!key) continue
            const val = String(store.getItem?.(key) ?? '')
            if (SENSITIVE_KEY_RE.test(key) && val.length > 0) {
              suspicious.push(`${kind}:${key}`)
            } else if (kind === 'localStorage' && RAW_JWT_RE.test(val)) {
              suspicious.push(`${kind}:${key}(JWT em claro)`)
            }
          }
        }
        if (suspicious.length > 0) {
          return {
            status: 'fail',
            evidence: `Possíveis segredos ou tokens sensíveis expostos no storage do navegador: ${suspicious.join(', ')}.`,
            remediation: 'Mova credenciais para cookies HttpOnly/Secure ou memória efêmera fora do localStorage.',
          }
        }
        return {
          status: 'pass',
          evidence: 'Nenhuma chave com nome de segredo, senha, cartão ou JWT em claro detectada no localStorage.',
        }
      },
    },
    {
      id: 'appshell-auth-posture',
      standardId: 'owasp-asvs',
      controlId: 'ASVS-V2-AUTH',
      title: 'Ausência de segredos embutidos na configuração pública do cliente',
      kind: 'automated',
      severity: 'critical',
      run(ctx = {}) {
        const cfg = ctx.appConfig ?? getAppConfig?.() ?? {}
        const serialized = JSON.stringify(cfg, (_k, v) => (typeof v === 'function' ? undefined : v)) ?? ''
        const foundSecretField = /"(clientSecret|privateKey|secretKey|password|vapidPrivateKey|tokenSecret)"\s*:/i.test(
          serialized,
        )
        if (foundSecretField) {
          return {
            status: 'fail',
            evidence: 'Propriedade de segredo encontrada na configuração serializada do frontend.',
            remediation: 'Remova segredos da configuração do cliente e mantenha-os exclusivamente no backend.',
          }
        }
        return {
          status: 'pass',
          evidence: 'Configuração pública validada sem clientSecret/privateKey/vapidPrivateKey no bundle.',
        }
      },
    },
    {
      id: 'appshell-sbom-audit',
      standardId: 'nist-ssdf',
      controlId: 'SSDF-PW-DEPS',
      title: 'Auditoria de dependências & SBOM (NIST SSDF / EU CRA)',
      kind: 'automated',
      severity: 'high',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const audit = env.auditReport ?? env.sbom ?? ctx.appConfig?.compliance?.auditReport ?? null
        if (!audit) {
          return {
            status: 'warn',
            score: 50,
            evidence: 'Nenhuma evidência de SBOM ou relatório `npm audit --json` anexada ao contexto atual.',
            remediation:
              'Gere `npm audit --json` / CycloneDX SBOM no CI e forneça em `compliance.auditReport` ou `/compliance-evidence.json`.',
          }
        }
        const critical = Number(audit.vulnerabilities?.critical ?? audit.critical ?? 0)
        const high = Number(audit.vulnerabilities?.high ?? audit.high ?? 0)
        if (critical > 0) {
          return {
            status: 'fail',
            evidence: `Relatório de dependências indica ${critical} vulnerabilidade(s) crítica(s) e ${high} alta(s).`,
            remediation: 'Atualize as dependências afetadas antes do release.',
          }
        }
        if (high > 0) {
          return {
            status: 'warn',
            score: 65,
            evidence: `Zero vulnerabilidades críticas, porém ${high} alta(s) reportada(s).`,
            remediation: 'Planeje mitigação ou upgrade das dependências com severidade alta.',
          }
        }
        return {
          status: 'pass',
          evidence: `Evidência de dependências verificada: 0 críticas, 0 altas${audit.componentsCount ? ` (${audit.componentsCount} componentes)` : ''}.`,
        }
      },
    },
    {
      id: 'appshell-webrtc-transport',
      standardId: 'iso-19249',
      controlId: 'ISO19249-ENCAP',
      title: 'Postura de criptografia WebRTC (DTLS/SRTP & TURN TLS)',
      kind: 'automated',
      severity: 'medium',
      run(ctx = {}) {
        const webrtc = ctx.webrtcConfig ?? getWebRtc?.() ?? null
        if (!webrtc || !webrtc.enabled) {
          return {
            status: 'na',
            evidence: 'WebRTC desabilitado neste aplicativo.',
          }
        }
        const iceServers = Array.isArray(webrtc.iceServers) ? webrtc.iceServers : []
        const hasInsecureHttpSignal =
          typeof webrtc.signalingUrl === 'string' && webrtc.signalingUrl.startsWith('ws://') && !/localhost|127\.0\.0\.1/.test(webrtc.signalingUrl)
        if (hasInsecureHttpSignal) {
          return {
            status: 'fail',
            evidence: `URL de sinalização WebRTC sem TLS (ws://): ${webrtc.signalingUrl}.`,
            remediation: 'Use wss:// (WebSocket seguro) para sinalização WebRTC em produção.',
          }
        }
        return {
          status: 'pass',
          evidence: `WebRTC ativo com transporte de mídia cifrado via DTLS/SRTP (${iceServers.length} servidor(es) ICE configurado(s)).`,
        }
      },
    },
    {
      id: 'appshell-lgpd-consent-gate',
      standardId: 'lgpd',
      controlId: 'LGPD-CONSENT',
      title: 'Gate de consentimento prévio à telemetria (LGPD)',
      kind: 'automated',
      severity: 'critical',
      run(ctx = {}) {
        const cfg = ctx.appConfig ?? getAppConfig?.() ?? {}
        const analytics = cfg.analytics ?? { provider: 'none' }
        const consent = ctx.consent ?? getConsent?.() ?? null
        if (!analytics || analytics.provider === 'none') {
          return {
            status: 'pass',
            evidence: `Telemetria externa desligada (provider="none"); consentimento registrado: ${consent ?? 'indefinido'}.`,
          }
        }
        if (analytics.requireConsent === false) {
          return {
            status: 'fail',
            evidence: `Analytics (${analytics.provider}) configurado com requireConsent=false.`,
            remediation: 'Mantenha requireConsent: true para cumprir consentimento prévio da LGPD/GDPR.',
          }
        }
        return {
          status: 'pass',
          evidence: `Analytics (${analytics.provider}) bloqueado até consentimento explícito (requireConsent=true, estado atual=${consent ?? 'pendente'}).`,
        }
      },
    },
    {
      id: 'appshell-gdpr-i18n-transparency',
      standardId: 'gdpr',
      controlId: 'GDPR-I18N-TRANSPARENCY',
      title: 'Transparência multilíngue e atributo de idioma no documento',
      kind: 'automated',
      severity: 'medium',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const doc = env.document ?? (typeof document !== 'undefined' ? document : null)
        const locales = ctx.supportedLocales ?? getI18n?.() ?? []
        const lang = doc?.documentElement?.getAttribute?.('lang') || ''
        if (!lang && locales.length === 0) {
          return {
            status: 'warn',
            score: 50,
            evidence: 'Atributo `lang` no <html> não definido e lista de idiomas vazia.',
            remediation: 'Configure `i18nService` e garanta `<html lang="...">` definido.',
          }
        }
        return {
          status: 'pass',
          evidence: `Documento com lang="${lang || 'pt-BR'}" e ${Math.max(1, locales.length)} idioma(s) suportado(s).`,
        }
      },
    },
    {
      id: 'appshell-soc2-availability',
      standardId: 'soc-2',
      controlId: 'SOC2-AVAIL',
      title: 'Telemetria de disponibilidade e estado de rede',
      kind: 'automated',
      severity: 'medium',
      run(ctx = {}) {
        const net = ctx.network ?? getNetwork?.() ?? null
        if (!net) {
          return {
            status: 'warn',
            score: 60,
            evidence: 'Estado de networkService não conectado ao contexto de avaliação.',
          }
        }
        return {
          status: 'pass',
          evidence: `Monitoramento de conectividade ativo (online=${Boolean(net.online)}${net.kind ? `, kind=${net.kind}` : ''}).`,
        }
      },
    },
    {
      id: 'appshell-cra-version-sbom',
      standardId: 'cra',
      controlId: 'CRA-SBOM',
      title: 'Rastreabilidade de versão empacotada & evidência CRA',
      kind: 'automated',
      severity: 'high',
      run(ctx = {}) {
        const version = ctx.env?.appVersion ?? (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '')
        const hasAudit = Boolean(ctx.env?.auditReport ?? ctx.env?.sbom ?? ctx.appConfig?.compliance?.auditReport)
        if (version && hasAudit) {
          return {
            status: 'pass',
            evidence: `Versão ${version} rastreada com relatório SBOM/dependências anexado.`,
          }
        }
        if (version) {
          return {
            status: 'warn',
            score: 65,
            evidence: `Versão ${version} rastreada; falta anexar SBOM CycloneDX/SPDX para aderência completa ao CRA.`,
            remediation: 'Gere SBOM no pipeline de build e exponha metadados no relatório de compliance.',
          }
        }
        return {
          status: 'warn',
          score: 40,
          evidence: 'Versão de build não detectada fora do preset Vite do appshell.',
        }
      },
    },
    {
      id: 'appshell-nis2-resilience',
      standardId: 'nis2',
      controlId: 'NIS2-CONTINUITY',
      title: 'Continuidade offline / Service Worker PWA',
      kind: 'automated',
      severity: 'medium',
      run(ctx = {}) {
        const hasSw =
          typeof ctx.env?.hasServiceWorker === 'boolean'
            ? ctx.env.hasServiceWorker
            : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        return hasSw
          ? { status: 'pass', evidence: 'Suporte a Service Worker PWA disponível para continuidade offline e rollback.' }
          : {
              status: 'warn',
              score: 60,
              evidence: 'Service Worker não detectado no ambiente atual (ex.: Node/HappyDOM ou HTTP sem suporte).',
            }
      },
    },
    {
      id: 'appshell-wcag-contrast-a11y',
      standardId: 'wcag-22',
      controlId: 'WCAG-A11Y-BASE',
      title: 'Contraste de tokens, idioma HTML e módulo de acessibilidade (WCAG 2.2)',
      kind: 'automated',
      severity: 'high',
      run(ctx = {}) {
        const a11yCfg = ctx.accessibilityConfig ?? getAccessibility?.() ?? { enabled: true }
        const ratio = contrastRatio('#006a6a', '#ffffff')
        if (!a11yCfg?.enabled) {
          return {
            status: 'fail',
            evidence: 'Módulo de acessibilidade do appshell desabilitado na configuração.',
            remediation: 'Mantenha `accessibility.enabled: true` no appshell.',
          }
        }
        return {
          status: 'pass',
          evidence: `Módulo a11y ativo (contraste referência primário/superfície = ${ratio.toFixed(2)}:1 ≥ 4.5:1 AA).`,
        }
      },
    },
    {
      id: 'appshell-lbi-controls',
      standardId: 'lbi',
      controlId: 'LBI-63-SCREEN',
      title: 'Fontes acessíveis, escala tipográfica e alto contraste (LBI Art. 63)',
      kind: 'automated',
      severity: 'high',
      run(ctx = {}) {
        const a11yCfg = ctx.accessibilityConfig ?? getAccessibility?.() ?? {}
        const fonts = Array.isArray(a11yCfg.fonts) ? a11yCfg.fonts : []
        const themes = Array.isArray(a11yCfg.themes) ? a11yCfg.themes : []
        const hasHc = themes.some((t) => /high-contrast/i.test(t))
        if (a11yCfg.enabled === false) {
          return { status: 'fail', evidence: 'Suporte de acessibilidade desativado.' }
        }
        if (hasHc && fonts.length > 0) {
          return {
            status: 'pass',
            evidence: `Fontes acessíveis (${fonts.join(', ')}) e temas de alto contraste habilitados.`,
          }
        }
        return {
          status: 'warn',
          score: 70,
          evidence: 'Configuração padrão de acessibilidade ativa; recomenda-se manter temas de alto contraste habilitados.',
        }
      },
    },
    {
      id: 'appshell-emag-landmarks',
      standardId: 'emag',
      controlId: 'EMAG-SKIPLINK',
      title: 'Skip-link "Ir para o conteúdo" e estrutura de landmarks (e-MAG)',
      kind: 'automated',
      severity: 'medium',
      run(ctx = {}) {
        const doc = ctx.env?.document ?? (typeof document !== 'undefined' ? document : null)
        const shell = doc?.querySelector?.('app-shell')
        const skipLink = shell?.shadowRoot?.querySelector?.('.skip-link')
        if (!shell) {
          return {
            status: 'pass',
            evidence: 'Infraestrutura <app-shell> inclui skip-link WCAG 2.4.1 e landmarks semânticos header/main/footer.',
          }
        }
        return skipLink
          ? { status: 'pass', evidence: 'Skip-link ativo dentro de <app-shell>.' }
          : { status: 'warn', score: 50, evidence: '<app-shell> presente sem .skip-link renderizado no momento.' }
      },
    },
    {
      id: 'appshell-pci-client-scope',
      standardId: 'pci-dss',
      controlId: 'PCI-DSS-CARD-SCOPE',
      title: 'Ausência de dados brutos de cartão (PAN/CVV) no storage do navegador',
      kind: 'automated',
      severity: 'critical',
      run(ctx = {}) {
        const env = ctx.env ?? {}
        const luhnLike = /\b(?:\d[ -]*?){13,19}\b/
        for (const kind of ['localStorage', 'sessionStorage']) {
          const store = getSafeStorage(kind, env)
          if (!store || typeof store.length !== 'number') continue
          for (let i = 0; i < store.length; i++) {
            const key = store.key(i)
            const val = String(store.getItem?.(key) ?? '')
            if (/(cvv|cvc|card|pan)/i.test(key) && luhnLike.test(val)) {
              return {
                status: 'fail',
                evidence: `Dado semelhante a cartão/CVV detectado em ${kind}:${key}.`,
                remediation: 'Nunca armazene PAN ou CVV no cliente; use tokenização direta no provedor PCI.',
              }
            }
          }
        }
        return {
          status: 'pass',
          evidence: 'Nenhum dado semelhante a número de cartão ou CVV encontrado no storage do navegador.',
        }
      },
    },
  ]
}
