import { LitElement, html, css } from 'lit'
import { a11ySharedStyles, renderArcInstruction, renderCitation } from './a11y-common.js'

export class A11yFormsMediaView extends LitElement {
  static properties = {
    _formStatus: { state: true },
    _formError: { state: true },
  }

  static styles = [
    a11ySharedStyles,
    css`
      .form-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin: 16px 0;
      }

      @media (max-width: 640px) {
        .form-grid {
          grid-template-columns: 1fr;
        }
      }

      .form-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      label {
        font-weight: 600;
        font-size: 0.9rem;
        color: #1e293b;
      }

      .required-indicator {
        color: #b91c1c;
        font-weight: bold;
      }

      input[type='text'],
      input[type='email'],
      input[type='tel'],
      select,
      textarea {
        padding: 9px 12px;
        border-radius: 6px;
        border: 1px solid #94a3b8;
        font-size: 0.95rem;
        background: #ffffff;
        color: #0f172a;
        box-sizing: border-box;
      }

      input:focus-visible,
      select:focus-visible,
      textarea:focus-visible {
        outline: 3px solid #006a6a;
        outline-offset: 1px;
        border-color: #006a6a;
      }

      input[aria-invalid='true'] {
        border-color: #dc2626;
        background: #fff5f5;
      }

      .error-hint {
        color: #b91c1c;
        font-size: 0.82rem;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 4px;
      }

      fieldset {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 12px 16px;
        margin: 16px 0;
        background: #fdfdfd;
      }

      legend {
        font-weight: 700;
        font-size: 0.9rem;
        color: #0f172a;
        padding: 0 6px;
      }

      .radio-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 8px;
      }

      .radio-item {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        cursor: pointer;
      }

      .image-gallery {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 16px;
        margin: 16px 0;
      }

      .gallery-item {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 12px;
        background: #ffffff;
        text-align: center;
      }

      .gallery-item figure {
        margin: 0;
      }

      .gallery-item figcaption {
        font-size: 0.82rem;
        color: #475569;
        margin-top: 8px;
        line-height: 1.4;
      }

      .bg-image-sample {
        background-color: #004d40;
        background-image: radial-gradient(#006a6a 1px, transparent 1px);
        background-size: 16px 16px;
        color: #ffffff;
        padding: 24px;
        border-radius: 8px;
        margin: 16px 0;
      }

      .media-player-box {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 16px;
        background: #f8fafc;
        margin: 16px 0;
      }
    `,
  ]

  constructor() {
    super()
    this._formStatus = ''
    this._formError = true
  }

  _toggleValidationError() {
    this._formError = !this._formError
  }

  _handleSubmit(e) {
    e.preventDefault()
    this._formStatus = 'Cadastro validado e submetido com sucesso!'
  }

