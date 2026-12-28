import { LitElement, html, css } from 'lit'
import {
  COMPLIANCE_PILLARS,
  COMPLIANCE_PROFILES,
  COMPLIANCE_STANDARDS,
  getStandardsByPillar,
} from '../compliance/standards.js'
import { complianceService } from '../services/compliance-service.js'
import { I18nController } from '../services/i18n-controller.js'
import { navigateToCompliance } from '../router.js'

const STATUS_META = {
  pass: { label: 'Conforme', cls: 'st-pass' },
  warn: { label: 'Atenção', cls: 'st-warn' },
  fail: { label: 'Falha', cls: 'st-fail' },
  manual: { label: 'Atestação / Manual', cls: 'st-manual' },
  na: { label: 'N/A', cls: 'st-na' },
}

/**
 * Página `#/conformidade` e `#/conformidade/:pillar` do AppShell.
 * Organiza em português os 4 pilares de segurança, privacidade, resiliência/governança
 * e regulações setoriais/acessibilidade, com links oficiais, pontuação ao vivo
 * (checks automatizados + atestações) e guia de integração para apps consumidores.
 */
export class ComplianceView extends LitElement {
  static properties = {
    pillarId: { attribute: false },
    _report: { state: true },
    _running: { state: true },
    _selectedProfile: { state: true },
    _exportStatus: { state: true },
    _exportPreview: { state: true },
  }

  static styles = css`
    :host {
      display: block;
      max-width: 1020px;
      margin: 0 auto;
      padding: 16px 24px 64px;
      box-sizing: border-box;
      font-family: inherit;
      color: var(--md-sys-color-on-surface, #1c1b1f);
    }

    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }

    .page-header {
      margin-bottom: 20px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
    }

    h1 {
      font-size: 1.7rem;
      font-weight: 700;
      margin: 0 0 8px;
      line-height: 1.25;
    }

    h2 {
      font-size: 1.2rem;
      font-weight: 700;
      margin: 24px 0 12px;
      color: var(--md-sys-color-primary, #0284c7);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .subtitle {
      margin: 0 0 12px;
      color: var(--md-sys-color-on-surface-variant, #49454f);
      line-height: 1.55;
      font-size: 0.96rem;
    }

    .iso-note {
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-left: 4px solid var(--md-sys-color-primary, #0284c7);
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.86rem;
      line-height: 1.5;
      color: var(--md-sys-color-on-surface-variant, #334155);
    }

    .score-panel {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 18px;
      align-items: center;
      padding: 18px;
      margin: 20px 0;
      border-radius: 14px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface-container-low, #ffffff);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
    }

    @media (max-width: 720px) {
      .score-panel {
        grid-template-columns: 1fr;
      }
    }

    .score-circle {
      width: 110px;
      height: 110px;
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border: 6px solid var(--md-sys-color-primary, #0284c7);
      background: var(--md-sys-color-surface, #ffffff);
      text-align: center;
    }

    .score-circle.warn {
      border-color: #d97706;
    }

    .score-circle.fail {
      border-color: #dc2626;
    }

    .score-value {
      font-size: 1.65rem;
      font-weight: 800;
      line-height: 1;
    }

    .score-label {
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--md-sys-color-on-surface-variant, #475569);
      margin-top: 4px;
    }

    .score-details {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .score-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .metric-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
    }

    .toolbar-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    .profile-select {
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--md-sys-color-outline, #94a3b8);
      background: var(--md-sys-color-surface, #ffffff);
      color: inherit;
      font: inherit;
      font-size: 0.88rem;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
      color: inherit;
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn.primary {
      background: var(--md-sys-color-primary, #0284c7);
      color: var(--md-sys-color-on-primary, #ffffff);
      border-color: var(--md-sys-color-primary, #0284c7);
    }

    .btn:hover {
      filter: brightness(0.96);
    }

    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 18px 0 22px;
    }

    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      border-radius: 999px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
      color: inherit;
      font: inherit;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
    }

    .tab-btn.active {
      background: var(--md-sys-color-primary, #0284c7);
      color: var(--md-sys-color-on-primary, #ffffff);
      border-color: var(--md-sys-color-primary, #0284c7);
    }

    .pillar-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 14px;
      margin: 16px 0 24px;
    }

    .pillar-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 16px;
      border-radius: 12px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface, #ffffff);
      text-decoration: none;
      color: inherit;
    }

    .pillar-card:hover {
      border-color: var(--md-sys-color-primary, #0284c7);
    }

    .pillar-card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 0.96rem;
    }

    .pillar-score {
      font-size: 0.82rem;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 700;
      white-space: nowrap;
    }

    .standard-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .std-card {
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      border-radius: 12px;
      padding: 16px 18px;
      background: var(--md-sys-color-surface, #ffffff);
    }

    .std-card.not-applicable {
      opacity: 0.72;
      border-style: dashed;
    }

    .std-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 8px;
    }

    .std-title {
      margin: 0;
      font-size: 1.04rem;
      font-weight: 700;
    }

    .std-meta {
      font-size: 0.8rem;
      color: var(--md-sys-color-on-surface-variant, #64748b);
      margin-top: 2px;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }

    .badge {
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 0.74rem;
      font-weight: 700;
    }

    .badge-public {
      background: #dcfce7;
      color: #166534;
    }

    .badge-prop {
      background: #fef3c7;
      color: #92400e;
    }

    .badge-score {
      background: #e0f2fe;
      color: #0369a1;
    }

    .std-summary {
      margin: 6px 0 10px;
      font-size: 0.9rem;
      line-height: 1.5;
    }

    .links-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 10px;
    }

    .ext-link {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.83rem;
      font-weight: 600;
      color: var(--md-sys-color-primary, #0284c7);
      text-decoration: none;
    }

    .ext-link:hover {
      text-decoration: underline;
    }

    .checks-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--md-sys-color-outline-variant, #e2e8f0);
    }

    .check-row {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--md-sys-color-surface-container-low, #f8fafc);
      font-size: 0.84rem;
    }

    .check-top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }

    .status-chip {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
    }

    .st-pass {
      background: #dcfce7;
      color: #166534;
    }

    .st-warn {
      background: #fef3c7;
      color: #92400e;
    }

    .st-fail {
      background: #fee2e2;
      color: #991b1b;
    }

    .st-manual {
      background: #e0e7ff;
      color: #3730a3;
    }

    .st-na {
      background: #e2e8f0;
      color: #475569;
    }

    .remediation {
      font-size: 0.8rem;
      color: #92400e;
    }

    .code-card {
      margin-top: 24px;
      padding: 16px;
      border-radius: 12px;
      border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
      background: var(--md-sys-color-surface-container-low, #f8fafc);
    }

    pre {
      margin: 10px 0 0;
      padding: 12px;
      border-radius: 8px;
      background: #0f172a;
      color: #e2e8f0;
      overflow-x: auto;
      font-size: 0.8rem;
      line-height: 1.45;
    }

    .status-note {
      font-size: 0.83rem;
      color: var(--md-sys-color-primary, #0284c7);
      font-weight: 600;
    }
  `

