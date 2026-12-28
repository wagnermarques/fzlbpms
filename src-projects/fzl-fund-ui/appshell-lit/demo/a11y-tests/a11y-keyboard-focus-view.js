import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderArcInstruction, renderCitation } from './a11y-common.js'

export class A11yKeyboardFocusView extends LitElement {
  static properties = {
    _clickedElement: { state: true },
  }

  static styles = [
    a11ySharedStyles,
    css`
      .focus-demo-flow {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        margin: 16px 0;
      }

      .btn-focus-target {
        padding: 10px 18px;
        border-radius: 8px;
        font-weight: 600;
        font-size: 0.9rem;
        cursor: pointer;
        border: 2px solid transparent;
        transition: transform 0.1s ease, box-shadow 0.1s ease;
      }

      .btn-focus-target:focus-visible {
        outline: 3px solid #004d40;
        outline-offset: 3px;
        box-shadow: 0 0 0 4px #80cbc4;
      }

      .link-demo-box {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin: 16px 0;
      }

      .accessible-link {
        color: #006a6a;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        width: fit-content;
      }

      .accessible-link:focus-visible {
        outline: 3px solid #006a6a;
        outline-offset: 2px;
        border-radius: 4px;
        background: #eef7f6;
      }

      .tabindex-comparison-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin: 16px 0;
      }

      @media (max-width: 640px) {
        .tabindex-comparison-grid {
          grid-template-columns: 1fr;
        }
      }

      .comparison-card {
        padding: 14px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
      }

      .comparison-card.positive {
        border-left: 5px solid #16a34a;
      }

      .comparison-card.negative {
        border-left: 5px solid #dc2626;
      }
    `,
  ]

  constructor() {
    super()
    this._clickedElement = ''
  }

  _notifyClick(label) {
    this._clickedElement = `Elemento acionado: "${label}" às ${new Date().toLocaleTimeString()}`
  }

