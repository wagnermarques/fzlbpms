import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin } from '@fzl/core';
import { DEFAULT_STUN_SERVER, FzlSignalingAdapter, FzlSignalingMode } from './webrtc.types';
import { FzlWebRtcController } from '../../controllers/webrtc.controller';

export * from './webrtc.types';

/**
 * Componente dedicado a Canal de Dados P2P via WebRTC `RTCDataChannel` (`fzl-webrtc-data-channel`).
 *
 * Permite trocar mensagens de texto criptografadas ponta a ponta (DTLS), pacotes JSON estruturados
 * e arquivos em chunks com barra de progresso, sem precisar acessar câmera ou microfone.
 *
 * @customElement fzl-webrtc-data-channel
 * @tag fzl-webrtc-data-channel
 *
 * @attr {'broadcast' | 'manual' | 'websocket' | 'custom'} [signaling-mode='broadcast'] - Modo de sinalização
 * @attr {string} [signaling-url=''] - URL WebSocket de sinalização
 * @attr {string} [room-id='dados-fzl'] - Identificador da sala P2P
 * @attr {string} [display-name='Par'] - Nome exibido nas mensagens
 * @attr {string} [ice-servers='stun:stun.l.google.com:19302'] - Servidores STUN/TURN
 *
 * @fires {CustomEvent} fzl-webrtc-peer-connected - Canal de dados P2P conectado
 * @fires {CustomEvent} fzl-webrtc-peer-disconnected - Canal de dados P2P fechado
 * @fires {CustomEvent} fzl-webrtc-message - Mensagem textual recebida/enviada
 * @fires {CustomEvent} fzl-webrtc-data - Payload JSON estruturado recebido
 * @fires {CustomEvent} fzl-webrtc-file-received - Arquivo P2P montado e pronto para download
 * @fires {CustomEvent} fzl-webrtc-error - Erro de sinalização ou canal de dados
 *
 * @csspart container - Contêiner raiz do componente
 * @csspart log - Histórico de mensagens do canal de dados
 */
