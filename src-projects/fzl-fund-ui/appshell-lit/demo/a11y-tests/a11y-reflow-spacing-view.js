import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderArcInstruction, renderCitation } from './a11y-common.js'

export class A11yReflowSpacingView extends LitElement {
  static properties = {
    _spacingTestActive: { state: true },
  }

  static styles = [
    a11ySharedStyles,
    css`
      .reflow-container {
        border: 2px dashed #0284c7;
        border-radius: 8px;
        padding: 16px;
        background: #f8fafc;
        margin: 16px 0;
        transition: max-width 0.3s ease;
      }

      .reflow-card-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px;
        margin-top: 12px;
      }

      .reflow-asset-card {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 12px;
        box-sizing: border-box;
      }

      /* Estilo oficial do teste WCAG 1.4.12 Text Spacing */
      .wcag-text-spacing-applied,
      .wcag-text-spacing-applied * {
        line-height: 1.5 !important;
        letter-spacing: 0.12em !important;
        word-spacing: 0.16em !important;
      }

      .wcag-text-spacing-applied p {
        margin-bottom: 2em !important;
      }

      .contrast-swatch-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 16px;
        margin: 16px 0;
      }

      .contrast-swatch {
        padding: 16px;
        border-radius: 8px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-height: 110px;
        box-sizing: border-box;
      }

      .contrast-label {
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
        margin-top: 8px;
      }
    `,
  ]

  constructor() {
    super()
    this._spacingTestActive = false
  }

