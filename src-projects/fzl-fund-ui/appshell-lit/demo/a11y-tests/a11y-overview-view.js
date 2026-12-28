import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderCitation } from './a11y-common.js'

export class A11yOverviewView extends LitElement {
  static styles = [
    a11ySharedStyles,
    css`
      .suite-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 16px;
        margin: 24px 0;
      }

      .suite-card {
        background: var(--md-sys-color-surface, #ffffff);
        border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
        border-radius: 12px;
        padding: 20px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
        text-decoration: none;
        color: inherit;
      }

      .suite-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        border-color: #006a6a;
      }

      .suite-card:focus-visible {
        outline: 3px solid #006a6a;
        outline-offset: 3px;
      }

      .suite-title {
        font-size: 1.1rem;
        font-weight: 700;
        color: #006a6a;
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }

      .suite-desc {
        font-size: 0.88rem;
        color: #475569;
        line-height: 1.5;
        margin-bottom: 16px;
      }

      .suite-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: auto;
      }

      .matrix-table {
        width: 100%;
        border-collapse: collapse;
        margin: 20px 0;
        font-size: 0.88rem;
      }

      .matrix-table th,
      .matrix-table td {
        border: 1px solid #e2e8f0;
        padding: 10px 14px;
        text-align: left;
      }

      .matrix-table th {
        background: #f8fafc;
        font-weight: 700;
        color: #0f172a;
      }

      .matrix-table tr:nth-child(even) {
        background: #fdfdfd;
      }
    `,
  ]

