import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderArcInstruction, renderCitation } from './a11y-common.js'

export class A11yStructureView extends LitElement {
  static styles = [
    a11ySharedStyles,
    css`
      .structure-demo-table {
        width: 100%;
        border-collapse: collapse;
        margin: 16px 0;
      }

      .structure-demo-table caption {
        caption-side: top;
        font-weight: 700;
        text-align: left;
        margin-bottom: 8px;
        color: #0f172a;
      }

      .structure-demo-table th,
      .structure-demo-table td {
        border: 1px solid #cbd5e1;
        padding: 8px 12px;
        text-align: left;
      }

      .structure-demo-table th {
        background: #f1f5f9;
        color: #0f172a;
        font-weight: 600;
      }

      .demo-landmarks-wrapper {
        border: 2px dashed #94a3b8;
        border-radius: 8px;
        padding: 12px;
        background: #fafafa;
      }

      .landmark-box {
        padding: 10px;
        margin: 8px 0;
        border-radius: 6px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        font-size: 0.88rem;
      }

      .landmark-tag {
        font-size: 0.75rem;
        font-weight: 700;
        color: #0284c7;
        text-transform: uppercase;
        margin-bottom: 4px;
        display: block;
      }
    `,
  ]

  render() {
    return html`
      <header class="page-header">
        <h1>Testes de Estrutura &amp; Semântica</h1>
        <p class="subtitle">
          Superfície de testes para os módulos <strong>Structure</strong> do ARC Toolkit: Headings, Landmarks, Lists, Tables, Frames,
          Titles e Languages.
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 1.3.1 (Info and Relationships) — A</span>
          <span class="standard-tag">WCAG 2.4.1 (Bypass Blocks) — A</span>
          <span class="standard-tag">WCAG 2.4.2 (Page Titled) — A</span>
          <span class="standard-tag">WCAG 2.4.6 (Headings and Labels) — AA</span>
          <span class="standard-tag">WCAG 3.1.1 &amp; 3.1.2 (Language) — A/AA</span>
        </div>
      </header>

      <!-- 1. HEADINGS -->
      <section aria-labelledby="heading-test-section">
        <h2 id="heading-test-section">
          <span aria-hidden="true">1️⃣</span> Hierarquia de Cabeçalhos (Headings H1-H6)
        </h2>

        ${renderArcInstruction({
          helperName: 'Headings',
          description:
            'Inspeciona a árvore hierárquica de cabeçalhos H1 a H6, garantindo que não haja saltos de nível (ex: H1 direto para H3) e que títulos informem o conteúdo subsequente.',
          targetElements: 'h1, h2, h3, h4, [role="heading"][aria-level]',
          howToRun: 'No ARC Toolkit, clique no botão "Headings" para verificar a lista sequencial de cabeçalhos da página.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '2.4.6 Headings and Labels',
          level: 'Nível AA',
          quote: 'Headings and labels describe topic or purpose.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels',
        })}

        <div class="test-surface">
          <h3>Exemplo de Hierarquia H3: Carteira de Fundos de Investimento</h3>
          <p>
            O cabeçalho acima é um <code>&lt;h3&gt;</code> descendente lógico do <code>&lt;h2&gt;</code> desta seção,
            respeitando a árvore do documento sem saltos não semânticos.
          </p>

          <h4>Subtópico H4: Alocação em Ativos de Renda Urbana</h4>
          <p>
            Este <code>&lt;h4&gt;</code> aprofunda a hierarquia para categorizar tipos específicos de fundos, permitindo que usuários
            de leitores de tela naveguem diretamente com teclas de atalho (como a tecla <code>H</code> no NVDA ou VoiceOver).
          </p>
        </div>
      </section>

      <!-- 2. LANDMARKS -->
      <section aria-labelledby="landmarks-test-section">
        <h2 id="landmarks-test-section">
          <span aria-hidden="true">2️⃣</span> Regiões Semânticas (Landmarks HTML5 &amp; ARIA)
        </h2>

        ${renderArcInstruction({
          helperName: 'Landmarks',
          description:
            'Mapeia as regiões estruturais da página (banner, navigation, main, complementary, contentinfo, region) para permitir que tecnologias assistivas saltem seções inteiras de conteúdo.',
          targetElements: 'header, nav, main, aside, footer, section[aria-labelledby]',
          howToRun: 'Clique no botão "Landmarks" do ARC Toolkit para ver todos os blocos estruturais contornados na tela.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '1.3.1 Info and Relationships',
          level: 'Nível A',
          quote:
            'Information, structure, and relationships conveyed through presentation can be programmatically determined or are available in text.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships',
        })}

        <div class="test-surface demo-landmarks-wrapper">
          <header class="landmark-box" role="banner" aria-label="Cabeçalho demonstrativo de teste">
            <span class="landmark-tag">&lt;header role="banner"&gt;</span>
            Painel Financeiro &amp; Relatórios Regulatórios
          </header>

          <nav class="landmark-box" role="navigation" aria-label="Navegação secundária do módulo de testes">
            <span class="landmark-tag">&lt;nav aria-label="..."&gt;</span>
            <ul style="margin: 0; padding-left: 20px;">
              <li><a href="#/testes-acessibilidade">Início dos Testes</a></li>
              <li><a href="#/testes-acessibilidade/estrutura">Estrutura Atual</a></li>
            </ul>
          </nav>

          <aside class="landmark-box" role="complementary" aria-label="Notas complementares de conformidade">
            <span class="landmark-tag">&lt;aside role="complementary"&gt;</span>
            Nota: Todo elemento <code>&lt;nav&gt;</code> ou <code>&lt;aside&gt;</code> deve possuir um <code>aria-label</code>
            distinto quando houver mais de um na mesma página.
          </aside>

          <footer class="landmark-box" role="contentinfo" aria-label="Rodapé demonstrativo de teste">
            <span class="landmark-tag">&lt;footer role="contentinfo"&gt;</span>
            FZL Fund UI — Ambiente de Homologação de Acessibilidade
          </footer>
        </div>
      </section>

      <!-- 3. LISTS -->
      <section aria-labelledby="lists-test-section">
        <h2 id="lists-test-section">
          <span aria-hidden="true">3️⃣</span> Listas Estruturadas (Lists: ul, ol, dl)
        </h2>

        ${renderArcInstruction({
          helperName: 'Lists',
          description:
            'Detecta se listas usam os elementos semânticos corretos para informar ao leitor de tela a quantidade total de itens e a posição corrente.',
          targetElements: 'ul, ol, dl, li, dt, dd',
          howToRun: 'Clique no botão "Lists" no ARC Toolkit para validar listas numeradas, com marcadores e listas de termos.',
        })}

        <div class="test-surface">
          <h3>Lista de Metas de Acessibilidade do Fundo (Ordenada)</h3>
          <ol>
            <li>Conformidade integral com WCAG 2.2 Nível AA em 100% dos componentes.</li>
            <li>Garantia de contraste mínimo de 4.5:1 para texto normal e 3:1 para controles de interface.</li>
            <li>Zero perda de conteúdo ou sobreposição durante ampliação de 400% e Reflow a 320px.</li>
          </ol>

          <h3>Glossário de Acessibilidade (Lista de Definições &lt;dl&gt;)</h3>
          <dl style="display: grid; grid-template-columns: max-content 1fr; gap: 8px 16px; margin: 12px 0;">
            <dt><strong>AOM:</strong></dt>
            <dd style="margin: 0;">Accessibility Object Model — modelo computado de nós acessíveis no navegador.</dd>
            <dt><strong>LBI:</strong></dt>
            <dd style="margin: 0;">Lei Brasileira de Inclusão da Pessoa com Deficiência (Lei Federal nº 13.146/2015).</dd>
            <dt><strong>e-MAG:</strong></dt>
            <dd style="margin: 0;">Modelo de Acessibilidade em Governo Eletrônico brasileiro.</dd>
          </dl>
        </div>
      </section>

      <!-- 4. TABLES -->
      <section aria-labelledby="tables-test-section">
        <h2 id="tables-test-section">
          <span aria-hidden="true">4️⃣</span> Tabelas de Dados (Tables com Caption e Escopos)
        </h2>

        ${renderArcInstruction({
          helperName: 'Tables',
          description:
            'Inspeciona tabelas de dados para assegurar a presença de caption explicativo, cabeçalhos th com scope="col" ou scope="row" e separação de thead/tbody.',
          targetElements: 'table, caption, thead, tbody, th[scope], td',
          howToRun: 'Clique no botão "Tables" do ARC Toolkit para auditar a matriz de dados.',
        })}

        <div class="test-surface">
          <table class="structure-demo-table" aria-describedby="desc-tabela-fundos">
            <caption>Tabela 1: Indicadores Financeiros dos Fundos de Investimento (Demonstração Semântica)</caption>
            <thead>
              <tr>
                <th scope="col">Código (Ticker)</th>
                <th scope="col">Nome do Ativo</th>
                <th scope="col">Segmento</th>
                <th scope="col">Cotação Atual (R$)</th>
                <th scope="col">Dividend Yield (12M)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">FZL11</th>
                <td>FZL Real Estate Prime</td>
                <td>Tijolo / Renda Urbana</td>
                <td>R$ 104,50</td>
                <td>9,8%</td>
              </tr>
              <tr>
                <th scope="row">ALZR11</th>
                <td>Alianza Trust Renda</td>
                <td>Logística e Varejo</td>
                <td>R$ 112,20</td>
                <td>8,9%</td>
              </tr>
              <tr>
                <th scope="row">HGLG11</th>
                <td>CSHG Logística FII</td>
                <td>Galpões Industriais</td>
                <td>R$ 165,80</td>
                <td>8,4%</td>
              </tr>
            </tbody>
          </table>
          <p id="desc-tabela-fundos" style="font-size: 0.82rem; color: #64748b; margin-top: 4px;">
            A tabela acima implementa células de cabeçalho vertical (<code>th scope="col"</code>) e linha-guia identificadora
            (<code>th scope="row"</code>), permitindo que leitores de tela vocalizem a coordenada exata de cada dado ao navegar com teclas direcionais.
          </p>
        </div>
      </section>

      <!-- 5. FRAMES, TITLES & LANGUAGES -->
      <section aria-labelledby="misc-struct-test-section">
        <h2 id="misc-struct-test-section">
          <span aria-hidden="true">5️⃣</span> Idiomas &amp; Documentos Embutidos (Languages &amp; Frames)
        </h2>

        ${renderArcInstruction({
          helperName: 'Languages & Frames',
          description:
            'Verifica o atributo lang no elemento raiz (WCAG 3.1.1) e em palavras ou passagens em idiomas estrangeiros (WCAG 3.1.2), além do atributo title em iframes.',
          targetElements: 'html[lang], [lang], iframe[title]',
          howToRun: 'Execute os helpers "Languages", "Titles" e "Frames" no ARC Toolkit.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '3.1.2 Language of Parts',
          level: 'Nível AA',
          quote:
            'The human language of each passage or phrase in the content can be programmatically determined except for proper names, technical terms, words of indeterminate language, and phrases that have become part of the vernacular.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts',
        })}

        <div class="test-surface">
          <h3>Marcação de Idiomas Alternados (Language of Parts)</h3>
          <p>
            Neste relatório em português, o gestor menciona que a estratégia envolve operações de
            <span lang="en" style="background: #eef2ff; padding: 2px 6px; border-radius: 4px; font-weight: 500;">hedge fund</span>
            internacional e investimentos do tipo
            <span lang="en" style="background: #eef2ff; padding: 2px 6px; border-radius: 4px; font-weight: 500;">private equity</span>,
            além de ativos da América Latina denominados
            <span lang="es" style="background: #fefce8; padding: 2px 6px; border-radius: 4px; font-weight: 500;">bonos soberanos</span>.
          </p>
          <p style="font-size: 0.85rem; color: #64748b;">
            O leitor de tela altera o sintetizador de voz automaticamente para a pronúncia correta em inglês ou espanhol ao encontrar o atributo
            <code>lang</code>.
          </p>

          <h3 style="margin-top: 24px;">Exemplo de Quadro Embutido (&lt;iframe title="..."&gt;)</h3>
          <iframe
            title="Aviso Regulatório CVM e Informes Periódicos de Fundos"
            srcdoc="<!DOCTYPE html><html lang='pt-BR'><body style='font-family: sans-serif; font-size: 13px; color: #334155; margin: 12px;'><strong>Aviso CVM:</strong> Os fundos de investimento não contam com garantia do administrador ou do FGC.</body></html>"
            style="width: 100%; height: 60px; border: 1px solid #cbd5e1; border-radius: 6px;"
          ></iframe>
        </div>
      </section>
    `
  }
}

customElements.define('a11y-structure-view', A11yStructureView)
