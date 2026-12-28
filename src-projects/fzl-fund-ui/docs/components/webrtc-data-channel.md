# `<fzl-webrtc-data-channel>` — Canal de Dados, Mensagens JSON & Transferência P2P de Arquivos

Componente leve focado em `RTCDataChannel` criptografado ponto a ponto (DTLS), dispensando câmera e microfone. Ideal para sincronização de estado em tempo real, chat P2P, payloads JSON e envio de arquivos fragmentados com barra de progresso.

---

## Importação

```ts
import '@fzl/webcomponents-lit/webrtc-data-channel'
```

---

## Exemplo de Uso

```html
<fzl-webrtc-data-channel
  signaling-mode="broadcast"
  room-id="mesa-operacoes"
  display-name="Operador"
></fzl-webrtc-data-channel>
```

---

## API Reference

<!-- CEM:START -->

### `<fzl-webrtc-data-channel>` — Lit (`@fzl/webcomponents-lit`)

Componente dedicado a Canal de Dados P2P via WebRTC `RTCDataChannel` (`fzl-webrtc-data-channel`).

Permite trocar mensagens de texto criptografadas ponta a ponta (DTLS), pacotes JSON estruturados
e arquivos em chunks com barra de progresso, sem precisar acessar câmera ou microfone.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `signaling-mode` | `signalingMode` | `FzlSignalingMode` | `'broadcast'` | Modo de sinalização |
| `signaling-url` | `signalingUrl` | `string` | `''` | URL WebSocket de sinalização |
| `room-id` | `roomId` | `string` | `'dados-fzl'` | Identificador da sala P2P |
| `display-name` | `displayName` | `string` | `'Par'` | Nome exibido nas mensagens |
| `ice-servers` | `iceServers` | `string` | `DEFAULT_STUN_SERVER` | Servidores STUN/TURN |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-webrtc-peer-connected` | `CustomEvent` | Canal de dados P2P conectado |
| `fzl-webrtc-peer-disconnected` | `CustomEvent` | Canal de dados P2P fechado |
| `fzl-webrtc-message` | `CustomEvent` | Mensagem textual recebida/enviada |
| `fzl-webrtc-data` | `CustomEvent` | Payload JSON estruturado recebido |
| `fzl-webrtc-file-received` | `CustomEvent` | Arquivo P2P montado e pronto para download |
| `fzl-webrtc-error` | `CustomEvent` | Erro de sinalização ou canal de dados |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Contêiner raiz do componente |
| `log` | Histórico de mensagens do canal de dados |

<!-- CEM:END -->
