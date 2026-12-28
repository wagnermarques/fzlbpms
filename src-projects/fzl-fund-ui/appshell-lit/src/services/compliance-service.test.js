import { describe, expect, it, vi } from 'vitest'
import {
  COMPLIANCE_PILLARS,
  COMPLIANCE_STANDARDS,
  resolveApplicableStandards,
} from '../compliance/standards.js'
import { createComplianceService } from './compliance-service.js'
import { evaluateAppCompliance, formatComplianceSummary } from '../compliance/testing.js'

describe('COMPLIANCE_STANDARDS & COMPLIANCE_PROFILES', () => {
  it('organizes all 22 standards cleanly across the 4 pillars with direct https URLs', () => {
    expect(COMPLIANCE_PILLARS.map((p) => p.id)).toEqual([
      'desenvolvimento-seguro',
      'privacidade-dados',
      'governanca-resiliencia',
      'setorial-acessibilidade',
    ])
    expect(COMPLIANCE_STANDARDS.length).toBe(22)

    for (const std of COMPLIANCE_STANDARDS) {
      expect(std.urls.length).toBeGreaterThan(0)
      for (const link of std.urls) {
        expect(link.url).toMatch(/^https:\/\//)
        expect(link.url).not.toContain('google.com/search')
      }
    }
  })

  it('resolves sector profiles without including out-of-scope standards', () => {
    const research = resolveApplicableStandards({ profile: 'research-privacy' })
    expect(research).toContain('lgpd')
    expect(research).toContain('anpd-15-2024')
    expect(research).toContain('wcag-22')
    expect(research).not.toContain('pci-dss')
    expect(research).not.toContain('hipaa')

    const finance = resolveApplicableStandards({ profile: 'finance' })
    expect(finance).toContain('cmn-4893')
    expect(finance).toContain('cvm-35')
    expect(finance).toContain('pci-dss')
    expect(finance).toContain('dora')
    expect(finance).not.toContain('hipaa')
  })
})

describe('complianceService & evaluateAppCompliance', () => {
  it('runs baseline probes, custom checks and attestations and computes separate scores', async () => {
    const svc = createComplianceService()
    const onEval = vi.fn()
    svc.subscribe(onEval)

    svc.use({
      enabled: true,
      profile: 'research-privacy',
      attestations: {
        'LGPD-DPO': { status: 'pass', owner: 'DPO FZL', updatedAt: '2026-12-10' },
        'ANPD-15-RUNBOOK': { status: 'pass', owner: 'SecOps', updatedAt: '2026-12-10' },
      },
    })

    const unreg = svc.registerCheck({
      id: 'caqdas-corpus-sanitized',
      standardId: 'owasp-asvs',
      controlId: 'ASVS-V5-DOM',
      title: 'Leitor sanitizado',
      kind: 'automated',
      severity: 'critical',
      run: async () => ({ status: 'pass', evidence: 'OK' }),
    })

    const report = await svc.runAll({
      env: {
        isSecureContext: true,
        location: { protocol: 'https:', hostname: 'caqdas.fzlsoft.com.br' },
        headers: { 'content-security-policy': "default-src 'self'" },
        auditReport: { vulnerabilities: { critical: 0, high: 0 }, componentsCount: 15 },
        hasServiceWorker: true,
      },
    })

    expect(onEval).toHaveBeenCalledTimes(1)
    expect(report.overall.counts.fail).toBe(0)
    expect(report.overall.attestationScore).toBe(100)
    expect(report.overall.automatedScore).toBeGreaterThanOrEqual(90)
    expect(report.byStandard['pci-dss'].applicable).toBe(false)
    expect(report.byStandard['pci-dss'].score).toBeNull()

    const md = svc.exportReport('markdown', report)
    expect(md).toContain('# Relatório de Segurança, Privacidade & Conformidade')
    expect(md).toContain('caqdas-corpus-sanitized')

    const parsedJson = JSON.parse(svc.exportReport('json', report))
    expect(parsedJson.profile).toBe('research-privacy')

    unreg()
    const afterUnreg = await svc.runAll()
    expect(afterUnreg.results.some((r) => r.id === 'caqdas-corpus-sanitized')).toBe(false)
  })

  it('detects insecure context, unsafe-eval CSP, storage secrets and enforces minScore in Vitest helper', async () => {
    const fakeStore = {
      data: new Map([['user_jwt', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature']]),
      get length() {
        return this.data.size
      },
      key(i) {
        return [...this.data.keys()][i]
      },
      getItem(k) {
        return this.data.get(k)
      },
    }

    const res = await evaluateAppCompliance({
      profile: 'general',
      env: {
        isSecureContext: false,
        location: { protocol: 'http:', hostname: 'app.exemplo.com' },
        headers: { 'content-security-policy': "script-src 'self' 'unsafe-eval'" },
        localStorage: fakeStore,
      },
      minScore: 90,
    })

    expect(res.passed).toBe(false)
    expect(res.failures.length).toBeGreaterThanOrEqual(3)
    expect(res.failures.some((f) => f.includes('OWASP-T10-TLS'))).toBe(true)
    expect(res.failures.some((f) => f.includes('OWASP-T10-CSP'))).toBe(true)
    expect(res.failures.some((f) => f.includes('ASVS-V3-STORAGE'))).toBe(true)
    expect(formatComplianceSummary(res.report)).toContain('general:')
  })

  it('passes evaluateAppCompliance cleanly when clean environment and attestations are provided', async () => {
    const res = await evaluateAppCompliance({
      profile: 'research-privacy',
      env: {
        isSecureContext: true,
        location: { protocol: 'https:', hostname: 'app.exemplo.org' },
        headers: { 'content-security-policy': "default-src 'self'" },
        auditReport: { vulnerabilities: { critical: 0, high: 0 } },
        hasServiceWorker: true,
      },
      attestations: {
        'LGPD-DPO': { status: 'pass', owner: 'DPO', updatedAt: '2026-12-10' },
        'ANPD-15-RUNBOOK': { status: 'pass', owner: 'SecOps', updatedAt: '2026-12-10' },
      },
      minScore: 90,
    })

    expect(res.failures).toEqual([])
    expect(res.passed).toBe(true)
    expect(res.report.overall.score).toBeGreaterThanOrEqual(90)
  })
})