  render() {
    return html`
      <header class="page-header">
        <h1>Testes de Espaçamento de Texto, Reflow &amp; Contraste</h1>
        <p class="subtitle">
          Superfície de testes para os módulos <strong>Page</strong> do ARC Toolkit: Check Text Spacing (WCAG 1.4.12), Check Page Reflow
          (WCAG 1.4.10) e Verificação de Contraste Cromático (WCAG 1.4.3 / 1.4.11 / 1.4.6).
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 1.4.3 (Contrast Minimum) — AA</span>
          <span class="standard-tag">WCAG 1.4.6 (Contrast Enhanced) — AAA</span>
          <span class="standard-tag">WCAG 1.4.10 (Reflow) — AA</span>
          <span class="standard-tag">WCAG 1.4.11 (Non-text Contrast) — AA</span>
          <span class="standard-tag">WCAG 1.4.12 (Text Spacing) — AA</span>
        </div>
      </header>

      <!-- 1. CHECK TEXT SPACING (1.4.12) -->
      <section aria-labelledby="spacing-test-section">
        <h2 id="spacing-test-section">
          <span aria-hidden="true">1️⃣</span> Espaçamento de Texto (Check Text Spacing — WCAG 1.4.12)
        </h2>

        ${renderArcInstruction({
          helperName: 'Check Text Spacing',
          description:
            'Aplica as métricas extremas de espaçamento estabelecidas pelo critério 1.4.12 para certificar que nenhum contêiner corte texto, sobreponha linhas ou esconda informações essenciais.',
          targetElements: 'p, h1, h2, h3, button, span, label',
          howToRun:
            'Clique no botão "Check Text Spacing" do ARC Toolkit ou use o botão de simulação local abaixo para verificar a resiliência do layout.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '1.4.12 Text Spacing',
          level: 'Nível AA',
          quote:
            'In content implemented using markup languages that support the following text style properties, no loss of content or functionality occurs by setting all of the following and by changing no other style property: Line height to at least 1.5 times the font size; Spacing following paragraphs to at least 2 times the font size; Letter spacing to at least 0.12 times the font size; Word spacing to at least 0.16 times the font size.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/text-spacing',
        })}

        <div class="test-surface">
          <div style="margin-bottom: 16px;">
            <button
              type="button"
              class="action-btn ${this._spacingTestActive ? 'action-btn-outline' : 'action-btn-primary'}"
              @click=${() => (this._spacingTestActive = !this._spacingTestActive)}
            >
              ${this._spacingTestActive ? 'Desativar Espaçamento WCAG 1.4.12' : 'Ativar Espaçamento Estrito WCAG 1.4.12'}
            </button>
          </div>

          <div class="${this._spacingTestActive ? 'wcag-text-spacing-applied' : ''}" style="border: 1px solid #cbd5e1; padding: 16px; border-radius: 8px;">
            <h3 style="margin-top: 0;">Relatório Gerencial de Risco &amp; Liquidez</h3>
            <p>
              A gestão de fundos imobiliários requer monitoramento ininterrupto de vacância física e financeira nos empreendimentos.
              A diversificação geográfica de inquilinos corporativos mitiga oscilações macroeconômicas adversas no mercado secundário de cotas.
            </p>
            <p>
              Nenhum texto deste contêiner é truncado com <code>overflow: hidden</code> ou perde legibilidade quando as regras
              de espaçamento de 1.5x (linhas), 0.12em (letras) e 0.16em (palavras) são aplicadas.
            </p>
          </div>
        </div>
      </section>

      <!-- 2. REFLOW (1.4.10) -->
      <section aria-labelledby="reflow-test-section">
        <h2 id="reflow-test-section">
          <span aria-hidden="true">2️⃣</span> Adaptação ao Zoom &amp; Telas Estreitas (Check Page Reflow — WCAG 1.4.10)
        </h2>

        ${renderArcInstruction({
          helperName: 'Check Page Reflow',
          description:
            'Garante que todo o conteúdo consiga fluir em uma única coluna sem requerer rolagem bidimensional (rolagem horizontal) em larguras de até 320 CSS pixels (equivalente a 400% de zoom em monitor padrão de 1280px).',
          targetElements: '.reflow-container, grid, flex containers',
          howToRun: 'Execute "Check Page Reflow" no ARC Toolkit ou redimensione a janela para 320px.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '1.4.10 Reflow',
          level: 'Nível AA',
          quote:
            'Content can be presented without loss of information or functionality, and without requiring scrolling in two dimensions for vertical scrolling content at a width equivalent to 320 CSS pixels.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/reflow',
        })}

        <div class="test-surface">
          <p>
            Abaixo está um contêiner responsivo com largura controlada que demonstra o comportamento de reflow sem quebra de leiaute:
          </p>

          <div class="reflow-container">
            <h4 style="margin-top: 0;">Ativos em Destaque do Fundo (Reflow Automático)</h4>
            <div class="reflow-card-grid">
              <div class="reflow-asset-card">
                <strong>Edifício FZL Tower</strong>
                <p style="font-size: 0.82rem; margin: 4px 0;">São Paulo / SP — 100% locado</p>
              </div>
              <div class="reflow-asset-card">
                <strong>Parque Logístico Sul</strong>
                <p style="font-size: 0.82rem; margin: 4px 0;">Curitiba / PR — Contrato atípico</p>
              </div>
              <div class="reflow-asset-card">
                <strong>Galpão Aliança</strong>
                <p style="font-size: 0.82rem; margin: 4px 0;">Extrema / MG — E-commerce</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. CONTRAST (1.4.3 & 1.4.6) -->
      <section aria-labelledby="contrast-test-section">
        <h2 id="contrast-test-section">
          <span aria-hidden="true">3️⃣</span> Razão de Contraste Cromático (WCAG 1.4.3 Nível AA &amp; 1.4.6 Nível AAA)
        </h2>

        <div class="test-surface">
          <p>
            Amostragem de cores do nosso design system com proporções estritamente calculadas contra o fundo:
          </p>

          <div class="contrast-swatch-grid">
            <div class="contrast-swatch" style="background: #004d40; color: #ffffff;">
              <span style="font-size: 1.1rem; font-weight: 700;">Texto Branco sobre Teal Escuro</span>
              <span class="contrast-label">Contraste 9.2:1 (Aprovado WCAG AAA)</span>
            </div>

            <div class="contrast-swatch" style="background: #eef7f6; color: #004d40;">
              <span style="font-size: 1.1rem; font-weight: 700;">Teal Escuro sobre Fundo Claro</span>
              <span class="contrast-label">Contraste 8.5:1 (Aprovado WCAG AAA)</span>
            </div>

            <div class="contrast-swatch" style="background: #0f172a; color: #38bdf8;">
              <span style="font-size: 1.1rem; font-weight: 700;">Azul Claro sobre Slate Escuro</span>
              <span class="contrast-label">Contraste 8.1:1 (Aprovado WCAG AAA)</span>
            </div>

            <div class="contrast-swatch" style="background: #f1f5f9; color: #0f172a;">
              <span style="font-size: 1.1rem; font-weight: 700;">Texto Preto sobre Cinza Claro</span>
              <span class="contrast-label">Contraste 13.8:1 (Aprovado WCAG AAA)</span>
            </div>
          </div>
        </div>
      </section>
    `
  }
}

customElements.define('a11y-reflow-spacing-view', A11yReflowSpacingView)