  constructor() {
    super()
    this._i18n = new I18nController(this)
    this.pillarId = ''
    this._report = complianceService.getLastReport()
    this._running = false
    this._selectedProfile = complianceService.getConfig().profile || 'general'
    this._exportStatus = ''
    this._exportPreview = ''
  }

  connectedCallback() {
    super.connectedCallback()
    this._unsub = complianceService.subscribe((report) => {
      this._report = report
    })
    if (!this._report) {
      this.runAudit()
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this._unsub?.()
  }

  updated(changed) {
    if (changed.has('pillarId') && !this._report && !this._running) {
      this.runAudit()
    }
  }

  async runAudit() {
    this._running = true
    try {
      this._report = await complianceService.runAll({
        profile: this._selectedProfile,
      })
    } finally {
      this._running = false
    }
  }

  async _onProfileChange(e) {
    this._selectedProfile = e.target.value
    await this.runAudit()
  }

  async _export(format) {
    const text = complianceService.exportReport(format, this._report)
    this._exportPreview = text
    try {
      await navigator.clipboard?.writeText?.(text)
      this._exportStatus = `Relatório ${format.toUpperCase()} copiado para a área de transferência.`
    } catch {
      this._exportStatus = `Relatório ${format.toUpperCase()} gerado abaixo.`
    }
  }

  _renderPillarTabs(activePillar) {
    return html`
      <nav class="tabs" aria-label="Pilares de segurança e conformidade">
        <button
          type="button"
          class="tab-btn ${!activePillar ? 'active' : ''}"
          aria-pressed=${!activePillar ? 'true' : 'false'}
          @click=${() => navigateToCompliance('')}
        >
          Visão Geral (4 Pilares)
        </button>
        ${COMPLIANCE_PILLARS.map(
          (p) => html`
            <button
              type="button"
              class="tab-btn ${activePillar === p.id ? 'active' : ''}"
              aria-pressed=${activePillar === p.id ? 'true' : 'false'}
              @click=${() => navigateToCompliance(p.id)}
            >
              ${p.shortTitle}
            </button>
          `,
        )}
      </nav>
    `
  }

  _renderStandardCard(std) {
    const entry = this._report?.byStandard?.[std.id]
    const applicable = entry ? entry.applicable : true
    const checks = entry?.checks ?? []
    const scoreText =
      entry && entry.applicable
        ? entry.score !== null
          ? `${entry.score}%`
          : 'Manual'
        : 'N/A'

    return html`
      <article class="std-card ${applicable ? '' : 'not-applicable'}">
        <div class="std-head">
          <div>
            <h3 class="std-title">${std.name}</h3>
            <div class="std-meta">Autoridade / Fonte: ${std.authority}</div>
          </div>
          <div class="badges">
            <span class="badge ${std.accessType === 'proprietary' ? 'badge-prop' : 'badge-public'}">
              ${std.accessType === 'proprietary' ? 'Norma ISO Proprietária' : 'Acesso Público'}
            </span>
            <span class="badge badge-score">${scoreText}</span>
          </div>
        </div>
        <p class="std-summary">${std.summary}</p>
        <div class="links-row">
          ${std.urls.map(
            (link) => html`
              <a class="ext-link" href=${link.url} target="_blank" rel="noopener noreferrer">
                <span aria-hidden="true">↗</span>
                ${link.label}
              </a>
            `,
          )}
        </div>
        ${checks.length
          ? html`
              <div class="checks-list">
                ${checks.map((ch) => {
                  const meta = STATUS_META[ch.status] ?? STATUS_META.manual
                  return html`
                    <div class="check-row">
                      <div class="check-top">
                        <strong><code>${ch.controlId || ch.id}</code> — ${ch.title}</strong>
                        <span class="status-chip ${meta.cls}">${meta.label}</span>
                      </div>
                      <div>${ch.evidence}</div>
                      ${ch.remediation ? html`<div class="remediation">Recomendação: ${ch.remediation}</div>` : ''}
                    </div>
                  `
                })}
              </div>
            `
          : ''}
      </article>
    `
  }

  render() {
    const activePillar = COMPLIANCE_PILLARS.some((p) => p.id === this.pillarId) ? this.pillarId : ''
    const report = this._report
    const score = report?.overall?.score ?? 0
    const scoreCls = score >= 80 ? '' : score >= 50 ? 'warn' : 'fail'
    const counts = report?.overall?.counts ?? { pass: 0, warn: 0, fail: 0, manual: 0 }
    const visiblePillars = activePillar
      ? COMPLIANCE_PILLARS.filter((p) => p.id === activePillar)
      : COMPLIANCE_PILLARS

    return html`
      <header class="page-header">
        <h1>Segurança, Privacidade &amp; Conformidade Normativa</h1>
        <p class="subtitle">
          Central de referência oficial (em português) e auditoria automatizada para apps baseados no
          <code>appshell</code>, organizando padrões técnicos de desenvolvimento seguro, proteção de dados,
          governança/resiliência e regulações setoriais e de acessibilidade (${COMPLIANCE_STANDARDS.length} normas).
        </p>
        <div class="iso-note">
          <strong>Observação sobre acesso:</strong> as normas da família <strong>ISO/IEC</strong> são proprietárias e
          seus links direcionam ao catálogo oficial da ISO para consulta de escopo e aquisição; os textos legais
          (LGPD, ANPD, LBI, CMN, CVM, GDPR, CRA, NIS2, DORA), frameworks do NIST/OWASP e diretrizes da W3C/e-MAG têm
          acesso público gratuito.
        </div>
      </header>

      <section class="score-panel" aria-label="Resumo de aderência">
        <div class="score-circle ${scoreCls}">
          <span class="score-value">${report ? `${score}%` : '—'}</span>
          <span class="score-label">Aderência</span>
        </div>
        <div class="score-details">
          <div class="toolbar-row">
            <label for="compliance-profile-select"><strong>Perfil do app:</strong></label>
            <select
              id="compliance-profile-select"
              class="profile-select"
              .value=${this._selectedProfile}
              @change=${this._onProfileChange}
            >
              ${Object.values(COMPLIANCE_PROFILES).map(
                (prof) => html`<option value=${prof.id}>${prof.label}</option>`,
              )}
            </select>
            <button type="button" class="btn primary" ?disabled=${this._running} @click=${this.runAudit}>
              ${this._running ? 'Avaliando…' : 'Executar Auditoria'}
            </button>
            <button type="button" class="btn" @click=${() => this._export('json')}>Exportar JSON</button>
            <button type="button" class="btn" @click=${() => this._export('markdown')}>Exportar Markdown</button>
          </div>
          <div class="score-metrics">
            <span class="metric-pill">Automatizados: ${report?.overall?.automatedScore ?? '—'}%</span>
            <span class="metric-pill">Atestações: ${report?.overall?.attestationScore ?? '—'}%</span>
            <span class="metric-pill">OK: ${counts.pass}</span>
            <span class="metric-pill">Atenção: ${counts.warn}</span>
            <span class="metric-pill">Falhas: ${counts.fail}</span>
            <span class="metric-pill">Manuais: ${counts.manual}</span>
          </div>
          ${this._exportStatus ? html`<div class="status-note" role="status">${this._exportStatus}</div>` : ''}
        </div>
      </section>

      ${this._renderPillarTabs(activePillar)}

      ${!activePillar
        ? html`
            <div class="pillar-grid">
              ${COMPLIANCE_PILLARS.map((p) => {
                const pReport = report?.byPillar?.[p.id]
                return html`
                  <a
                    class="pillar-card"
                    href=${`#/conformidade/${p.id}`}
                    @click=${(e) => {
                      e.preventDefault()
                      navigateToCompliance(p.id)
                    }}
                  >
                    <div class="pillar-card-head">
                      <span>${p.title}</span>
                      <span class="pillar-score">${pReport?.score ?? '—'}%</span>
                    </div>
                    <p class="std-summary">${p.summary}</p>
                  </a>
                `
              })}
            </div>
          `
        : ''}

      ${visiblePillars.map(
        (pillar) => html`
          <section aria-labelledby="pillar-${pillar.id}">
            <h2 id="pillar-${pillar.id}">${pillar.title}</h2>
            <p class="subtitle">${pillar.summary}</p>
            ${pillar.id === 'setorial-acessibilidade'
              ? html`
                  <div class="iso-note" style="margin-bottom: 14px;">
                    Para testes práticos de DOM e Shadow DOM com o <strong>ARC Toolkit</strong> (WCAG 2.2, LBI Art. 63
                    e e-MAG), acesse também <a href="#/testes-acessibilidade">Testes de Acessibilidade</a>.
                  </div>
                `
              : ''}
            <div class="standard-list">
              ${getStandardsByPillar(pillar.id).map((std) => this._renderStandardCard(std))}
            </div>
          </section>
        `,
      )}

      <section class="code-card" aria-labelledby="consumer-integration-heading">
        <h2 id="consumer-integration-heading" style="margin-top: 0;">
          Como usar esta infraestrutura e criar testes nos apps consumidores
        </h2>
        <p class="std-summary">
          Apps que usam o <code>appshell</code> (como <code>fzl-caqdas</code> ou apps financeiros) declaram seu perfil
          em <code>createAppShell()</code> e podem rodar verificações de conformidade também no <code>vitest</code>:
        </p>
        <pre><code>import { createAppShell } from 'fzl-fund-appshell--lit'
import { evaluateAppCompliance } from 'fzl-fund-appshell--lit/compliance/testing'

createAppShell({
  compliance: {
    enabled: true,
    profile: 'research-privacy', // ou 'general' | 'finance' | 'health' | 'public-br' | 'eu-commercial'
    checks: [
      {
        id: 'app-custom-encryption',
        standardId: 'lgpd',
        controlId: 'LGPD-ART46',
        title: 'Dados sensíveis cifrados em repouso',
        run: async () => ({ status: 'pass', evidence: 'AES-GCM ativo' }),
      },
    ],
  },
})

// Em testes Vitest / CI do app consumidor:
const { passed, report } = await evaluateAppCompliance({
  profile: 'research-privacy',
  minScore: 80,
})</code></pre>
      </section>

      ${this._exportPreview
        ? html`
            <section class="code-card">
              <strong>Prévia do Relatório Exportado</strong>
              <pre><code>${this._exportPreview}</code></pre>
            </section>
          `
        : ''}
    `
  }
}

if (!customElements.get('compliance-view')) {
  customElements.define('compliance-view', ComplianceView)
}
