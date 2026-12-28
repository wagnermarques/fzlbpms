import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin } from '@fzl/core';
import {
  DEFAULT_STUN_SERVER,
  FzlSignalingAdapter,
  FzlSignalingMode,
  isScreenShareSupported,
} from './webrtc.types';
import { FzlWebRtcController } from '../../controllers/webrtc.controller';

export * from './webrtc.types';

/**
 * Componente completo de Chamada Áudio/Vídeo, Compartilhamento de Tela e Chat P2P WebRTC (`fzl-webrtc-call`).
 *
 * Suporta sinalização plugável (`broadcast` entre abas, `manual` 100% serverless por código/link,
 * `websocket` para backend de salas ou `custom` via `signalingAdapter`).
 *
 * @customElement fzl-webrtc-call
 * @tag fzl-webrtc-call
 *
 * @attr {'broadcast' | 'manual' | 'websocket' | 'custom'} [signaling-mode='broadcast'] - Modo de sinalização P2P
 * @attr {string} [signaling-url=''] - URL WebSocket (quando signaling-mode='websocket')
 * @attr {string} [room-id='sala-fzl'] - Identificador da sala
 * @attr {string} [display-name='Participante'] - Nome exibido no chat e badges
 * @attr {string} [ice-servers='stun:stun.l.google.com:19302'] - Servidores STUN/TURN
 * @attr {boolean} [audio-only=false] - Opera apenas com áudio sem ativar câmera
 * @attr {boolean} [enable-screen-share=true] - Habilita compartilhamento de tela
 * @attr {boolean} [enable-chat=true] - Habilita painel lateral/inferior de chat P2P via DataChannel
 *
 * @fires {CustomEvent<{ roomId: string; mode: string }>} fzl-webrtc-call-start - Chamada iniciada
 * @fires {CustomEvent<{ roomId: string; reason: string }>} fzl-webrtc-call-end - Chamada encerrada
 * @fires {CustomEvent<{ peerId: string | null; roomId: string }>} fzl-webrtc-peer-connected - Par remoto conectado
 * @fires {CustomEvent<{ peerId: string | null; reason: string }>} fzl-webrtc-peer-disconnected - Par remoto desconectado
 * @fires {CustomEvent} fzl-webrtc-message - Mensagem de chat recebida ou enviada
 * @fires {CustomEvent} fzl-webrtc-error - Erro de conexão ou mídia
 *
 * @csspart container - Contêiner raiz do widget de chamada
 * @csspart stage - Palco de vídeo remoto e PiP local
 * @csspart toolbar - Barra de controles de mídia e chamada
 */