  render() {
    return html`
      <header class="page-header">
        <!-- Skip link testável -->
        <a href="#target-content-main" class="skip-link">
          Pressione Enter para pular para o Conteúdo Principal (WCAG 2.4.1 Bypass Blocks)
        </a>

        <h1>Testes de Teclado, Foco &amp; Navegabilidade</h1>
        <p class="subtitle">
          Superfície de testes para os módulos <strong>Keyboard</strong> do ARC Toolkit: Buttons, Links, Tab Order, tabindex e Access Keys.
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 2.1.1 (Keyboard) — A</span>
          <span class="standard-tag">WCAG 2.1.2 (No Keyboard Trap) — A</span>
          <span class="standard-tag">WCAG 2.1.4 (Character Key Shortcuts) — A</span>
          <span class="standard-tag">WCAG 2.4.1 (Bypass Blocks) — A</span>
          <span class="standard-tag">WCAG 2.4.3 (Focus Order) — A</span>
          <span class="standard-tag">WCAG 2.4.7 (Focus Visible) — AA</span>
          <span class="standard-tag">WCAG 2.4.11 (Focus Not Obscured) — AA</span>
        </div>
      </header>

      <!-- 1. BUTTONS & ACCESSIBLE TRIGGERS -->
      <section aria-labelledby="buttons-test-section" id="target-content-main">
        <h2 id="buttons-test-section">
          <span aria-hidden="true">1️⃣</span> Botões Acessíveis (Buttons)
        </h2>

        ${renderArcInstruction({
          helperName: 'Buttons',
          description:
            'Detecta botões nativos e simulados, verificando se possuem rótulo textual perceptível, estado acessível e se respondem às teclas Enter e Barra de Espaço.',
          targetElements: 'button, [role="button"]',
          howToRun: 'Clique no botão "Buttons" do ARC Toolkit para auditar todos os gatilhos clicáveis.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '2.1.1 Keyboard',
          level: 'Nível A',
          quote:
            'All functionality of the content is operable through a keyboard interface without requiring specific timings for individual keystrokes.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/keyboard',
        })}

        <div class="test-surface">
          <p>
            Teste os botões abaixo usando apenas a tecla <code>Tab</code> para navegar e <code>Enter</code> ou <code>Espaço</code> para acionar:
          </p>

          <div class="focus-demo-flow">
            <!-- Botão 1: Nativo padrão -->
            <button
              type="button"
              class="btn-focus-target action-btn-primary"
              @click=${() => this._notifyClick('Botão Nativo HTML <button>')}
            >
              Botão Nativo HTML
            </button>

            <!-- Botão 2: Web Component do monorepo -->
            <fzl-lit-button
              variant="primary"
              @fzl-click=${() => this._notifyClick('Web Component <fzl-lit-button>')}
            >
              fzl-lit-button (Web Component)
            </fzl-lit-button>

            <!-- Botão 3: ARIA role="button" com tabindex="0" e teclado -->
            <span
              role="button"
              tabindex="0"
              class="btn-focus-target action-btn-outline"
              @click=${() => this._notifyClick('Custom Element com role="button"')}
              @keydown=${(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  this._notifyClick('Custom Element acionado via Teclado (Enter/Espaço)')
                }
              }}
            >
              Custom role="button" (tabindex="0")
            </span>
          </div>

          ${this._clickedElement
            ? html`
                <div role="status" style="margin-top: 12px; padding: 10px; background: #e0f2f1; color: #004d40; border-radius: 6px;">
                  ${this._clickedElement}
                </div>
              `
            : ''}
        </div>
      </section>

      <!-- 2. LINKS & BYPASS BLOCKS -->
      <section aria-labelledby="links-test-section">
        <h2 id="links-test-section">
          <span aria-hidden="true">2️⃣</span> Links Contextuais &amp; Mecanismos de Salto (Links)
        </h2>

        ${renderArcInstruction({
          helperName: 'Links',
          description:
            'Avalia se todos os hiperlinks possuem texto descritivo independente (evitando "clique aqui"), avisam sobre abertura de novas abas e se a página possui mecanismo para saltar blocos repetidos (Skip Link).',
          targetElements: 'a[href], .skip-link',
          howToRun: 'Execute o helper "Links" no ARC Toolkit.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '2.4.4 Link Purpose (In Context)',
          level: 'Nível A',
          quote:
            'The purpose of each link can be determined from the link text alone or from the link text together with its programmatically determined link context.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context',
        })}

        <div class="test-surface link-demo-box">
          <div>
            <a class="accessible-link" href="#/testes-acessibilidade/estrutura">
              <span aria-hidden="true">➔</span> Acessar Suíte de Testes de Estrutura &amp; Semântica
            </a>
          </div>

          <div>
            <a
              class="accessible-link"
              href="https://www.w3.org/TR/WCAG22/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span aria-hidden="true">🌐</span> Consultar Recomendação Oficial W3C WCAG 2.2
              <span style="font-size: 0.8rem; font-weight: normal; color: #64748b;">(abre em nova aba)</span>
            </a>
          </div>
        </div>
      </section>

      <!-- 3. TAB ORDER & TABINDEX -->
      <section aria-labelledby="taborder-test-section">
        <h2 id="taborder-test-section">
          <span aria-hidden="true">3️⃣</span> Ordem de Foco &amp; Práticas de tabindex (Tab order &amp; tabindex)
        </h2>

        ${renderArcInstruction({
          helperName: 'Tab order & tabindex',
          description:
            'Desenha visualmente a linha sequencial percorrida pelo foco de navegação e acusa elementos com valores de tabindex positivos (tabindex > 0), que desviam a ordem natural do DOM.',
          targetElements: '[tabindex], a, button, input, select, textarea',
          howToRun: 'Execute "Tab order" e "tabindex" no ARC Toolkit para visualizar os marcadores numéricos de tabulação.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '2.4.3 Focus Order',
          level: 'Nível A',
          quote:
            'If a Web page can be navigated sequentially and the navigation sequences affect meaning or operation, focusable components receive focus in an order that preserves meaning and operability.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order',
        })}

        <div class="test-surface">
          <div class="tabindex-comparison-grid">
            <div class="comparison-card positive">
              <h4 style="margin-top: 0; color: #16a34a;">✅ Prática Recomendada: tabindex="0" ou tabindex="-1"</h4>
              <p style="font-size: 0.86rem; margin-bottom: 8px;">
                O elemento abaixo utiliza <code>tabindex="0"</code>, integrando-se à sequência natural do fluxo DOM:
              </p>
              <div
                tabindex="0"
                style="padding: 10px; background: #ffffff; border: 1px solid #16a34a; border-radius: 6px; font-weight: 500;"
              >
                Caixa Focável Acessível (Fluxo Natural)
              </div>
            </div>

            <div class="comparison-card negative">
              <h4 style="margin-top: 0; color: #dc2626;">❌ Anti-padrão Evitado: tabindex positivo (tabindex &gt; 0)</h4>
              <p style="font-size: 0.86rem; margin-bottom: 8px;">
                Valores como <code>tabindex="1"</code> ou <code>tabindex="5"</code> quebram a navegação previsível,
                forçando o usuário de teclado a pular pelo documento de forma caótica. Nosso design system proíbe tabindex positivo.
              </p>
            </div>
          </div>
        </div>
      </section>
    `
  }
}

customElements.define('a11y-keyboard-focus-view', A11yKeyboardFocusView)
