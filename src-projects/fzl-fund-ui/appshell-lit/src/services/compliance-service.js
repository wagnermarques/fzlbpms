/**
 * Serviço headless de Conformidade Normativa & Segurança (complianceService).
 *
 * Permite que o appshell e aplicativos consumidores:
 * - declarem o perfil regulatório aplicável (ou lista explícita de normas);
 * - registrem verificações automáticas (checks) e atestações organizacionais;
 * - executem auditorias locais/CI obtendo pontuação (%) geral, por pilar e por norma;
 * - exportem relatórios estruturados em JSON ou Markdown.
 */
import {
  COMPLIANCE_PILLARS,
  COMPLIANCE_STANDARDS,
  resolveApplicableStandards,
} from '../compliance/standards.js'
import { createBaselineChecks } from '../compliance/baseline-probes.js'

const STATUS_SCORE = {
  pass: 100,
  warn: 50,
  fail: 0,
}

function normalizeCheckResult(check, raw) {
  const res = raw && typeof raw === 'object' ? raw : { status: 'fail', evidence: 'Check retornou resultado inválido.' }
  const status = ['pass', 'warn', 'fail', 'manual', 'na'].includes(res.status) ? res.status : 'warn'
  const numericScore =
    typeof res.score === 'number' && Number.isFinite(res.score)
      ? Math.max(0, Math.min(100, res.score))
      : STATUS_SCORE[status] ?? null

  return {
    id: check.id,
    standardId: check.standardId,
    controlId: check.controlId ?? '',
    title: check.title,
    kind: check.kind ?? 'automated',
    severity: check.severity ?? 'medium',
    source: check.source ?? 'appshell',
    status,
    score: status === 'manual' || status === 'na' ? null : numericScore,
    evidence: res.evidence ?? '',
    remediation: res.remediation ?? '',
  }
}

function avgScore(items) {
  const scored = items.filter((item) => typeof item.score === 'number')
  if (scored.length === 0) return null
  const sum = scored.reduce((acc, item) => acc + item.score, 0)
  return Math.round(sum / scored.length)
}

function countStatuses(items) {
  const counts = { total: items.length, pass: 0, warn: 0, fail: 0, manual: 0, na: 0 }
  for (const item of items) {
    counts[item.status] = (counts[item.status] ?? 0) + 1
  }
  return counts
}

