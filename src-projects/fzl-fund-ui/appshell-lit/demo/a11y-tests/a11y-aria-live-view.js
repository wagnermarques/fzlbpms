import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderArcInstruction, renderCitation } from './a11y-common.js'

export class A11yAriaLiveView extends LitElement {
  static properties = {
    _activeTab: { state: true },
    _politeMessage: { state: true },
    _assertiveMessage: { state: true },
    _accordionOpen: { state: true },
  }

  static styles = [
    a11ySharedStyles,
    css`
      .tabs-nav {
        display: flex;
        border-bottom: 2px solid #cbd5e1;
        gap: 4px;
        margin-top: 16px;
      }

      .tab-btn {
        padding: 10px 18px;
        background: transparent;
        border: none;
        border-bottom: 3px solid transparent;
        font-weight: 600;
        font-size: 0.92rem;
        cursor: pointer;
        color: #475569;
        margin-bottom: -2px;
        transition: color 0.15s, border-color 0.15s;
      }

      .tab-btn:hover {
        color: #006a6a;
      }

      .tab-btn.active {
        color: #006a6a;
        border-bottom-color: #006a6a;
      }

      .tab-btn:focus-visible {
        outline: 3px solid #006a6a;
        outline-offset: 2px;
      }

      .tab-panel {
        padding: 16px;
        border: 1px solid #cbd5e1;
        border-top: none;
        border-radius: 0 0 8px 8px;
        background: #ffffff;
      }

      .live-regions-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin: 16px 0;
      }

      @media (max-width: 640px) {
        .live-regions-grid {
          grid-template-columns: 1fr;
        }
      }

      .live-box {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 16px;
        background: #fdfdfd;
      }

      .live-output {
        min-height: 48px;
        padding: 10px;
        border-radius: 6px;
        margin-top: 10px;
        font-size: 0.88rem;
        display: flex;
        align-items: center;
      }

      .accordion-header {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 16px;
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-weight: 600;
        font-size: 0.95rem;
        cursor: pointer;
        text-align: left;
      }

      .accordion-header:focus-visible {
        outline: 3px solid #006a6a;
        outline-offset: 2px;
      }

      .accordion-content {
        padding: 14px 16px;
        border: 1px solid #cbd5e1;
        border-top: none;
        border-radius: 0 0 6px 6px;
        background: #ffffff;
      }
    `,
  ]

  constructor() {
    super()
    this._activeTab = 'tab1'
    this._politeMessage = 'Nenhuma atualização no momento.'
    this._assertiveMessage = ''
    this._accordionOpen = false
  }

  _triggerPoliteUpdate() {
    this._politeMessage = `Cotação FZL11 atualizada para R$ 104,75 (+0,24%) às ${new Date().toLocaleTimeString()}.`
  }

  _triggerAssertiveAlert() {
    this._assertiveMessage = `ALERTA CRÍTICO: Sessão expira em 60 segundos por inatividade de segurança (${new Date().toLocaleTimeString()}).`
  }