  render() {
    return html`
      <header class="page-header">
        <h1>Testes de Formulários &amp; Mídia Acessíveis</h1>
        <p class="subtitle">
          Superfície de testes para os módulos <strong>Forms</strong> e <strong>Media</strong> do ARC Toolkit: Forms, Labels,
          Fieldsets, Error Validation, Images (alt/decorative), Background Images e Rich Media.
        </p>

        <div class="standards-badge-group">
          <span class="standard-tag">WCAG 1.1.1 (Non-text Content) — A</span>
          <span class="standard-tag">WCAG 1.2.1 &amp; 1.2.2 (Captions &amp; Transcripts) — A</span>
          <span class="standard-tag">WCAG 1.3.5 (Identify Input Purpose) — AA</span>
          <span class="standard-tag">WCAG 3.3.1 (Error Identification) — A</span>
          <span class="standard-tag">WCAG 3.3.2 (Labels or Instructions) — A</span>
          <span class="standard-tag">WCAG 4.1.2 (Name, Role, Value) — A</span>
        </div>
      </header>

      <!-- 1. FORMS & INPUT CONTROLS -->
      <section aria-labelledby="forms-test-section">
        <h2 id="forms-test-section">
          <span aria-hidden="true">1️⃣</span> Formulários, Rótulos Explícitos &amp; Validação
        </h2>

        ${renderArcInstruction({
          helperName: 'Forms',
          description:
            'Verifica se todos os campos interativos possuem um rótulo textual explicitamente associado (label for="id"), se grupos utilizam fieldset/legend, e se erros são vinculados via aria-describedby e aria-invalid.',
          targetElements: 'form, label[for], input, select, textarea, fieldset, legend, [aria-invalid]',
          howToRun: 'No ARC Toolkit, clique no botão "Forms" para ver a lista de campos e verificar ausência de campos órfãos ou sem rótulo.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '3.3.2 Labels or Instructions',
          level: 'Nível A',
          quote: 'Labels or instructions are provided when content requires user input.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '3.3.1 Error Identification',
          level: 'Nível A',
          quote:
            'If an input error is automatically detected, the item that is in error is identified and the error is described to the user in text.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/error-identification',
        })}

        <div class="test-surface">
          <form @submit=${this._handleSubmit} aria-labelledby="form-cad-title" novalidate>
            <h3 id="form-cad-title" style="margin-top: 0;">Cadastro de Investidor Qualificado (Formulário Acessível)</h3>

            <div class="form-grid">
              <!-- Campo Nome com Autocomplete -->
              <div class="form-group">
                <label for="investor-name">
                  Nome Completo <span class="required-indicator" aria-hidden="true">*</span>
                  <span class="sr-only" style="position: absolute; left: -9999px;">(obrigatório)</span>
                </label>
                <input
                  type="text"
                  id="investor-name"
                  name="name"
                  autocomplete="name"
                  aria-required="true"
                  placeholder="Ex: Maria Aparecida da Silva"
                />
              </div>

              <!-- Campo Email com Validação e aria-describedby -->
              <div class="form-group">
                <label for="investor-email">
                  E-mail Corporativo <span class="required-indicator" aria-hidden="true">*</span>
                  <span class="sr-only" style="position: absolute; left: -9999px;">(obrigatório)</span>
                </label>
                <input
                  type="email"
                  id="investor-email"
                  name="email"
                  autocomplete="email"
                  aria-required="true"
                  aria-invalid=${this._formError ? 'true' : 'false'}
                  aria-describedby="email-hint ${this._formError ? 'email-error' : ''}"
                  value=${this._formError ? 'email-invalido@' : 'contato@fzlcapital.com.br'}
                />
                <span id="email-hint" style="font-size: 0.8rem; color: #64748b;">
                  Utilizado para envio do informe de rendimentos e confirmação de cota.
                </span>
                ${this._formError
                  ? html`
                      <div id="email-error" class="error-hint" role="alert">
                        <span aria-hidden="true">⚠️</span> Erro: Informe um endereço de e-mail válido com domínio (ex:
                        usuario@empresa.com.br).
                      </div>
                    `
                  : ''}
              </div>
            </div>

            <!-- Fieldset e Legend para Seleção de Perfil -->
            <fieldset>
              <legend>Perfil de Alocação de Recursos (CVM Resolução 30)</legend>
              <div class="radio-group" role="radiogroup">
                <label class="radio-item">
                  <input type="radio" name="profile" value="conservador" checked />
                  <span><strong>Conservador:</strong> Foco em preservação de capital e liquidez diária.</span>
                </label>
                <label class="radio-item">
                  <input type="radio" name="profile" value="moderado" />
                  <span><strong>Moderado:</strong> Alocação mista em fundos imobiliários e renda fixa.</span>
                </label>
                <label class="radio-item">
                  <input type="radio" name="profile" value="arrojado" />
                  <span><strong>Arrojado:</strong> Participação em fundos de ações, venture capital e infraestrutura.</span>
                </label>
              </div>
            </fieldset>

            <div style="display: flex; gap: 12px; align-items: center; margin-top: 16px;">
              <button type="submit" class="action-btn action-btn-primary">
                Confirmar Cadastro
              </button>
              <button type="button" class="action-btn action-btn-outline" @click=${this._toggleValidationError}>
                Alternar Estado de Erro de Validação
              </button>
            </div>

            ${this._formStatus
              ? html`
                  <div role="status" style="margin-top: 14px; padding: 10px; background: #e0f2f1; color: #004d40; border-radius: 6px;">
                    ${this._formStatus}
                  </div>
                `
              : ''}
          </form>
        </div>
      </section>

      <!-- 2. IMAGES & NON-TEXT CONTENT -->
      <section aria-labelledby="images-test-section">
        <h2 id="images-test-section">
          <span aria-hidden="true">2️⃣</span> Imagens, Gráficos SVG &amp; Conteúdo Não-Textual
        </h2>

        ${renderArcInstruction({
          helperName: 'Images',
          description:
            'Avalia se imagens informativas possuem texto alternativo conciso e significativo, se imagens puramente decorativas utilizam alt="" e aria-hidden="true", e se SVGs contêm title e role="img".',
          targetElements: 'img[alt], svg[role="img"], figure, figcaption',
          howToRun: 'Execute o helper "Images" no ARC Toolkit para auditar todos os nós gráficos da página.',
        })}

        ${renderCitation({
          standard: 'W3C WCAG 2.2',
          criterion: '1.1.1 Non-text Content',
          level: 'Nível A',
          quote:
            'All non-text content that is presented to the user has a text alternative that serves the equivalent purpose.',
          link: 'https://www.w3.org/WAI/WCAG22/Understanding/non-text-content',
        })}

        <div class="test-surface image-gallery">
          <!-- Imagem 1: Informativa com alt descritivo -->
          <div class="gallery-item">
            <figure>
              <svg role="img" aria-labelledby="svg-chart-title svg-chart-desc" viewBox="0 0 100 80" width="120" height="96" style="margin: 0 auto; display: block;">
                <title id="svg-chart-title">Gráfico de Rentabilidade FZL Capital</title>
                <desc id="svg-chart-desc">Gráfico de barras mostrando valorização constante de 2% a cada trimestre do ano corrente.</desc>
                <rect x="10" y="50" width="16" height="30" fill="#0284c7" rx="2" />
                <rect x="35" y="38" width="16" height="42" fill="#0284c7" rx="2" />
                <rect x="60" y="24" width="16" height="56" fill="#006a6a" rx="2" />
                <rect x="85" y="10" width="16" height="70" fill="#006a6a" rx="2" />
              </svg>
              <figcaption>
                <strong>SVG Semântico (role="img"):</strong> Contém <code>&lt;title&gt;</code> e <code>&lt;desc&gt;</code> indexados pelo leitor de tela.
              </figcaption>
            </figure>
          </div>

          <!-- Imagem 2: Decorativa com alt="" -->
          <div class="gallery-item">
            <figure>
              <div style="font-size: 40px; padding: 12px 0;" aria-hidden="true">
                📈
              </div>
              <figcaption>
                <strong>Ícone Decorativo:</strong> Protegido com <code>aria-hidden="true"</code> para não poluir a leitura de usuários cegos.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <!-- 3. BACKGROUND IMAGES & RICH MEDIA -->
      <section aria-labelledby="media-test-section">
        <h2 id="media-test-section">
          <span aria-hidden="true">3️⃣</span> Imagens de Fundo &amp; Mídia Rica (Áudio/Vídeo com Transcrição)
        </h2>

        ${renderArcInstruction({
          helperName: 'Background images & Rich Media',
          description:
            'Garante que imagens de fundo em CSS não contenham texto crítico sem equivalente em DOM e que conteúdos em áudio e vídeo possuam transcrições textuais sincronizadas.',
          targetElements: '[style*="background-image"], audio, video, track',
          howToRun: 'Execute os helpers "Background images" e "Rich Media" do ARC Toolkit.',
        })}

        <div class="test-surface">
          <!-- Background Image com Texto Semântico sobreposto -->
          <div class="bg-image-sample">
            <h3 style="margin-top: 0; color: #ffffff;">Fundo Imobiliário Estruturado — Relatório Trimestral</h3>
            <p style="color: #e0f2f1; margin: 0;">
              O padrão de fundo em degradê com textura utiliza CSS puro (<code>background-image: radial-gradient</code>),
              preservando o texto em elemento HTML real acessível e com alto contraste superior a 7:1 (WCAG AAA).
            </p>
          </div>

          <!-- Mídia com Transcrição Acessível -->
          <div class="media-player-box">
            <h3 style="margin-top: 0;">Gravação da Assembleia Geral de Cotistas (Áudio com Transcrição)</h3>
            <p style="font-size: 0.88rem; color: #64748b;">
              Demonstração de reprodutor de áudio acessível acompanhado de transcrição textual integral (WCAG 1.2.1):
            </p>

            <audio controls style="width: 100%; margin: 8px 0;" aria-label="Áudio da Assembleia de Cotistas FZL">
              <source src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" type="audio/wav" />
              Seu navegador não suporta o elemento de áudio nativo.
            </audio>

            <details style="margin-top: 12px; background: #ffffff; padding: 12px; border-radius: 6px; border: 1px solid #cbd5e1;">
              <summary style="font-weight: 600; cursor: pointer; color: #006a6a;">
                Abrir Transcrição Textual Completa da Assembleia
              </summary>
              <div style="margin-top: 8px; font-size: 0.88rem; line-height: 1.6; color: #334155;">
                <p><strong>[00:00:01] Presidente da Mesa:</strong> Declaro aberta a assembleia geral extraordinária do fundo FZL11.</p>
                <p><strong>[00:00:15] Diretor de Relações com Investidores:</strong> Apresentamos a proposta de aquisição do ativo logístico em Cajamar/SP.</p>
                <p><strong>[00:00:45] Cotista Representante:</strong> Votação aprovada por 98,7% do quórum presente.</p>
              </div>
            </details>
          </div>
        </div>
      </section>
    `
  }
}

customElements.define('a11y-forms-media-view', A11yFormsMediaView)
