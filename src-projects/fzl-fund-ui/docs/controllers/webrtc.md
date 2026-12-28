# `FzlWebRtcController` — Controller Reativo WebRTC (Áudio, Vídeo, Tela e P2P DataChannel)

Controller headless da biblioteca `@fzl/webcomponents-lit/controllers` construído sobre `FzlBaseController` para encapsular todo o ciclo de vida WebRTC fora da camada de apresentação.

---

## Importação

```ts
import {
  FzlWebRtcController,
  BroadcastChannelSignalingAdapter,
  ManualInviteSignalingAdapter,
  WebSocketSignalingAdapter,
  CustomSignalingAdapter,
  encodeManualSignalToken,
  decodeManualSignalToken,
} from '@fzl/webcomponents-lit/controllers'
```

---

## Principais Capacidades

- **W3C Perfect Negotiation:** resolve colisões simultâneas de oferta/resposta (*glare*) comparando `localPeerId` e `remotePeerId` (ou flag explícita `polite`).
- **Gerenciamento de Mídia Local e Remota:** `startLocalMedia()`, `stopLocalMedia()`, `toggleAudio()`, `toggleVideo()`, `switchCamera()`, `listDevices()`.
- **Compartilhamento de Tela Sem Renegociação Brusca:** `startScreenShare()` e `stopScreenShare()` utilizam `RTCRtpSender.replaceTrack()` quando já há trilha de vídeo ativa.
- **Sinalização Plugável:** `connectBroadcast()`, `connectWebSocket()`, `connectWithAdapter()` para `BroadcastChannelSignalingAdapter`, `WebSocketSignalingAdapter`, `ManualInviteSignalingAdapter` ou `CustomSignalingAdapter`.
- **Modo Serverless (`manual`):** `createServerlessOffer()`, `acceptServerlessOffer()`, `acceptServerlessAnswer()` com coleta ICE consolidada para copiar/colar Base64URL ou URL (`?webrtcToken=`) sem servidor.
- **Canal de Dados P2P (`RTCDataChannel`):** `sendText()`, `sendJson()`, `sendFile()` (fragmentação automática em chunks Base64 de 16 KB com eventos `fzl-webrtc-file-progress` e `fzl-webrtc-file-received`).
- **Resiliência de Rede:** `restartIce()` e `hangup()`.

---

## Exemplo de Uso em Componente Lit

```ts
import { LitElement, html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { FzlWebRtcController } from '@fzl/webcomponents-lit/controllers'

@customElement('minha-sala-video')
export class MinhaSalaVideo extends LitElement {
  private rtc = new FzlWebRtcController(this, {
    iceServers: ['stun:stun.l.google.com:19302'],
  })

  async connectedCallback() {
    super.connectedCallback()
    await this.rtc.startLocalMedia({ audio: true, video: true })
    await this.rtc.connectBroadcast('comite-fundo')
  }

  render() {
    return html`<p>Estado: ${this.rtc.connectionState}</p>`
  }
}
```
