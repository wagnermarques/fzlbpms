/**
 * Helper de testes automatizados (Vitest / CI) para apps consumidores verificarem
 * seu grau de conformidade contra as normas aplicáveis e controles próprios.
 */
import { createComplianceService } from '../services/compliance-service.js'
import { createBaselineChecks } from './baseline-probes.js'

export async function evaluateAppCompliance({
  profile = 'general',
  applicableStandards = null,
  checks = [],
  attestations = {},
  appConfig = {},
  env = {},
  providers = {},
  minScore = 0,
  failOnCritical = true,
  failOnAnyFail = true,
} = {}) {
  const service = createComplianceService({ baselineProvider: createBaselineChecks })
  service.use({
    enabled: true,
    profile,
    applicableStandards,
    checks,
    attestations,
    auditReport: env.auditReport ?? env.sbom ?? appConfig?.compliance?.auditReport ?? null,
  })
  const report = await service.runAll({
    profile,
    applicableStandards,
    appConfig,
    env,
    providers,
  })

  const failures = []
  for (const r of report.results) {
    if (r.status !== 'fail') continue
    if (failOnAnyFail || (failOnCritical && r.severity === 'critical')) {
      failures.push(`[${r.standardId}/${r.controlId || r.id}] ${r.title}: ${r.evidence}`)
    }
  }
  if (report.overall.score < minScore) {
    failures.push(`Pontuação geral ${report.overall.score}% abaixo do mínimo exigido (${minScore}%).`)
  }

  return {
    passed: failures.length === 0,
    failures,
    report,
    markdown: service.exportReport('markdown', report),
  }
}

export function formatComplianceSummary(report) {
  if (!report) return ''
  return `${report.profile}: ${report.overall.score}% (ok=${report.overall.counts.pass}, warn=${report.overall.counts.warn}, fail=${report.overall.counts.fail}, manual=${report.overall.counts.manual})`
}