  render() {
    return html`
      <header class="page-header">
        <h1>Testes de ARIA, Estados &amp; Regiões Vivas</h1>
        <p class="subtitle">
          Superfície de testes para os módulos <strong>ARIA</strong> do ARC Toolkit: ARIA Usage, ARIA Live, ARIA Hidden, ARIA UI e IDs únicos.
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 4.1.1 (Parsing / Unique IDs) — A</span>
          <span class="standard-tag">WCAG 4.1.2 (Name, Role, Value) — A</span>
          <span class="standard-tag">WCAG 4.1.3 (Status Messages) — AA</span>
          <span class="standard-tag">WAI-ARIA 1.2 Authoring Practices (APG)</span>
        </div>
      </header>

      <!-- 1. ARIA LIVE REGIONS -->
      <section aria-labelledby="arialive-test-section">
        <h2 id="arialive-test-section">
          <span aria-hidden="true">1️⃣</span> Regiões Vivas (ARIA Live polite vs assertive)
        </h2>

        ${renderArcInstruction({
          helperName: 'ARIA live',
          description:
            'Identifica áreas do DOM que anunciam dinamicamente mudanças de conteúdo para leitores de tela sem exigir foco do usuário.',
          targetElements: '[aria-live], [role="status"], [role="alert"], [aria-atomic]',
          howToRun: 'Execute "ARIA live" no ARC Toolkit para auditar recipientes de mensagens dinâmicas.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '4.1.3 Status Messages',
          level: 'Nível AA',
          quote:
            'In content implemented using markup languages, status messages can be programmatically determined through role or properties such that they can be presented to the user by assistive technologies without receiving focus.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/status-messages',
        })}

        <div class="test-surface">
          <div class="live-regions-grid">
            <!-- Região Polite (status) -->
            <div class="live-box">
              <h3 style="margin-top: 0; font-size: 0.95rem;">Região Cortês (aria-live="polite" / role="status")</h3>
              <p style="font-size: 0.85rem; color: #475569;">
                O leitor de tela aguarda a conclusão da fala atual antes de anunciar a nova cotação:
              </p>
              <button type="button" class="action-btn action-btn-primary" @click=${this._triggerPoliteUpdate}>
                Disparar Atualização Polite
              </button>
              <div
                class="live-output"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                style="background: #e0f2f1; color: #004d40;"
              >
                ${this._politeMessage}
              </div>
            </div>

            <!-- Região Assertive (alert) -->
            <div class="live-box">
              <h3 style="margin-top: 0; font-size: 0.95rem;">Região Assertiva (aria-live="assertive" / role="alert")</h3>
              <p style="font-size: 0.85rem; color: #475569;">
                Interrompe imediatamente qualquer vocalização em andamento para alertar sobre perigo ou expiração:
              </p>
              <button type="button" class="action-btn action-btn-outline" @click=${this._triggerAssertiveAlert}>
                Disparar Alerta Assertive
              </button>
              <div
                class="live-output"
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                style="background: #fef2f2; color: #991b1b;"
              >
                ${this._assertiveMessage || 'Nenhum alerta assertivo no momento.'}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. ARIA UI PATTERNS (TABS & ACCORDION) -->
      <section aria-labelledby="ariaui-test-section">
        <h2 id="ariaui-test-section">
          <span aria-hidden="true">2️⃣</span> Componentes com Padrões ARIA UI (Tabs &amp; Accordion)
        </h2>

        ${renderArcInstruction({
          helperName: 'ARIA UI & ARIA Usage',
          description:
            'Valida os papéis semânticos e estados de controle entre abas (role="tablist", "tab", "tabpanel") e acordeons expansíveis (aria-expanded, aria-controls).',
          targetElements: '[role="tablist"], [role="tab"], [role="tabpanel"], [aria-expanded], [aria-controls]',
          howToRun: 'Execute os helpers "ARIA UI" e "ARIA Usage" no ARC Toolkit.',
        })}

        <div class="test-surface">
          <!-- Padrão WAI-ARIA Tabs -->
          <h3>Padrão Canônico WAI-ARIA Tabs (Navegação de Abas)</h3>
          <div class="tabs-nav" role="tablist" aria-label="Informações do Fundo Imobiliário">
            <button
              id="tab-btn-1"
              role="tab"
              aria-selected=${this._activeTab === 'tab1' ? 'true' : 'false'}
              aria-controls="tab-panel-1"
              tabindex=${this._activeTab === 'tab1' ? '0' : '-1'}
              class="tab-btn ${this._activeTab === 'tab1' ? 'active' : ''}"
              @click=${() => (this._activeTab = 'tab1')}
              @keydown=${(e) => {
                if (e.key === 'ArrowRight') this._activeTab = 'tab2'
              }}
            >
              Visão Geral
            </button>
            <button
              id="tab-btn-2"
              role="tab"
              aria-selected=${this._activeTab === 'tab2' ? 'true' : 'false'}
              aria-controls="tab-panel-2"
              tabindex=${this._activeTab === 'tab2' ? '0' : '-1'}
              class="tab-btn ${this._activeTab === 'tab2' ? 'active' : ''}"
              @click=${() => (this._activeTab = 'tab2')}
              @keydown=${(e) => {
                if (e.key === 'ArrowLeft') this._activeTab = 'tab1'
              }}
            >
              Rendimentos &amp; Dividendos
            </button>
          </div>

          <div
            id="tab-panel-1"
            role="tabpanel"
            aria-labelledby="tab-btn-1"
            class="tab-panel"
            ?hidden=${this._activeTab !== 'tab1'}
          >
            <p style="margin: 0;">
              O Fundo FZL11 detém participação majoritária em ativos imobiliários triple A com contratos atípicos de longo prazo.
            </p>
          </div>

          <div
            id="tab-panel-2"
            role="tabpanel"
            aria-labelledby="tab-btn-2"
            class="tab-panel"
            ?hidden=${this._activeTab !== 'tab2'}
          >
            <p style="margin: 0;">
              Distribuição mensal média de R$ 0,85 por cota, com isenção de imposto de renda para pessoas físicas (Lei 11.033).
            </p>
          </div>

          <!-- Acordeon Acessível -->
          <h3 style="margin-top: 24px;">Padrão Expansível Acessível (aria-expanded &amp; aria-controls)</h3>
          <div>
            <button
              type="button"
              id="accordion-trigger-1"
              aria-expanded=${this._accordionOpen ? 'true' : 'false'}
              aria-controls="accordion-panel-1"
              class="accordion-header"
              @click=${() => (this._accordionOpen = !this._accordionOpen)}
            >
              <span>Regras de Tributação &amp; Amortização</span>
              <span aria-hidden="true">${this._accordionOpen ? '▲' : '▼'}</span>
            </button>

            <div
              id="accordion-panel-1"
              role="region"
              aria-labelledby="accordion-trigger-1"
              class="accordion-content"
              ?hidden=${!this._accordionOpen}
            >
              <p style="margin: 0; font-size: 0.9rem;">
                Os rendimentos de fundos imobiliários negociados exclusivamente em bolsa com no mínimo 100 cotistas são isentos de IR.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. ARIA HIDDEN & UNIQUE IDS -->
      <section aria-labelledby="ariahidden-test-section">
        <h2 id="ariahidden-test-section">
          <span aria-hidden="true">3️⃣</span> Elementos Ocultos Seguros (aria-hidden) &amp; Integridade de IDs
        </h2>

        ${renderArcInstruction({
          helperName: 'ARIA hidden & IDs',
          description:
            'Garante que elementos com aria-hidden="true" não contenham itens focáveis e que todos os identificadores (IDs) utilizados em referências ARIA sejam estritamente únicos na página.',
          targetElements: '[aria-hidden="true"], [id]',
          howToRun: 'Execute os helpers "ARIA hidden" e "IDs" no ARC Toolkit para verificar ausência de IDs duplicados.',
        })}

        <div class="test-surface">
          <p>
            O ícone a seguir é puramente decorativo e utiliza <code>aria-hidden="true"</code>:
            <span aria-hidden="true" style="font-size: 1.4rem; vertical-align: middle; margin: 0 4px;">🛡️</span>
            Enquanto o texto ao lado transmite a mensagem completa para tecnologias assistivas.
          </p>
        </div>
      </section>
    `
  }
}

customElements.define('a11y-aria-live-view', A11yAriaLiveView)