export class FzlWebRtcDataChannel extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: block;
        font-family: var(--_fzl-font-family, system-ui, sans-serif);
        color: var(--_fzl-color-text, #0f172a);
        box-sizing: border-box;
      }
      *, *::before, *::after {
        box-sizing: inherit;
      }
      .panel {
        border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
        border-radius: var(--_fzl-radius-lg, 12px);
        background: var(--md-sys-color-surface, #ffffff);
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .header-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: flex-end;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 140px;
      }
      label {
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--md-sys-color-on-surface-variant, #475569);
      }
      select,
      input[type='text'],
      input[type='url'],
      textarea {
        padding: 7px 10px;
        border-radius: 8px;
        border: 1px solid var(--md-sys-color-outline, #94a3b8);
        font: inherit;
        font-size: 0.85rem;
        background: var(--md-sys-color-surface, #ffffff);
        color: inherit;
      }
      .badge {
        margin-left: auto;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 700;
        background: #e2e8f0;
        color: #334155;
      }
      .badge.open {
        background: #dcfce7;
        color: #166534;
      }
      .manual-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 10px;
        padding: 12px;
        background: #f8fafc;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
      }
      .manual-box {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .manual-box textarea {
        min-height: 54px;
        font-family: monospace;
        font-size: 0.75rem;
      }
      .log {
        min-height: 120px;
        max-height: 220px;
        overflow-y: auto;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .msg {
        font-size: 0.85rem;
        padding: 6px 10px;
        border-radius: 8px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        align-self: flex-start;
      }
      .msg.self {
        background: #e0f2f1;
        border-color: #b2dfdb;
        color: #004d40;
        align-self: flex-end;
      }
      .compose {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .compose input[type='text'] {
        flex: 1;
        min-width: 180px;
      }
      .file-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .file-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        background: #f1f5f9;
        font-size: 0.84rem;
      }
      button {
        padding: 8px 14px;
        border-radius: 8px;
        border: 1px solid transparent;
        font: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
      }
      .btn-primary {
        background: #006a6a;
        color: #ffffff;
      }
      .btn-secondary {
        background: transparent;
        border-color: #006a6a;
        color: #006a6a;
      }
      .btn-danger {
        background: #dc2626;
        color: #ffffff;
      }
      .error {
        padding: 8px 12px;
        border-radius: 8px;
        background: #fef2f2;
        color: #991b1b;
        font-size: 0.84rem;
      }
    `,
  ];

  @property({ type: String, attribute: 'signaling-mode', reflect: true })
  signalingMode: FzlSignalingMode = 'broadcast';

  @property({ type: String, attribute: 'signaling-url' })
  signalingUrl = '';

  @property({ type: String, attribute: 'room-id', reflect: true })
  roomId = 'dados-fzl';

  @property({ type: String, attribute: 'display-name' })
  displayName = 'Par';

  @property({ type: String, attribute: 'ice-servers' })
  iceServers = DEFAULT_STUN_SERVER;

  @property({ attribute: false })
  signalingAdapter: FzlSignalingAdapter | null = null;

  @state() private _messageText = '';
  @state() private _manualOfferOut = '';
  @state() private _manualOfferIn = '';
  @state() private _manualAnswerOut = '';
  @state() private _manualAnswerIn = '';
  @state() private _uiError = '';

  controller = new FzlWebRtcController(this, {
    iceServers: this.iceServers,
    enableDataChannel: true,
  });

  override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('iceServers')) {
      this.controller.setIceServers(this.iceServers);
    }
  }

  async connectChannel(): Promise<void> {
    this._uiError = '';
    try {
      this.controller.setIceServers(this.iceServers);
      if (this.signalingMode === 'custom' && this.signalingAdapter) {
        await this.controller.connectWithAdapter(this.signalingAdapter, this.roomId);
      } else if (this.signalingMode === 'websocket') {
        await this.controller.connectWebSocket(this.signalingUrl, this.roomId);
      } else if (this.signalingMode === 'broadcast') {
        await this.controller.connectBroadcast(this.roomId);
      } else {
        this._manualOfferOut = await this.controller.createServerlessOffer({ dataChannel: true });
      }
    } catch (err) {
      this._uiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _acceptOffer(): Promise<void> {
    this._uiError = '';
    try {
      this._manualAnswerOut = await this.controller.acceptServerlessOffer(this._manualOfferIn);
    } catch (err) {
      this._uiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _acceptAnswer(): Promise<void> {
    this._uiError = '';
    try {
      await this.controller.acceptServerlessAnswer(this._manualAnswerIn);
    } catch (err) {
      this._uiError = err instanceof Error ? err.message : String(err);
    }
  }

  private _sendMessage(e: Event): void {
    e.preventDefault();
    if (!this._messageText.trim()) return;
    this._uiError = '';
    try {
      this.controller.sendText(this._messageText, this.displayName || 'Par');
      this._messageText = '';
    } catch (err) {
      this._uiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _handleFileChange(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this._uiError = '';
    try {
      await this.controller.sendFile(file);
    } catch (err) {
      this._uiError = err instanceof Error ? err.message : String(err);
    } finally {
      input.value = '';
    }
  }

  override render() {
    const open = this.controller.dataChannelOpen;
    const isManual = this.signalingMode === 'manual';

    return html`
      <div class="panel" part="container">
        <div class="header-bar">
          <div class="field">
            <label for="dc-sig-mode">Sinalização</label>
            <select
              id="dc-sig-mode"
              .value=${this.signalingMode}
              @change=${(e: Event) => (this.signalingMode = (e.target as HTMLSelectElement).value as FzlSignalingMode)}
            >
              <option value="broadcast">Abas do Navegador (BroadcastChannel)</option>
              <option value="manual">Convite Serverless (Copiar/Colar SDP)</option>
              <option value="websocket">Servidor WebSocket (wss://)</option>
              ${this.signalingAdapter ? html`<option value="custom">Adaptador Customizado</option>` : nothing}
            </select>
          </div>

          ${!isManual
            ? html`
                <div class="field">
                  <label for="dc-room-id">Sala P2P</label>
                  <input
                    id="dc-room-id"
                    type="text"
                    .value=${this.roomId}
                    @input=${(e: Event) => (this.roomId = (e.target as HTMLInputElement).value)}
                  />
                </div>
              `
            : nothing}

          ${this.signalingMode === 'websocket'
            ? html`
                <div class="field" style="flex: 1;">
                  <label for="dc-ws-url">URL WebSocket</label>
                  <input
                    id="dc-ws-url"
                    type="url"
                    placeholder="wss://seu-servidor.exemplo/ws"
                    .value=${this.signalingUrl}
                    @input=${(e: Event) => (this.signalingUrl = (e.target as HTMLInputElement).value)}
                  />
                </div>
              `
            : nothing}

          ${!isManual
            ? html`
                <button type="button" class="btn-primary" @click=${() => void this.connectChannel()}>
                  Conectar Canal P2P
                </button>
              `
            : nothing}

          <button type="button" class="btn-danger" @click=${() => void this.controller.hangup()}>
            Fechar
          </button>

          <span class="badge ${open ? 'open' : ''}" role="status">
            ${open ? 'Canal P2P Aberto' : 'Desconectado'}
          </span>
        </div>

        ${isManual
          ? html`
              <div class="manual-grid">
                <div class="manual-box">
                  <button type="button" class="btn-primary" @click=${() => void this.connectChannel()}>
                    1. Gerar Oferta Dados
                  </button>
                  <textarea readonly placeholder="Oferta gerada..." .value=${this._manualOfferOut}></textarea>
                </div>
                <div class="manual-box">
                  <textarea
                    placeholder="Cole a oferta recebida..."
                    .value=${this._manualOfferIn}
                    @input=${(e: Event) => (this._manualOfferIn = (e.target as HTMLTextAreaElement).value)}
                  ></textarea>
                  <button type="button" class="btn-secondary" @click=${() => void this._acceptOffer()}>
                    2. Gerar Resposta
                  </button>
                  <textarea readonly placeholder="Resposta gerada..." .value=${this._manualAnswerOut}></textarea>
                </div>
                <div class="manual-box">
                  <textarea
                    placeholder="Cole a resposta do par..."
                    .value=${this._manualAnswerIn}
                    @input=${(e: Event) => (this._manualAnswerIn = (e.target as HTMLTextAreaElement).value)}
                  ></textarea>
                  <button type="button" class="btn-primary" @click=${() => void this._acceptAnswer()}>
                    3. Abrir Canal P2P
                  </button>
                </div>
              </div>
            `
          : nothing}

        <div class="log" part="log" role="log" aria-label="Mensagens P2P">
          ${this.controller.messages.length === 0
            ? html`<span style="font-size: 0.84rem; color: #64748b;">Nenhuma mensagem trocada ainda.</span>`
            : this.controller.messages.map(
                (m) => html`<div class="msg ${m.self ? 'self' : ''}"><strong>${m.senderName}:</strong> ${m.text}</div>`,
              )}
        </div>

        <form class="compose" @submit=${this._sendMessage}>
          <input
            type="text"
            placeholder="Digite uma mensagem via RTCDataChannel..."
            aria-label="Mensagem P2P"
            .value=${this._messageText}
            @input=${(e: Event) => (this._messageText = (e.target as HTMLInputElement).value)}
          />
          <button type="submit" class="btn-primary" ?disabled=${!open}>Enviar Texto</button>
          <label class="btn-secondary" style="display: inline-flex; align-items: center; cursor: pointer; padding: 8px 12px; border: 1px solid #006a6a; border-radius: 8px;">
            📎 Enviar Arquivo
            <input
              type="file"
              style="display: none;"
              ?disabled=${!open}
              @change=${(e: Event) => void this._handleFileChange(e)}
            />
          </label>
        </form>

        ${this.controller.fileTransfers.length > 0
          ? html`
              <div class="file-list">
                ${this.controller.fileTransfers.map(
                  (f) => html`
                    <div class="file-item">
                      <span>
                        ${f.direction === 'incoming' ? '📥' : '📤'} <strong>${f.name}</strong>
                        (${Math.max(1, Math.round(f.size / 1024))} KB) — ${f.progress}%
                      </span>
                      ${f.completed && f.url
                        ? html`<a href=${f.url} download=${f.name} style="color: #0284c7; font-weight: 600;">Baixar</a>`
                        : nothing}
                    </div>
                  `,
                )}
              </div>
            `
          : nothing}

        ${this._uiError ? html`<div class="error" role="alert">${this._uiError}</div>` : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-webrtc-data-channel': FzlWebRtcDataChannel;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-webrtc-data-channel')) {
  customElements.define('fzl-webrtc-data-channel', FzlWebRtcDataChannel);
}