export class FzlWebRtcCall extends FzlWidgetMixin(LitElement) {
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
      .call-shell {
        border: 1px solid var(--md-sys-color-outline-variant, #cbd5e1);
        border-radius: var(--_fzl-radius-lg, 12px);
        background: var(--md-sys-color-surface, #ffffff);
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .top-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: flex-end;
        padding: 12px 16px;
        background: var(--md-sys-color-surface-container-low, #f8fafc);
        border-bottom: 1px solid var(--md-sys-color-outline-variant, #e2e8f0);
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 140px;
      }
      label {
        font-size: 0.75rem;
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
      .status-pill {
        margin-left: auto;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 700;
        background: #e2e8f0;
        color: #334155;
      }
      .status-pill.connected {
        background: #dcfce7;
        color: #166534;
      }
      .status-pill.connecting {
        background: #fef9c3;
        color: #854d0e;
      }
      .status-pill.failed {
        background: #fee2e2;
        color: #991b1b;
      }
      .manual-panel {
        padding: 14px 16px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
        gap: 12px;
      }
      .manual-step {
        display: flex;
        flex-direction: column;
        gap: 6px;
        background: #ffffff;
        padding: 10px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
      }
      .manual-step textarea {
        min-height: 60px;
        font-family: monospace;
        font-size: 0.75rem;
        resize: vertical;
      }
      .stage {
        position: relative;
        background: #0f172a;
        min-height: 300px;
        aspect-ratio: 16 / 9;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #cbd5e1;
      }
      video.remote-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .pip-local {
        position: absolute;
        right: 12px;
        bottom: 12px;
        width: 160px;
        max-width: 34%;
        aspect-ratio: 16 / 9;
        background: #1e293b;
        border: 2px solid rgba(255, 255, 255, 0.7);
        border-radius: 8px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
      }
      video.local-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scaleX(-1);
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        padding: 12px 16px;
        background: #1e293b;
        color: #ffffff;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 8px 13px;
        border-radius: 8px;
        border: 1px solid transparent;
        font: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
      }
      button:focus-visible,
      select:focus-visible,
      input:focus-visible,
      textarea:focus-visible {
        outline: 2px solid #38bdf8;
        outline-offset: 2px;
      }
      .btn-primary {
        background: #006a6a;
        color: #ffffff;
      }
      .btn-tool {
        background: #334155;
        color: #f8fafc;
      }
      .btn-tool.off {
        background: #991b1b;
        color: #ffffff;
      }
      .btn-tool.active {
        background: #0284c7;
        color: #ffffff;
      }
      .btn-danger {
        background: #dc2626;
        color: #ffffff;
      }
      .chat-drawer {
        border-top: 1px solid #cbd5e1;
        padding: 12px 16px;
        background: var(--md-sys-color-surface, #ffffff);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .chat-log {
        max-height: 160px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .chat-item {
        font-size: 0.85rem;
        padding: 6px 10px;
        border-radius: 8px;
        background: #f1f5f9;
        align-self: flex-start;
        max-width: 85%;
      }
      .chat-item.self {
        background: #e0f2f1;
        color: #004d40;
        align-self: flex-end;
      }
      .chat-form {
        display: flex;
        gap: 8px;
      }
      .chat-form input {
        flex: 1;
      }
      .error-bar {
        padding: 8px 14px;
        background: #fef2f2;
        color: #991b1b;
        border-top: 1px solid #fecaca;
        font-size: 0.84rem;
      }
    `,
  ];

  @property({ type: String, attribute: 'signaling-mode', reflect: true })
  signalingMode: FzlSignalingMode = 'broadcast';

  @property({ type: String, attribute: 'signaling-url' })
  signalingUrl = '';

  @property({ type: String, attribute: 'room-id', reflect: true })
  roomId = 'sala-fzl';

  @property({ type: String, attribute: 'display-name' })
  displayName = 'Participante';

  @property({ type: String, attribute: 'ice-servers' })
  iceServers = DEFAULT_STUN_SERVER;

  @property({ type: Boolean, attribute: 'audio-only', reflect: true })
  audioOnly = false;

  @property({ type: Boolean, attribute: 'enable-screen-share', reflect: true })
  enableScreenShare = true;

  @property({ type: Boolean, attribute: 'enable-chat', reflect: true })
  enableChat = true;

  @property({ type: Boolean, attribute: 'hide-signaling-picker', reflect: true })
  hideSignalingPicker = false;

  @property({ attribute: false })
  signalingAdapter: FzlSignalingAdapter | null = null;

  @state() private _chatOpen = false;
  @state() private _chatInput = '';
  @state() private _manualOfferOut = '';
  @state() private _manualOfferIn = '';
  @state() private _manualAnswerOut = '';
  @state() private _manualAnswerIn = '';
  @state() private _copiedLabel = '';
  @state() private _localUiError = '';

  @query('video.remote-video') private _remoteVideoEl?: HTMLVideoElement;
  @query('video.local-video') private _localVideoEl?: HTMLVideoElement;

  controller = new FzlWebRtcController(this, { iceServers: this.iceServers });

  override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('iceServers')) {
      this.controller.setIceServers(this.iceServers);
    }
    this._syncVideoElement(this._remoteVideoEl, this.controller.remoteStream);
    this._syncVideoElement(this._localVideoEl, this.controller.localStream);
  }

  private _syncVideoElement(el: HTMLVideoElement | undefined, stream: MediaStream | null): void {
    if (!el || !('srcObject' in el)) return;
    if (el.srcObject !== stream) {
      try {
        el.srcObject = stream;
      } catch {
        // Ignora caso o ambiente de teste bloqueie atribuição de srcObject.
      }
    }
  }

  async joinCall(): Promise<void> {
    this._localUiError = '';
    try {
      this.controller.setIceServers(this.iceServers);
      try {
        await this.controller.startLocalMedia({ audio: true, video: !this.audioOnly });
      } catch {
        // Permite conectar somente com DataChannel caso câmera/microfone não estejam disponíveis.
      }

      if (this.signalingMode === 'custom' && this.signalingAdapter) {
        await this.controller.connectWithAdapter(this.signalingAdapter, this.roomId);
      } else if (this.signalingMode === 'websocket') {
        await this.controller.connectWebSocket(this.signalingUrl, this.roomId);
      } else if (this.signalingMode === 'broadcast') {
        await this.controller.connectBroadcast(this.roomId);
      } else if (this.signalingMode === 'manual') {
        await this._createManualOffer();
      }
    } catch (err) {
      this._localUiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _createManualOffer(): Promise<void> {
    this._localUiError = '';
    try {
      this._manualOfferOut = await this.controller.createServerlessOffer({
        audio: true,
        video: !this.audioOnly,
        dataChannel: this.enableChat,
      });
    } catch (err) {
      this._localUiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _acceptManualOffer(): Promise<void> {
    this._localUiError = '';
    try {
      this._manualAnswerOut = await this.controller.acceptServerlessOffer(this._manualOfferIn, {
        audio: true,
        video: !this.audioOnly,
      });
    } catch (err) {
      this._localUiError = err instanceof Error ? err.message : String(err);
    }
  }

  private async _acceptManualAnswer(): Promise<void> {
    this._localUiError = '';
    try {
      await this.controller.acceptServerlessAnswer(this._manualAnswerIn);
    } catch (err) {
      this._localUiError = err instanceof Error ? err.message : String(err);
    }
  }

  private _copyText(value: string, label: string): void {
    if (!value || !navigator?.clipboard?.writeText) return;
    void navigator.clipboard.writeText(value).then(() => {
      this._copiedLabel = label;
      setTimeout(() => {
        this._copiedLabel = '';
      }, 2000);
    });
  }

  private _sendChat(e: Event): void {
    e.preventDefault();
    const text = this._chatInput.trim();
    if (!text) return;
    try {
      this.controller.sendText(text, this.displayName || 'Participante');
      this._chatInput = '';
    } catch (err) {
      this._localUiError = err instanceof Error ? err.message : String(err);
    }
  }

  private _stateLabel(): string {
    switch (this.controller.connectionState) {
      case 'connected':
        return 'Conectado';
      case 'connecting':
        return 'Conectando…';
      case 'failed':
        return 'Falhou';
      case 'disconnected':
        return 'Desconectado';
      case 'closed':
        return 'Encerrada';
      default:
        return 'Pronto';
    }
  }

  override render() {
    const connState = this.controller.connectionState;
    const isConnected = connState === 'connected';
    const isConnecting = connState === 'connecting';
    const showManual = this.signalingMode === 'manual';
    const errorText = this._localUiError || this.controller.lastError?.message || '';

    return html`
      <div class="call-shell" part="container">
        <div class="top-bar">
          ${this.hideSignalingPicker
            ? nothing
            : html`
                <div class="field">
                  <label for="call-sig-mode">Sinalização</label>
                  <select
                    id="call-sig-mode"
                    .value=${this.signalingMode}
                    @change=${(e: Event) => (this.signalingMode = (e.target as HTMLSelectElement).value as FzlSignalingMode)}
                  >
                    <option value="broadcast">Abas do Navegador (BroadcastChannel)</option>
                    <option value="manual">Convite Serverless (Copiar/Colar Link/SDP)</option>
                    <option value="websocket">Servidor WebSocket (wss://)</option>
                    ${this.signalingAdapter ? html`<option value="custom">Adaptador Customizado</option>` : nothing}
                  </select>
                </div>
              `}

          ${!showManual
            ? html`
                <div class="field">
                  <label for="call-room-id">Sala</label>
                  <input
                    id="call-room-id"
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
                  <label for="call-ws-url">URL WebSocket</label>
                  <input
                    id="call-ws-url"
                    type="url"
                    placeholder="wss://seu-servidor.exemplo/ws"
                    .value=${this.signalingUrl}
                    @input=${(e: Event) => (this.signalingUrl = (e.target as HTMLInputElement).value)}
                  />
                </div>
              `
            : nothing}

          ${!showManual
            ? html`
                <button
                  type="button"
                  class="btn-primary"
                  ?disabled=${isConnecting || isConnected}
                  @click=${() => void this.joinCall()}
                >
                  ${isConnected ? 'Na chamada' : isConnecting ? 'Conectando…' : 'Entrar na Sala'}
                </button>
              `
            : nothing}

          <span class="status-pill ${connState}" role="status">
            ${this._stateLabel()}
          </span>
        </div>

        ${showManual
          ? html`
              <div class="manual-panel">
                <div class="manual-step">
                  <strong>1. Anfitrião: Gerar Convite</strong>
                  <button type="button" class="btn-primary" @click=${() => void this._createManualOffer()}>
                    Gerar Código de Convite
                  </button>
                  <textarea
                    id="manual-offer-out"
                    readonly
                    placeholder="O código do convite aparecerá aqui para enviar ao outro aparelho..."
                    .value=${this._manualOfferOut}
                  ></textarea>
                  ${this._manualOfferOut
                    ? html`
                        <button
                          type="button"
                          class="btn-tool"
                          @click=${() => this._copyText(this._manualOfferOut, 'offer')}
                        >
                          ${this._copiedLabel === 'offer' ? 'Convite copiado!' : 'Copiar Convite'}
                        </button>
                      `
                    : nothing}
                </div>

                <div class="manual-step">
                  <strong>2. Convidado: Aceitar Convite</strong>
                  <textarea
                    id="manual-offer-in"
                    placeholder="Cole o código de convite recebido aqui..."
                    .value=${this._manualOfferIn}
                    @input=${(e: Event) => (this._manualOfferIn = (e.target as HTMLTextAreaElement).value)}
                  ></textarea>
                  <button type="button" class="btn-primary" @click=${() => void this._acceptManualOffer()}>
                    Aceitar Convite &amp; Gerar Resposta
                  </button>
                  <textarea
                    id="manual-answer-out"
                    readonly
                    placeholder="Código de resposta gerado..."
                    .value=${this._manualAnswerOut}
                  ></textarea>
                  ${this._manualAnswerOut
                    ? html`
                        <button
                          type="button"
                          class="btn-tool"
                          @click=${() => this._copyText(this._manualAnswerOut, 'answer')}
                        >
                          ${this._copiedLabel === 'answer' ? 'Resposta copiada!' : 'Copiar Resposta'}
                        </button>
                      `
                    : nothing}
                </div>

                <div class="manual-step">
                  <strong>3. Anfitrião: Aplicar Resposta</strong>
                  <textarea
                    id="manual-answer-in"
                    placeholder="Cole o código de resposta devolvido pelo convidado..."
                    .value=${this._manualAnswerIn}
                    @input=${(e: Event) => (this._manualAnswerIn = (e.target as HTMLTextAreaElement).value)}
                  ></textarea>
                  <button type="button" class="btn-primary" @click=${() => void this._acceptManualAnswer()}>
                    Conectar P2P
                  </button>
                </div>
              </div>
            `
          : nothing}

        <div class="stage" part="stage">
          ${this.controller.remoteStream
            ? html`<video class="remote-video" autoplay playsinline aria-label="Vídeo remoto"></video>`
            : html`
                <div style="text-align: center; padding: 24px;">
                  <div style="font-size: 2rem; margin-bottom: 6px;">📹</div>
                  <div>
                    ${isConnected
                      ? 'Par conectado (aguardando vídeo ou operando em áudio/dados).'
                      : 'Aguardando participante remoto na sala.'}
                  </div>
                </div>
              `}

          <div class="pip-local">
            ${this.controller.localStream && this.controller.videoEnabled
              ? html`<video class="local-video" autoplay muted playsinline aria-label="Seu vídeo local"></video>`
              : html`<span style="font-size: 0.75rem; color: #94a3b8;">Câmera desligada</span>`}
          </div>
        </div>

        <div class="toolbar" part="toolbar" role="toolbar" aria-label="Controles da chamada WebRTC">
          <button
            type="button"
            class="btn-tool ${this.controller.audioEnabled ? '' : 'off'}"
            aria-pressed=${String(!this.controller.audioEnabled)}
            @click=${() => this.controller.toggleAudio()}
          >
            ${this.controller.audioEnabled ? '🎙️ Microfone On' : '🔇 Microfone Mudo'}
          </button>

          ${!this.audioOnly
            ? html`
                <button
                  type="button"
                  class="btn-tool ${this.controller.videoEnabled ? '' : 'off'}"
                  aria-pressed=${String(!this.controller.videoEnabled)}
                  @click=${() => this.controller.toggleVideo()}
                >
                  ${this.controller.videoEnabled ? '📷 Câmera On' : '🚫 Câmera Off'}
                </button>
                <button
                  type="button"
                  class="btn-tool"
                  @click=${() => void this.controller.switchCamera()}
                >
                  🔄 Inverter Câmera
                </button>
              `
            : nothing}

          ${this.enableScreenShare && isScreenShareSupported()
            ? html`
                <button
                  type="button"
                  class="btn-tool ${this.controller.screenSharing ? 'active' : ''}"
                  aria-pressed=${String(this.controller.screenSharing)}
                  @click=${() =>
                    void (this.controller.screenSharing
                      ? this.controller.stopScreenShare()
                      : this.controller.startScreenShare())}
                >
                  ${this.controller.screenSharing ? '🛑 Parar Tela' : '🖥️ Compartilhar Tela'}
                </button>
              `
            : nothing}

          ${this.enableChat
            ? html`
                <button
                  type="button"
                  class="btn-tool ${this._chatOpen ? 'active' : ''}"
                  aria-expanded=${String(this._chatOpen)}
                  @click=${() => (this._chatOpen = !this._chatOpen)}
                >
                  💬 Chat P2P (${this.controller.messages.length})
                </button>
              `
            : nothing}

          <button
            type="button"
            class="btn-danger"
            @click=${() => void this.controller.hangup()}
          >
            📞 Encerrar
          </button>
        </div>

        ${errorText ? html`<div class="error-bar" role="alert">${errorText}</div>` : nothing}

        ${this.enableChat && this._chatOpen
          ? html`
              <div class="chat-drawer">
                <div class="chat-log" role="log" aria-label="Mensagens P2P da chamada">
                  ${this.controller.messages.length === 0
                    ? html`<span style="font-size: 0.82rem; color: #64748b;">Nenhuma mensagem P2P ainda.</span>`
                    : this.controller.messages.map(
                        (m) => html`
                          <div class="chat-item ${m.self ? 'self' : ''}">
                            <strong>${m.senderName}:</strong> ${m.text}
                          </div>
                        `,
                      )}
                </div>
                <form class="chat-form" @submit=${this._sendChat}>
                  <input
                    type="text"
                    placeholder="Enviar mensagem criptografada via RTCDataChannel..."
                    aria-label="Mensagem de chat P2P"
                    .value=${this._chatInput}
                    @input=${(e: Event) => (this._chatInput = (e.target as HTMLInputElement).value)}
                  />
                  <button type="submit" class="btn-primary">Enviar</button>
                </form>
              </div>
            `
          : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-webrtc-call': FzlWebRtcCall;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-webrtc-call')) {
  customElements.define('fzl-webrtc-call', FzlWebRtcCall);
}
