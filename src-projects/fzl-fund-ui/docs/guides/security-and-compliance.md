# Guia de Segurança, Privacidade & Conformidade Normativa no Appshell

Este guia explica como aplicativos consumidores do `fzl-fund-appshell--lit` (como `fzl-caqdas`, `tasktodayapp`, aplicações financeiras ou de saúde) habilitam a documentação em português, executam verificações automáticas em tempo de execução e adicionam **testes de conformidade em Vitest / CI** para medir quanto cada norma aplicável está atendida.

---

## 1. Habilitar a Central no App Consumidor

Em `appshell.config.js` (valores declarativos) ou `createAppShell()` (configuração + checks de código):

```js
import { createAppShell } from 'fzl-fund-appshell--lit'

createAppShell({
  mount: '#app',
  title: 'FZL CAQDAS',
  home: () => html`<home-view></home-view>`,
  compliance: {
    enabled: true,
    // Escolha o perfil do app: 'general' | 'research-privacy' | 'finance' | 'health' | 'public-br' | 'eu-commercial' | 'all'
    profile: 'research-privacy',
    showInDrawer: true,
    // Checks próprios do domínio do app:
    checks: [
      {
        id: 'caqdas-corpus-sanitize',
        standardId: 'owasp-asvs',
        controlId: 'ASVS-V5-SANITIZE',
        title: 'Corpus textual sanitizado antes de renderização',
        kind: 'automated',
        severity: 'critical',
        run: async () => ({
          status: 'pass',
          evidence: 'Uso exclusivo de <fzl-document-reader> com textContent/ranges isolados.',
        }),
      },
    ],
    // Evidências / atestações organizacionais (DPO, ANPD, SGSI):
    attestations: {
      'LGPD-DPO': {
        status: 'pass',
        owner: 'Encarregado (DPO)',
        updatedAt: '2026-12-10',
        note: 'Canal de contato publicado na página de Privacidade.',
      },
      'ANPD-15-RUNBOOK': {
        status: 'pass',
        owner: 'Time de Segurança',
        updatedAt: '2026-12-10',
        note: 'Procedimento de comunicação em até 3 dias úteis documentado.',
      },
    },
  },
})
```

A rota `#/conformidade` (e as 4 sub-rotas por pilar `#/conformidade/desenvolvimento-seguro`, `#/conformidade/privacidade-dados`, `#/conformidade/governanca-resiliencia`, `#/conformidade/setorial-acessibilidade`) passa a exibir toda a referência oficial em português, o scorecard ao vivo e os botões de exportação **JSON** e **Markdown**.

---

## 2. Escrever Testes Automatizados de Conformidade no Vitest / CI

Importe `evaluateAppCompliance` de `fzl-fund-appshell--lit/compliance/testing`:

```js
import { describe, expect, it } from 'vitest'
import { evaluateAppCompliance } from 'fzl-fund-appshell--lit/compliance/testing'

describe('Conformidade de Segurança & LGPD', () => {
  it('atinge aderência mínima e zero falhas críticas', async () => {
    const { passed, failures, report } = await evaluateAppCompliance({
      profile: 'research-privacy',
      env: {
        isSecureContext: true,
        location: { protocol: 'https:', hostname: 'caqdas.exemplo.org' },
        headers: { 'content-security-policy': "default-src 'self'" },
        auditReport: { vulnerabilities: { critical: 0, high: 0 }, componentsCount: 42 },
      },
      attestations: {
        'LGPD-DPO': { status: 'pass', owner: 'DPO', updatedAt: '2026-12-10' },
        'ANPD-15-RUNBOOK': { status: 'pass', owner: 'SecOps', updatedAt: '2026-12-10' },
      },
      minScore: 90,
    })

    expect(failures).toEqual([])
    expect(passed).toBe(true)
    expect(report.overall.score).toBeGreaterThanOrEqual(90)
  })
})
```

---

## 3. Pontuação Honesta: Automatizado vs. Atestação vs. N/A

- **Automatizado (`automatedScore`):** avaliado por código real no cliente/appshell/CI (HTTPS, CSP, `localStorage`, gate LGPD/GA4, ausência de segredos em `appshell.config.js`, WebRTC DTLS, tokens WCAG/LBI, SBOM/`npm audit`).
- **Atestação (`attestationScore`):** controles organizacionais e de backend (ISO 27001, SOC 2, CMN 4.893, runbook ANPD) registrados explicitamente pela equipe com responsável e data.
- **Não Aplicável (`N/A`):** normas fora do perfil selecionado (por exemplo, PCI DSS ou HIPAA em um app acadêmico) ficam visíveis para consulta documental, mas são excluídas do cálculo percentual.