export function createComplianceService({ baselineProvider = createBaselineChecks } = {}) {
  let config = {
    enabled: false,
    profile: 'general',
    applicableStandards: null,
    checks: [],
    attestations: {},
    showInDrawer: true,
    routePrefix: 'conformidade',
  }
  let configured = false
  let defaultProviders = {}
  const runtimeChecks = new Map()
  const runtimeAttestations = new Map()
  const listeners = new Set()
  const reportListeners = new Set()
  let lastReport = null

  function emitReport(report) {
    for (const fn of [...reportListeners]) {
      try {
        fn(report)
      } catch {
        // Isola erro de listener
      }
    }
    for (const fn of [...listeners]) {
      try {
        fn(report)
      } catch {
        // Isola erro de listener
      }
    }
  }

  function buildAttestationChecks() {
    const out = []
    for (const std of COMPLIANCE_STANDARDS) {
      for (const ctrl of std.controls ?? []) {
        if (ctrl.kind !== 'attestation') continue
        const key = ctrl.id
        const declared = runtimeAttestations.get(key) ?? config.attestations?.[key] ?? null
        out.push({
          id: `attest-${key}`,
          standardId: std.id,
          controlId: ctrl.id,
          title: ctrl.title,
          kind: 'attestation',
          severity: ctrl.severity ?? 'medium',
          source: declared ? 'attestation' : 'catalog',
          async run() {
            if (!declared) {
              return {
                status: 'manual',
                evidence: `${ctrl.description} Nenhuma atestação declarada para "${key}".`,
                remediation: `Registre evidência em compliance.attestations['${key}'] ou via backend auditado.`,
              }
            }
            return {
              status: declared.status ?? 'pass',
              score: declared.score,
              evidence: [
                declared.note || ctrl.description,
                declared.owner ? `Responsável: ${declared.owner}` : '',
                declared.updatedAt ? `Data: ${declared.updatedAt}` : '',
              ]
                .filter(Boolean)
                .join(' · '),
              remediation: declared.remediation ?? '',
            }
          },
        })
      }
    }
    return out
  }

  return {
    use(nextConfig, options = {}) {
      runtimeChecks.clear()
      runtimeAttestations.clear()
      if (options?.providers) {
        defaultProviders = { ...options.providers }
      }
      if (!nextConfig || nextConfig === false || nextConfig.enabled === false) {
        configured = false
        config = {
          enabled: false,
          profile: 'general',
          applicableStandards: null,
          checks: [],
          attestations: {},
          showInDrawer: true,
          routePrefix: 'conformidade',
        }
        lastReport = null
        return
      }
      configured = true
      config = {
        enabled: true,
        profile: nextConfig.profile ?? 'general',
        applicableStandards: nextConfig.applicableStandards ?? null,
        checks: Array.isArray(nextConfig.checks) ? nextConfig.checks : [],
        attestations: nextConfig.attestations ?? {},
        showInDrawer: nextConfig.showInDrawer !== false,
        routePrefix: nextConfig.routePrefix || 'conformidade',
        auditReport: nextConfig.auditReport ?? null,
      }
      for (const check of config.checks) {
        if (check?.id && typeof check.run === 'function') {
          runtimeChecks.set(check.id, { ...check, source: check.source || 'app' })
        }
      }
      for (const [k, v] of Object.entries(config.attestations)) {
        runtimeAttestations.set(k, v)
      }
    },

    isConfigured() {
      return configured && config.enabled
    },

    getConfig() {
      return {
        ...config,
        applicableStandards: resolveApplicableStandards(config),
      }
    },

    getEffectiveStandards({ profile, applicableStandards } = {}) {
      return resolveApplicableStandards({
        profile: profile ?? config.profile,
        applicableStandards: applicableStandards ?? config.applicableStandards,
      })
    },

    registerCheck(check) {
      if (!check || typeof check !== 'object' || !check.id || typeof check.run !== 'function') {
        throw new Error('complianceService.registerCheck: "id" e função "run" são obrigatórios')
      }
      runtimeChecks.set(check.id, { ...check, source: check.source || 'app' })
      return () => runtimeChecks.delete(check.id)
    },

    unregisterCheck(id) {
      return runtimeChecks.delete(id)
    },

    setAttestation(controlId, attestation) {
      if (!controlId || typeof controlId !== 'string') {
        throw new Error('complianceService.setAttestation: "controlId" é obrigatório')
      }
      if (attestation === null) {
        runtimeAttestations.delete(controlId)
        return
      }
      runtimeAttestations.set(controlId, attestation)
    },

    async runAll(context = {}) {
      const profile = context.profile ?? config.profile
      const applicableSet = new Set(
        resolveApplicableStandards({
          profile,
          applicableStandards: context.applicableStandards ?? config.applicableStandards,
        }),
      )

      const baseline = baselineProvider({ ...defaultProviders, ...(context.providers ?? {}) })
      const mergedById = new Map()
      for (const c of [...baseline, ...buildAttestationChecks()]) {
        mergedById.set(c.id, c)
      }
      for (const [id, c] of runtimeChecks) {
        mergedById.set(id, c)
      }
      for (const c of context.extraChecks ?? []) {
        if (c?.id && typeof c.run === 'function') mergedById.set(c.id, { ...c, source: c.source || 'app' })
      }

      const evalContext = { ...context, appConfig: context.appConfig ?? { compliance: config } }
      const results = []

      for (const check of mergedById.values()) {
        if (!applicableSet.has(check.standardId)) {
          results.push(
            normalizeCheckResult(check, {
              status: 'na',
              evidence: `Norma "${check.standardId}" fora do perfil selecionado (${profile}).`,
            }),
          )
          continue
        }
        try {
          const raw = await check.run(evalContext)
          results.push(normalizeCheckResult(check, raw))
        } catch (err) {
          results.push(
            normalizeCheckResult(check, {
              status: 'fail',
              evidence: `Erro ao executar check "${check.id}": ${err?.message || String(err)}`,
            }),
          )
        }
      }

      const applicableResults = results.filter((r) => r.status !== 'na')
      const automatedResults = applicableResults.filter((r) => r.kind !== 'attestation')
      const attestationResults = applicableResults.filter((r) => r.kind === 'attestation')

      const byStandard = {}
      for (const std of COMPLIANCE_STANDARDS) {
        const stdItems = results.filter((r) => r.standardId === std.id)
        const stdCounts = countStatuses(stdItems)
        const isApplicable = applicableSet.has(std.id)
        byStandard[std.id] = {
          standard: std,
          applicable: isApplicable,
          score: isApplicable ? avgScore(stdItems) : null,
          counts: stdCounts,
          checks: stdItems,
        }
      }

      const byPillar = {}
      for (const pillar of COMPLIANCE_PILLARS) {
        const pillarStandards = COMPLIANCE_STANDARDS.filter((s) => s.pillar === pillar.id)
        const pillarItems = results.filter(
          (r) => pillarStandards.some((s) => s.id === r.standardId) && r.status !== 'na',
        )
        byPillar[pillar.id] = {
          pillar,
          score: avgScore(pillarItems),
          counts: countStatuses(pillarItems),
          standards: pillarStandards.map((s) => byStandard[s.id]),
        }
      }

      const report = {
        evaluatedAt: new Date().toISOString(),
        profile,
        applicableStandards: [...applicableSet],
        overall: {
          score: avgScore(applicableResults) ?? 0,
          automatedScore: avgScore(automatedResults),
          attestationScore: avgScore(attestationResults),
          counts: countStatuses(applicableResults),
        },
        byPillar,
        byStandard,
        results,
      }

      lastReport = report
      emitReport(report)
      return report
    },

    getLastReport() {
      return lastReport
    },

    subscribe(fn) {
      if (typeof fn !== 'function') throw new Error('complianceService.subscribe: listener deve ser função')
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    onEvaluated(fn) {
      if (typeof fn !== 'function') throw new Error('complianceService.onEvaluated: listener deve ser função')
      reportListeners.add(fn)
      return () => reportListeners.delete(fn)
    },

    exportReport(format = 'json', report = lastReport) {
      if (!report) return format === 'markdown' ? '# Relatório de Conformidade\n\nNenhuma avaliação executada ainda.' : '{}'
      if (format === 'json') {
        return JSON.stringify(report, null, 2)
      }
      if (format === 'markdown') {
        const lines = [
          '# Relatório de Segurança, Privacidade & Conformidade',
          '',
          `- **Gerado em:** ${report.evaluatedAt}`,
          `- **Perfil aplicável:** \`${report.profile}\` (${report.applicableStandards.length} normas)`,
          `- **Pontuação Geral:** **${report.overall.score}%** (Automatizados: ${report.overall.automatedScore ?? 'N/A'}% | Atestações: ${report.overall.attestationScore ?? 'N/A'}%)`,
          `- **Resumo:** ${report.overall.counts.pass} ok · ${report.overall.counts.warn} atenção · ${report.overall.counts.fail} falhas · ${report.overall.counts.manual} manuais`,
          '',
          '## Resultado por Pilar',
          '',
          '| Pilar | Pontuação | OK | Atenção | Falhas | Manuais |',
          '| :--- | :---: | :---: | :---: | :---: | :---: |',
        ]
        for (const p of Object.values(report.byPillar)) {
          lines.push(
            `| ${p.pillar.title} | ${p.score ?? 'N/A'}% | ${p.counts.pass} | ${p.counts.warn} | ${p.counts.fail} | ${p.counts.manual} |`,
          )
        }
        lines.push('', '## Detalhamento por Norma', '')
        for (const entry of Object.values(report.byStandard)) {
          if (!entry.applicable) continue
          lines.push(`### ${entry.standard.name} (${entry.score ?? 'Manual'}%)`)
          for (const ch of entry.checks) {
            lines.push(`- **[${ch.status.toUpperCase()}]** \`${ch.id}\` — ${ch.title}: ${ch.evidence}`)
          }
          lines.push('')
        }
        return lines.join('\n')
      }
      throw new Error(`complianceService.exportReport: formato não suportado "${format}"`)
    },
  }
}

export const complianceService = createComplianceService()
