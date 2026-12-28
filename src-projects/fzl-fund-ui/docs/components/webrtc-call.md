# `<fzl-webrtc-call>` — Chamada Áudio/Vídeo, Compartilhamento de Tela & Chat P2P

Widget Web Component para videoconferência P2P 1:1 com suporte a câmera, microfone, troca de câmera, compartilhamento de tela (`getDisplayMedia` + `replaceTrack`), chat P2P em `RTCDataChannel` e quatro modos de sinalização (`broadcast`, `manual` serverless, `websocket` e `custom`).

> Parte integrante do opt-in WebRTC documentado em [ADR-010](../architecture/010-webrtc-opt-in-architecture.md).

---

## Importação

```ts
import '@fzl/webcomponents-lit/webrtc-call'
```

---

## Exemplo de Uso

```html
<fzl-webrtc-call
  signaling-mode="manual"
  room-id="comite-investimentos"
  display-name="Analista FZL"
  ice-servers="stun:stun.l.google.com:19302"
  enable-screen-share
  enable-chat
></fzl-webrtc-call>
```

---

## Cross-Device Tutorial (Laptop ↔ Smartphone)

Assista ao vídeo tutorial passo a passo ([`webrtc-cross-device-tutorial.mp4`](../../appshell-lit/public/tutorials/webrtc-cross-device-tutorial.mp4), legendas [EN](../../appshell-lit/public/tutorials/webrtc-cross-device-tutorial.en.vtt) / [PT-BR](../../appshell-lit/public/tutorials/webrtc-cross-device-tutorial.pt-BR.vtt)) ou também diretamente em `#/config/webrtc`:

1. **Zero Backend (`signaling-mode="manual"` — Convite Serverless):**
   - **Aparelho A (Anfitrião):** clique em **Gerar Código de Convite**, copie o token/link (`?webrtcToken=...`) e envie ao outro aparelho via WhatsApp, Telegram ou e-mail.
   - **Aparelho B (Convidado):** cole o convite na **Etapa 2**, toque em **Aceitar Convite & Gerar Resposta**, copie o código de resposta e devolva ao Anfitrião.
   - **Aparelho A:** cole a resposta na **Etapa 3** e clique em **Conectar P2P**.
2. **Sala Automática (`signaling-mode="websocket"`):**
   - Configure `signaling-url` (ou `VITE_APPSHELL_WEBRTC_SIGNALING_URL`), informe o mesmo `room-id` nos dois aparelhos e clique em **Entrar na Sala**.

---

## API Reference

<!-- CEM:START -->

### `<fzl-webrtc-call>` — Lit (`@fzl/webcomponents-lit`)

Componente completo de Chamada Áudio/Vídeo, Compartilhamento de Tela e Chat P2P WebRTC (`fzl-webrtc-call`).

Suporta sinalização plugável (`broadcast` entre abas, `manual` 100% serverless por código/link,
`websocket` para backend de salas ou `custom` via `signalingAdapter`).

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `signaling-mode` | `signalingMode` | `FzlSignalingMode` | `'broadcast'` | Modo de sinalização P2P |
| `signaling-url` | `signalingUrl` | `string` | `''` | URL WebSocket (quando signaling-mode='websocket') |
| `room-id` | `roomId` | `string` | `'sala-fzl'` | Identificador da sala |
| `display-name` | `displayName` | `string` | `'Participante'` | Nome exibido no chat e badges |
| `ice-servers` | `iceServers` | `string` | `DEFAULT_STUN_SERVER` | Servidores STUN/TURN |
| `audio-only` | `audioOnly` | `boolean` | `false` | Opera apenas com áudio sem ativar câmera |
| `enable-screen-share` | `enableScreenShare` | `boolean` | `true` | Habilita compartilhamento de tela |
| `enable-chat` | `enableChat` | `boolean` | `true` | Habilita painel lateral/inferior de chat P2P via DataChannel |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-webrtc-call-start` | `CustomEvent<{ roomId: string; mode: string }>` | Chamada iniciada |
| `fzl-webrtc-call-end` | `CustomEvent<{ roomId: string; reason: string }>` | Chamada encerrada |
| `fzl-webrtc-peer-connected` | `CustomEvent<{ peerId: string \| null; roomId: string }>` | Par remoto conectado |
| `fzl-webrtc-peer-disconnected` | `CustomEvent<{ peerId: string \| null; reason: string }>` | Par remoto desconectado |
| `fzl-webrtc-message` | `CustomEvent` | Mensagem de chat recebida ou enviada |
| `fzl-webrtc-error` | `CustomEvent` | Erro de conexão ou mídia |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Contêiner raiz do widget de chamada |
| `stage` | Palco de vídeo remoto e PiP local |
| `toolbar` | Barra de controles de mídia e chamada |

<!-- CEM:END -->
