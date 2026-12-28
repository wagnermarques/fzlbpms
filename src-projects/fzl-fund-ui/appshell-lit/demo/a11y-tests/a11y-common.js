import { css, html } from 'lit'

export const a11ySharedStyles = css`
  :host {
    display: block;
    max-width: 980px;
    margin: 0 auto;
    padding: 16px 24px 64px;
    box-sizing: border-box;
    font-family: inherit;
    color: var(--md-sys-color-on-surface, #1c1b1f);
  }

  .page-header {
    margin-bottom: 24px;
    border-bottom: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
    padding-bottom: 16px;
  }

  h1 {
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.25;
    margin: 0 0 8px;
    color: var(--md-sys-color-on-surface, #1c1b1f);
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.35;
    margin: 28px 0 12px;
    color: var(--md-sys-color-primary, #006a6a);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  h3 {
    font-size: 1.05rem;
    font-weight: 600;
    margin: 20px 0 8px;
    color: var(--md-sys-color-on-surface, #1c1b1f);
  }

  h4 {
    font-size: 0.95rem;
    font-weight: 600;
    margin: 16px 0 6px;
    color: var(--md-sys-color-on-surface-variant, #49454f);
  }

  p, li {
    font-size: 0.95rem;
    line-height: 1.6;
    color: var(--md-sys-color-on-surface, #1c1b1f);
  }

  .subtitle {
    font-size: 1.05rem;
    color: var(--md-sys-color-on-surface-variant, #49454f);
    margin: 0 0 16px;
    line-height: 1.5;
  }

  /* Badge de Norma e Critério WCAG / LBI */
  .standards-badge-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 12px 0 18px;
  }

  .standard-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.2;
    background: #e0f2f1;
    color: #004d40;
    border: 1px solid #b2dfdb;
  }

  .standard-tag.lbi {
    background: #fef3c7;
    color: #92400e;
    border-color: #fde68a;
  }

  .standard-tag.arc {
    background: #e0e7ff;
    color: #3730a3;
    border-color: #c7d2fe;
  }

  /* Caixa instrutiva do ARC Toolkit */
  .arc-instruction-card {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 5px solid #0284c7;
    border-radius: 8px;
    padding: 14px 18px;
    margin: 16px 0 24px;
    font-size: 0.9rem;
    line-height: 1.55;
  }

  .arc-instruction-title {
    font-weight: 700;
    color: #0369a1;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    font-size: 0.95rem;
  }

  /* Cartão de Teste Interativo */
  .test-surface {
    background: var(--md-sys-color-surface, #ffffff);
    border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
    border-radius: 12px;
    padding: 20px;
    margin: 16px 0 24px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  }

  .test-surface:focus-within {
    border-color: var(--md-sys-color-primary, #006a6a);
  }

  /* Citação de Padrão Regulatório */
  .citation-box {
    background: #fdfdfd;
    border-left: 4px solid #64748b;
    padding: 12px 16px;
    margin: 12px 0 16px;
    font-style: italic;
    color: #334155;
    font-size: 0.88rem;
    border-radius: 0 8px 8px 0;
  }

  .citation-author {
    font-style: normal;
    font-weight: 600;
    color: #0f172a;
    display: block;
    margin-top: 4px;
    font-size: 0.8rem;
  }

  /* Botão de ação padrão dentro das views de teste */
  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: background 0.15s ease, box-shadow 0.15s ease;
  }

  .action-btn-primary {
    background: #006a6a;
    color: #ffffff;
  }
  .action-btn-primary:hover {
    background: #004d4d;
  }
  .action-btn-primary:focus-visible {
    outline: 3px solid #004d4d;
    outline-offset: 2px;
  }

  .action-btn-outline {
    background: transparent;
    border-color: #006a6a;
    color: #006a6a;
  }
  .action-btn-outline:hover {
    background: #eef7f6;
  }
  .action-btn-outline:focus-visible {
    outline: 3px solid #006a6a;
    outline-offset: 2px;
  }

  code {
    font-family: 'Fira Code', monospace;
    font-size: 0.86rem;
    background: #f1f5f9;
    color: #0f172a;
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid #e2e8f0;
  }

  /* Skip link acessível */
  .skip-link {
    position: absolute;
    left: -9999px;
    top: auto;
    width: 1px;
    height: 1px;
    overflow: hidden;
    z-index: 1000;
    background: #006a6a;
    color: #ffffff;
    padding: 10px 16px;
    border-radius: 6px;
    font-weight: bold;
    text-decoration: none;
  }

  .skip-link:focus {
    position: static;
    width: auto;
    height: auto;
    display: inline-block;
    margin-bottom: 12px;
    outline: 3px solid #004d4d;
  }
`

export function renderArcInstruction({ helperName, description, targetElements, howToRun }) {
  return html`
    <aside class="arc-instruction-card" aria-label="Instruções de Teste no ARC Toolkit">
      <div class="arc-instruction-title">
        <span aria-hidden="true">🛠️</span>
        Helper do ARC Toolkit: <strong>${helperName}</strong>
      </div>
      <p style="margin: 0 0 8px;">${description}</p>
      <div style="font-size: 0.85rem; color: #475569;">
        <strong>Como testar:</strong> ${howToRun || 'Abra o Chrome DevTools ➔ Aba ARC Toolkit ➔ Clique no helper correspondente.'}
      </div>
      ${targetElements
        ? html`
            <div style="margin-top: 6px; font-size: 0.82rem; color: #64748b;">
              <strong>Alvos auditados:</strong> <code>${targetElements}</code>
            </div>
          `
        : ''}
    </aside>
  `
}

export function renderCitation({ standard, criterion, level, quote, link }) {
  return html`
    <blockquote class="citation-box">
      "${quote}"
      <span class="citation-author">
        — ${standard} · Critério ${criterion} (${level})
        ${link ? html`· <a href=${link} target="_blank" rel="noopener noreferrer" style="color: #0284c7;">Ver documentação W3C (abre em nova aba)</a>` : ''}
      </span>
    </blockquote>
  `
}