  render() {
    return html`
      <header class="page-header">
        <h1>Centro de Testes de Acessibilidade Digital (ARC Toolkit &amp; WCAG 2.2)</h1>
        <p class="subtitle">
          Ambiente de testes dedicado à aferição de conformidade e testabilidade com a ferramenta
          <strong>ARC Toolkit (TPGi)</strong>, cobrindo as diretrizes <strong>WCAG 2.2 (Níveis A, AA e AAA)</strong>, a
          <strong>Lei Brasileira de Inclusão (LBI nº 13.146/2015, Art. 63)</strong> e o <strong>e-MAG</strong>.
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 2.2 (W3C Recommendation)</span>
          <span class="standard-tag">WAI-ARIA 1.2 / 1.3</span>
          <span class="standard-tag lbi">LBI nº 13.146/2015 — Art. 63</span>
          <span class="standard-tag arc">ARC Toolkit v5.7+ Ready</span>
        </div>
      </header>

      <section aria-labelledby="sec-arc-toolkit">
        <h2 id="sec-arc-toolkit">
          <span aria-hidden="true">🔬</span> O que é o ARC Toolkit e como ele audita esta aplicação
        </h2>
        <p>
          O <strong>ARC Toolkit</strong> (desenvolvido pela TPGi — The Paciello Group / Vispero) é uma suíte de auditoria
          integrada ao Chrome DevTools concebida para identificar barreiras de acessibilidade de forma automatizada e
          semi-assistida. Ao contrário de analisadores estáticos convencionais, o ARC Toolkit inspeciona a <strong>árvore de acessibilidade
          computada no navegador</strong> (Accessibility Object Model - AOM), verificando o Shadow DOM e eventos dinâmicos de Web Components.
        </p>

        ${renderCitation({
          standard: 'Lei Brasileira de Inclusão da Pessoa com Deficiência (LBI)',
          criterion: 'Art. 63 (Lei nº 13.146/2015)',
          level: 'Obrigatório em Território Nacional',
          quote:
            'É obrigatória a acessibilidade nos sítios da internet mantidos por empresas com sede ou representação comercial no País ou por órgãos de governo, para uso da pessoa com deficiência, garantindo-se-lhe pleno acesso às informações disponíveis, conforme as melhores práticas e diretrizes de acessibilidade adotadas internacionalmente.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: 'Princípio 4: Robusto',
          level: 'Fundacional',
          quote:
            'O conteúdo deve ser suficientemente robusto para que possa ser interpretado de forma confiável por uma ampla variedade de agentes de usuário, incluindo tecnologias assistivas.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/robust',
        })}
      </section>

      <section aria-labelledby="sec-suites">
        <h2 id="sec-suites">
          <span aria-hidden="true">📂</span> Suítes de Testes Disponíveis no Menu
        </h2>
        <p>
          Selecione uma das suítes abaixo para inspecionar os elementos de teste calibrados para cada módulo do ARC Toolkit:
        </p>

        <div class="suite-grid">
          <a class="suite-card" href="#/testes-acessibilidade/estrutura">
            <div>
              <div class="suite-title">
                <span aria-hidden="true">🏛️</span> Estrutura &amp; Semântica
              </div>
              <div class="suite-desc">
                Audite a hierarquia de cabeçalhos (Headings H1-H6 sem saltos), regiões de navegação (Landmarks HTML5 &amp; ARIA),
                listas estruturadas, tabelas financeiras com escopo e identificação multilíngue (pt-BR / en / es).
              </div>
            </div>
            <div class="suite-tags">
              <span class="standard-tag">Headings</span>
              <span class="standard-tag">Landmarks</span>
              <span class="standard-tag">Lists</span>
              <span class="standard-tag">Tables</span>
              <span class="standard-tag">Languages</span>
            </div>
          </a>

          <a class="suite-card" href="#/testes-acessibilidade/formularios-midia">
            <div>
              <div class="suite-title">
                <span aria-hidden="true">📝</span> Formulários &amp; Mídia
              </div>
              <div class="suite-desc">
                Valide rótulos explícitos (label for), agrupamentos fieldset/legend, identificação de erros acessíveis (aria-describedby,
                aria-invalid), textos alternativos (alt/decorative), SVG acessível e transcrição de mídia.
              </div>
            </div>
            <div class="suite-tags">
              <span class="standard-tag">Forms</span>
              <span class="standard-tag">Images</span>
              <span class="standard-tag">Rich Media</span>
              <span class="standard-tag">Backgrounds</span>
            </div>
          </a>

          <a class="suite-card" href="#/testes-acessibilidade/teclado-foco">
            <div>
              <div class="suite-title">
                <span aria-hidden="true">⌨️</span> Teclado, Foco &amp; Navegação
              </div>
              <div class="suite-desc">
                Inspecione a ordem de foco (Tab order), uso correto de tabindex (0 vs -1), Skip Links funcionais, botões acessíveis, links
                contextualizados e visibilidade de foco com alto contraste.
              </div>
            </div>
            <div class="suite-tags">
              <span class="standard-tag">Buttons</span>
              <span class="standard-tag">Links</span>
              <span class="standard-tag">Tab Order</span>
              <span class="standard-tag">tabindex</span>
              <span class="standard-tag">Access Keys</span>
            </div>
          </a>

          <a class="suite-card" href="#/testes-acessibilidade/aria-live">
            <div>
              <div class="suite-title">
                <span aria-hidden="true">📢</span> ARIA, Estados &amp; Regiões Vivas
              </div>
              <div class="suite-desc">
                Avalie o uso estrito de WAI-ARIA sem redundâncias: regiões ativas dinâmicas (aria-live polite/assertive), ocultação segura
                (aria-hidden), padrões de abas/acordeons e integridade de IDs únicos.
              </div>
            </div>
            <div class="suite-tags">
              <span class="standard-tag">ARIA Usage</span>
              <span class="standard-tag">ARIA Live</span>
              <span class="standard-tag">ARIA Hidden</span>
              <span class="standard-tag">ARIA UI</span>
              <span class="standard-tag">Unique IDs</span>
            </div>
          </a>

          <a class="suite-card" href="#/testes-acessibilidade/reflow-spacing">
            <div>
              <div class="suite-title">
                <span aria-hidden="true">📐</span> Espaçamento, Reflow &amp; Contraste
              </div>
              <div class="suite-desc">
                Teste prático do critério 1.4.12 (Check Text Spacing) com injeção de espaçamentos extremos, teste de Reflow 400% a 320px
                sem rolagem horizontal (1.4.10) e matriz de contraste mínimo e ampliado (1.4.3 / 1.4.6).
              </div>
            </div>
            <div class="suite-tags">
              <span class="standard-tag">Text Spacing</span>
              <span class="standard-tag">Page Reflow</span>
              <span class="standard-tag">Contrast AA/AAA</span>
            </div>
          </a>
        </div>
      </section>

      <section aria-labelledby="sec-matrix">
        <h2 id="sec-matrix">
          <span aria-hidden="true">📊</span> Matriz de Cobertura ARC Toolkit × Critérios WCAG 2.2
        </h2>
        <table class="matrix-table" aria-label="Mapeamento de Ferramentas ARC Toolkit para Critérios WCAG">
          <thead>
            <tr>
              <th scope="col">Módulo ARC Toolkit</th>
              <th scope="col">Helpers Inspecionados</th>
              <th scope="col">Critérios WCAG 2.2 Mapeados</th>
              <th scope="col">Nível</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Page</th>
              <td>Check Text Spacing, Check Page Reflow, Infos</td>
              <td>1.4.10 (Reflow), 1.4.12 (Text Spacing)</td>
              <td>AA</td>
            </tr>
            <tr>
              <th scope="row">Media</th>
              <td>Images, Background images, Rich Media</td>
              <td>1.1.1 (Non-text Content), 1.2.1 (Audio/Video), 1.4.3 (Contrast)</td>
              <td>A / AA</td>
            </tr>
            <tr>
              <th scope="row">Structure</th>
              <td>Headings, Landmarks, Lists, Tables, Frames, Titles, Languages</td>
              <td>1.3.1 (Info &amp; Relationships), 2.4.1 (Bypass), 2.4.2 (Titled), 2.4.6 (Headings), 3.1.1, 3.1.2</td>
              <td>A / AA</td>
            </tr>
            <tr>
              <th scope="row">Keyboard</th>
              <td>Buttons, Links, Tab order, tabindex, Access keys</td>
              <td>2.1.1 (Keyboard), 2.1.2 (No Trap), 2.4.3 (Focus Order), 2.4.7 (Focus Visible)</td>
              <td>A / AA</td>
            </tr>
            <tr>
              <th scope="row">ARIA</th>
              <td>ARIA Usage, ARIA live, ARIA hidden, ARIA UI</td>
              <td>4.1.2 (Name, Role, Value), 4.1.3 (Status Messages)</td>
              <td>A / AA</td>
            </tr>
            <tr>
              <th scope="row">Various</th>
              <td>IDs</td>
              <td>4.1.1 (Parsing / Unique Identifiers)</td>
              <td>A</td>
            </tr>
          </tbody>
        </table>
      </section>
    `
  }
}

customElements.define('a11y-overview-view', A11yOverviewView)
