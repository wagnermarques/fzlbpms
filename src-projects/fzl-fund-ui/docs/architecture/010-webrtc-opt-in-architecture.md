# ADR-010: Arquitetura Opt-In de WebRTC (Áudio, Vídeo, Tela e P2P `RTCDataChannel`)

- **Status:** Aceito
- **Data:** 2026-11-29
- **Pacotes afetados:** `@fzl/webcomponents-lit`, `fzl-fund-appshell--lit`

---

## Contexto e Motivação

Aplicações do ecossistema `fzlbpms-funds` apresentam demandas heterogêneas: enquanto algumas precisam apenas de CRUDs administrativos e leitura documental, outras necessitam de atendimento síncrono por vídeo/áudio, compartilhamento de tela e troca P2P de mensagens/arquivos via `RTCDataChannel`.

Carregar lógica e permissões WebRTC em todas as aplicações consumidoras traria peso de bundle desnecessário e exposição de rotas de configuração em sistemas que não utilizam mídia em tempo real.

---

## Decisão Arquitetural

### 1. Opt-In Estrito no AppShell (`webrtc.enabled = false` por padrão)

- No esquema declarativo (`appshell-lit/src/app-config.js` e `appshell-lit/src/config.js`), **`webrtc.enabled` tem valor padrão `false`**.
- Enquanto desabilitado:
  - A rota `#/config/webrtc` retorna `<not-found-view>`.
  - O item **Config ➔ WebRTC & Chamadas** não aparece no drawer lateral.
  - `webrtcService.use(config)` executa `teardown()` e não registra listeners globais no DOM, em `networkService` ou em `wakeLockService`.
  - O chunk de UI (`config-webrtc-view.js` e `@fzl/webcomponents-lit/webrtc-device-check`) é carregado via dynamic `import()` apenas sob demanda.
- Para habilitar em uma aplicação consumidora:

```js
// appshell.config.js
import { defineAppShellConfig } from 'fzl-fund-appshell--lit/config'

export default defineAppShellConfig({
  webrtc: {
    enabled: true,
    signalingUrl: '', // opcional; sobrescrevível por VITE_APPSHELL_WEBRTC_SIGNALING_URL
    iceServers: ['stun:stun.l.google.com:19302'],
    turnBackend: 'api', // opcional: backend autenticado que retorna { iceServers } TURN efêmeros
    turnPath: '/webrtc/ice-servers',
    keepAwakeDuringCall: true,
    features: { audio: true, video: true, screenShare: true, dataChannel: true },
  },
})
```

### 2. Separação Headless (`FzlWebRtcController`) vs. Componentes de UI

O núcleo de estado e protocolo vive no Reactive Controller [`FzlWebRtcController`](../../webcomponents-lit/src/controllers/webrtc.controller.ts), seguindo o padrão **W3C Perfect Negotiation** (`polite` determinístico por comparação lexicográfica de `localPeerId` vs. `remotePeerId`), garantindo ausência de race conditions (*glare*) quando ambos os pares negociam simultaneamente.

Os Web Components em `@fzl/webcomponents-lit` são módulos independentes com *subpath exports*:
- `@fzl/webcomponents-lit/webrtc-device-check` (`<fzl-webrtc-device-check>`)
- `@fzl/webcomponents-lit/webrtc-call` (`<fzl-webrtc-call>`)
- `@fzl/webcomponents-lit/webrtc-data-channel` (`<fzl-webrtc-data-channel>`)
- `@fzl/webcomponents-lit/webrtc` (bundle agregador)

### 3. Sinalização Plugável e Suporte Serverless em Produção Estática

Para permitir uso tanto em hospedagem estática (como GitHub Pages) quanto com infraestrutura corporativa dedicada, quatro modos de sinalização coexistem sob a interface `FzlSignalingAdapter`:

1. **`broadcast` (`BroadcastChannelSignalingAdapter`):** conecta abas/janelas na mesma origem sem rede nem backend.
2. **`manual` (`ManualInviteSignalingAdapter` + Base64URL SDP codecs):** gera tokens compactos de oferta (`offer`) e resposta (`answer`) com candidatos ICE reunidos (*Vanilla ICE gathering*) para troca via chat, WhatsApp, e-mail ou link `?webrtcToken=`. Zero servidor de sinalização necessário.
3. **`websocket` (`WebSocketSignalingAdapter`):** conecta a qualquer servidor `wss://` de salas com reconexão/mensagens `{ type, roomId, from, to, payload }`.
4. **`custom` (`CustomSignalingAdapter` / callbacks):** integra sinalização proprietária via HTTP polling, SSE, Firebase, Supabase Realtime, etc.

### 4. Sinergias no AppShell e Segurança

- **Tela ativa automática:** ao iniciar chamada, `webrtcService` solicita bloqueio temporário via `wakeLockService` (quando `keepAwakeDuringCall !== false`), liberando ao encerrar.
- **Resiliência de rede:** ao detectar transição de interface (`networkService` online/change), `webrtcService` dispara `restartIce()` nos controllers anexados.
- **Segurança de segredos TURN:** credenciais estáticas não devem ir em `appshell.config.js`; recomenda-se `turnBackend` + `turnPath` para emissão de credenciais TURN efêmeras (RFC 5766 / HMAC REST API) autenticadas no backend.
