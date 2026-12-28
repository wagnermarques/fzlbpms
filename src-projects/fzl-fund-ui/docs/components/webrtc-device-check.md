# `<fzl-webrtc-device-check>` — Diagnóstico de Câmera, Microfone & Conectividade STUN/ICE

Componente de pré-chamada para teste de permissões `getUserMedia`, pré-visualização espelhada da câmera, medidor de volume em tempo real (VU Meter), seleção de dispositivos de áudio/vídeo e sondagem de conectividade STUN/TURN (coleta de candidatos `host`, `srflx` e `relay`).

---

## Importação

```ts
import '@fzl/webcomponents-lit/webrtc-device-check'
```

---

## Exemplo de Uso

```html
<fzl-webrtc-device-check
  ice-servers="stun:stun.l.google.com:19302"
  show-ice-check
></fzl-webrtc-device-check>
```

---

## API Reference

<!-- CEM:START -->

### `<fzl-webrtc-device-check>` — Lit (`@fzl/webcomponents-lit`)

Componente de pré-chamada e diagnóstico de hardware, navegador/PWA e rede WebRTC (`fzl-webrtc-device-check`).

Permite ao usuário testar câmera e microfone com indicador de volume em tempo real (VU Meter),
selecionar dispositivos preferidos de áudio/vídeo, executar sondagem STUN/TURN (ICE) e
diagnosticar restrições do navegador/PWA (como Brave Shields, política de IP WebRTC, HTTPS e permissões).

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `ice-servers` | `iceServers` | `string` | `DEFAULT_STUN_SERVER` | Lista ou JSON de servidores STUN/TURN para teste ICE |
| `auto-preview` | `autoPreview` | `boolean` | `false` | Inicia câmera e microfone automaticamente ao conectar ao DOM |
| `show-ice-check` | `showIceCheck` | `boolean` | `true` | Exibe o painel de teste de conectividade STUN/TURN |
| `show-browser-diagnostics` | `showBrowserDiagnostics` | `boolean` | `true` | Exibe o painel de diagnóstico automático de navegador, PWA e política WebRTC |
| `audio-device-id` | `audioDeviceId` | `string` | `''` | ID do microfone selecionado |
| `video-device-id` | `videoDeviceId` | `string` | `''` | ID da câmera selecionada |
| `audio-output-id` | `audioOutputId` | `string` | `''` | ID da saída de áudio selecionada |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-device-change` | `CustomEvent<{ audioDeviceId: string; videoDeviceId: string; audioOutputId: string }>` | Seleção de dispositivo alterada |
| `fzl-ice-check-complete` | `CustomEvent<FzlIceCheckResult>` | Diagnóstico ICE concluído |
| `fzl-browser-diagnostic` | `CustomEvent<{ environment: FzlBrowserEnvironmentReport; ice: FzlIceCheckResult \| null }>` | Diagnóstico completo de navegador/PWA/ICE concluído |
| `fzl-webrtc-error` | `CustomEvent<{ name: string; message: string; phase: string }>` | Erro de permissão ou hardware |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Contêiner raiz do widget de diagnóstico |
| `preview` | Área de visualização da câmera local |
| `meter` | Barra indicadora do nível de áudio do microfone |

<!-- CEM:END -->
