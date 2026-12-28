/**
 * WebRTC Types & Helpers for `@fzl/webcomponents-lit`
 */

export type FzlSignalingMode = 'broadcast' | 'manual' | 'websocket' | 'custom';

export type FzlSignalingMessageType =
  | 'offer'
  | 'answer'
  | 'candidate'
  | 'hangup'
  | 'peer-ready'
  | 'custom';

export interface FzlSignalingMessage {
  type: FzlSignalingMessageType;
  roomId?: string;
  senderId: string;
  targetId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  payload?: unknown;
  timestamp?: number;
}

export interface FzlSignalingAdapter {
  readonly kind: FzlSignalingMode;
  readonly connected: boolean;
  connect(roomId?: string): Promise<void>;
  disconnect(): Promise<void>;
  send(message: FzlSignalingMessage): Promise<void> | void;
  subscribe(handler: (msg: FzlSignalingMessage) => void): () => void;
}

export type FzlWebRtcConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'failed'
  | 'closed';

export interface FzlWebRtcChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  self: boolean;
}

export interface FzlWebRtcFileTransfer {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  progress: number;
  direction: 'incoming' | 'outgoing';
  completed: boolean;
  blob?: Blob;
  url?: string;
  timestamp: number;
}

export interface FzlMediaDeviceGroup {
  audioInputs: MediaDeviceInfo[];
  videoInputs: MediaDeviceInfo[];
  audioOutputs: MediaDeviceInfo[];
}

export type FzlPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export type FzlBrowserName =
  | 'Brave'
  | 'Firefox'
  | 'Safari'
  | 'Edge'
  | 'Chromium/Chrome'
  | 'Unknown';

export interface FzlBrowserEnvironmentReport {
  browserName: FzlBrowserName;
  isBrave: boolean;
  isPwaStandalone: boolean;
  isSecureContext: boolean;
  origin: string;
  protocol: string;
  rtcSupported: boolean;
  mediaSupported: boolean;
  screenShareSupported: boolean;
  dataChannelSupported: boolean;
  cameraPermission: FzlPermissionState;
  microphonePermission: FzlPermissionState;
  deviceLabelsAnonymized: boolean;
}

export type FzlIceCandidateType = 'host' | 'srflx' | 'prflx' | 'relay' | 'unknown';

export interface FzlIceCandidateSummary {
  type: FzlIceCandidateType;
  protocol: 'udp' | 'tcp' | 'unknown';
  isMdns: boolean;
}

export interface FzlIceErrorEntry {
  url: string;
  errorCode?: number;
  errorText?: string;
}

export type FzlIceVerdict =
  | 'p2p-internet-ready'
  | 'relay-ready'
  | 'lan-only-no-srflx'
  | 'blocked-zero-candidates'
  | 'unsupported';

export interface FzlIceCheckResult {
  ok: boolean;
  candidatesCount: number;
  candidateTypes: string[];
  durationMs: number;
  error?: string;
  hasHost?: boolean;
  hasMdnsHost?: boolean;
  hasSrflx?: boolean;
  hasRelay?: boolean;
  candidates?: FzlIceCandidateSummary[];
  iceErrors?: FzlIceErrorEntry[];
  verdict?: FzlIceVerdict;
  recommendations?: string[];
}

export interface FzlWebRtcErrorInfo {
  name: string;
  message: string;
  phase: string;
}

export interface FzlManualSignalToken {
  v: number;
  role: 'offer' | 'answer';
  sdp: RTCSessionDescriptionInit;
  senderId?: string;
  roomId?: string;
}

export const DEFAULT_STUN_SERVER = 'stun:stun.l.google.com:19302';

export const DEFAULT_FREE_STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun.cloudflare.com:3478',
] as const;

export interface ResolveIceServersOptions {
  stunUrls?: readonly string[];
  turnEndpoint?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Monta lista de servidores ICE combinando múltiplos STUN públicos gratuitos e,
 * opcionalmente, credenciais TURN dinâmicas obtidas de um endpoint REST.
 */
export async function resolveIceServers(
  options: ResolveIceServersOptions = {},
): Promise<RTCIceServer[]> {
  const {
    stunUrls = DEFAULT_FREE_STUN_SERVERS,
    turnEndpoint = '',
    fetchImpl = typeof fetch === 'function' ? fetch : undefined,
  } = options;

  const baseServers: RTCIceServer[] = stunUrls.filter(Boolean).map((urls) => ({ urls }));

  if (turnEndpoint && fetchImpl) {
    try {
      const res = await fetchImpl(turnEndpoint);
      if (res.ok) {
        const data = (await res.json()) as { iceServers?: RTCIceServer[] } | RTCIceServer[];
        const extra = Array.isArray(data) ? data : data?.iceServers;
        if (Array.isArray(extra) && extra.length > 0) {
          return [...baseServers, ...extra.filter((item) => item && item.urls)];
        }
      }
    } catch {
      // Fallback silencioso para os servidores STUN gratuitos
    }
  }

  return baseServers.length > 0 ? baseServers : [{ urls: DEFAULT_STUN_SERVER }];
}

/**
 * Converte configuração de servidores ICE (JSON array, lista separada por vírgulas ou `RTCIceServer[]`)
 * para `RTCIceServer[]`, garantindo ao menos o servidor STUN padrão quando vazio.
 */
export function parseIceServers(input?: string | RTCIceServer[]): RTCIceServer[] {
  if (Array.isArray(input)) {
    const valid = input.filter((item) => item && item.urls);
    return valid.length > 0 ? valid : [{ urls: DEFAULT_STUN_SERVER }];
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return [{ urls: DEFAULT_STUN_SERVER }];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((item): item is RTCIceServer => Boolean(item && item.urls));
          return valid.length > 0 ? valid : [{ urls: DEFAULT_STUN_SERVER }];
        }
      } catch {
        // Fallback para lista separada por vírgula.
      }
    }
    const urls = trimmed
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      return urls.map((url) => ({ urls: url }));
    }
  }
  return [{ urls: DEFAULT_STUN_SERVER }];
}

export function isRtcPeerConnectionSupported(): boolean {
  return typeof globalThis !== 'undefined' && typeof globalThis.RTCPeerConnection === 'function';
}

export function isWebRtcMediaSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function isScreenShareSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getDisplayMedia === 'function'
  );
}

export function isDataChannelSupported(): boolean {
  return (
    isRtcPeerConnectionSupported() &&
    typeof globalThis.RTCPeerConnection?.prototype?.createDataChannel === 'function'
  );
}

export function parseIceCandidateLine(candidateStr: string): FzlIceCandidateSummary {
  const line = String(candidateStr ?? '').trim();
  const typeMatch = line.match(/\btyp\s+(host|srflx|prflx|relay)\b/i);
  const type = (typeMatch?.[1]?.toLowerCase() ?? 'unknown') as FzlIceCandidateType;
  const protoMatch = line.match(/^candidate:\S+\s+\d+\s+(udp|tcp)\b/i);
  const protocol = (protoMatch?.[1]?.toLowerCase() ?? 'unknown') as 'udp' | 'tcp' | 'unknown';
  const isMdns = /\.local\b/i.test(line);
  return { type, protocol, isMdns };
}

/**
 * Inspeciona o navegador atual, modo PWA, contexto seguro, permissões de mídia e anonimização de rótulos.
 */
export async function inspectWebRtcEnvironment(
  deps: { win?: typeof globalThis; nav?: Navigator } = {},
): Promise<FzlBrowserEnvironmentReport> {
  const win = deps.win ?? (typeof globalThis !== 'undefined' ? globalThis : undefined);
  const nav = deps.nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);

  let isBrave = false;
  try {
    const braveObj = (nav as unknown as { brave?: { isBrave?: () => Promise<boolean> } })?.brave;
    isBrave = Boolean(await braveObj?.isBrave?.());
  } catch {
    isBrave = false;
  }

  const ua = String(nav?.userAgent ?? '');
  let browserName: FzlBrowserName = 'Unknown';
  if (isBrave) browserName = 'Brave';
  else if (/Edg\//i.test(ua)) browserName = 'Edge';
  else if (/Firefox\//i.test(ua)) browserName = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserName = 'Safari';
  else if (/Chrome\//i.test(ua) || /Chromium\//i.test(ua)) browserName = 'Chromium/Chrome';

  let isPwaStandalone = false;
  try {
    const mm = (win as unknown as { matchMedia?: (q: string) => { matches?: boolean } })?.matchMedia;
    isPwaStandalone = Boolean(
      mm?.('(display-mode: standalone)')?.matches ||
        mm?.('(display-mode: window-controls-overlay)')?.matches ||
        (nav as unknown as { standalone?: boolean })?.standalone === true,
    );
  } catch {
    isPwaStandalone = false;
  }

  const loc = (win as unknown as { location?: Location })?.location;
  const protocol = String(loc?.protocol ?? '');
  const hostname = String(loc?.hostname ?? '');
  const origin = String(loc?.origin ?? '');
  const isSecureContext = Boolean(
    win && 'isSecureContext' in win
      ? (win as unknown as { isSecureContext?: boolean }).isSecureContext
      : protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1',
  );

  const queryPerm = async (name: string): Promise<FzlPermissionState> => {
    try {
      const perms = (
        nav as unknown as {
          permissions?: { query?: (d: { name: PermissionName }) => Promise<PermissionStatus> };
        }
      )?.permissions;
      if (!perms?.query) return 'unsupported';
      const status = await perms.query({ name: name as PermissionName });
      const state = status?.state;
      if (state === 'granted' || state === 'prompt' || state === 'denied') return state;
      return 'unsupported';
    } catch {
      return 'unsupported';
    }
  };

  const [cameraPermission, microphonePermission] = await Promise.all([
    queryPerm('camera'),
    queryPerm('microphone'),
  ]);

  let deviceLabelsAnonymized = false;
  try {
    if (nav?.mediaDevices?.enumerateDevices) {
      const devices = await nav.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput' || d.kind === 'videoinput');
      deviceLabelsAnonymized = inputs.length > 0 && inputs.every((d) => !d.label);
    }
  } catch {
    deviceLabelsAnonymized = false;
  }

  const rtcSupported = Boolean(
    win && typeof (win as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection === 'function',
  );
  const mediaSupported = Boolean(
    nav?.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function',
  );
  const screenShareSupported = Boolean(
    nav?.mediaDevices && typeof nav.mediaDevices.getDisplayMedia === 'function',
  );
  const dataChannelSupported = Boolean(
    rtcSupported &&
      typeof (
        win as unknown as { RTCPeerConnection?: { prototype?: { createDataChannel?: unknown } } }
      ).RTCPeerConnection?.prototype?.createDataChannel === 'function',
  );

  return {
    browserName,
    isBrave,
    isPwaStandalone,
    isSecureContext,
    origin,
    protocol,
    rtcSupported,
    mediaSupported,
    screenShareSupported,
    dataChannelSupported,
    cameraPermission,
    microphonePermission,
    deviceLabelsAnonymized,
  };
}

/**
 * Gera recomendações práticas em português a partir do diagnóstico de navegador/PWA e resultado ICE.
 */
export function buildWebRtcRecommendations(
  env: FzlBrowserEnvironmentReport,
  ice: FzlIceCheckResult | null,
): string[] {
  const recs: string[] = [];

  if (!env.isSecureContext) {
    recs.push(
      'Contexto inseguro detectado: abra o app via HTTPS ou http://localhost (IPs LAN em HTTP puro bloqueiam WebRTC e câmera/microfone).',
    );
  }

  if (env.cameraPermission === 'denied' || env.microphonePermission === 'denied') {
    recs.push(
      'Permissão de câmera/microfone bloqueada no site: libere câmera e microfone nas permissões do navegador e recarregue.',
    );
  } else if (
    env.deviceLabelsAnonymized ||
    env.cameraPermission === 'prompt' ||
    env.microphonePermission === 'prompt'
  ) {
    recs.push(
      'Clique em "Iniciar Teste de Câmera e Microfone" e aceite as permissões: enquanto os rótulos estão ocultos ("Microfone 1"), Chromium/Brave podem mascarar ou omitir IPs locais via mDNS (.local).',
    );
  }

  if (ice && !ice.ok) {
    if (env.isBrave) {
      const pwaHint = env.isPwaStandalone
        ? 'Como você está no modo PWA Standalone (barra oculta), pressione Ctrl+T para abrir uma aba comum e '
        : '';
      recs.push(
        `Navegador Brave com 0 candidatos ICE: ${pwaHint}acesse brave://settings/privacy e ajuste "Política de tratamento de IP WebRTC" (WebRTC IP handling policy) para "Default public and private interfaces" (verifique também o ícone do Brave Shields).`,
      );
    } else {
      recs.push(
        'Nenhum candidato ICE coletado: verifique se há extensão/política do navegador bloqueando UDP WebRTC ou se o firewall bloqueia STUN na porta UDP 19302.',
      );
    }
  } else if (ice && ice.ok && !ice.hasSrflx && !ice.hasRelay) {
    recs.push(
      'Somente candidatos locais (host / .local mDNS) foram coletados sem resposta STUN (srflx). Chamadas na mesma rede Wi-Fi podem funcionar, mas redes diferentes (Wi-Fi ↔ 4G/5G) exigem UDP liberado até o STUN ou um servidor TURN (relay).',
    );
  } else if (ice && (ice.hasSrflx || ice.hasRelay)) {
    recs.push(
      'Tudo pronto para P2P entre aparelhos e redes distintas (STUN srflx / TURN relay operando normalmente).',
    );
  }

  if (recs.length === 0) {
    recs.push(
      'Execute o diagnóstico completo para testar hardware local e coleta de candidatos STUN/ICE em tempo real.',
    );
  }

  return recs;
}

export interface FzlBrowserConnectionProfile {
  windowLabel: string;
  note: string;
}

/**
 * Retorna a janela típica de conexão P2P/ICE e orientações específicas para cada navegador.
 */
export function getBrowserConnectionProfile(
  browserName: FzlBrowserName | string,
): FzlBrowserConnectionProfile {
  switch (browserName) {
    case 'Firefox':
      return {
        windowLabel: '~10–15 s para estabelecer conexão',
        note: 'O Firefox costuma encerrar tentativas sem resposta mais rápido (~10–15 s). Se o outro participante demorar, tente entrar novamente.',
      };
    case 'Brave':
      return {
        windowLabel: '~15–30 s para estabelecer conexão',
        note: 'No Brave, o Escudo (Shields) pode bloquear ou atrasar a conexão. Se não conectar, permita câmera/microfone e reduza a proteção para este site.',
      };
    case 'Safari':
      return {
        windowLabel: '~15–30 s para estabelecer conexão',
        note: 'No Safari (iOS/macOS), é necessário autorizar câmera e microfone após entrar na sala e manter o app em primeiro plano.',
      };
    case 'Edge':
    case 'Chromium/Chrome':
      return {
        windowLabel: '~15–30 s para estabelecer conexão',
        note: 'Navegadores Chromium aguardam cerca de 15–30 s para concluir a conexão e mantêm a tolerância a oscilações por até ~30 s.',
      };
    default:
      return {
        windowLabel: '~15–30 s para estabelecer conexão',
        note: 'Mantenha a aba em primeiro plano e autorize o acesso à câmera e ao microfone quando solicitado.',
      };
  }
}

export function parseInviteExpiration(
  expiresAtParam: string | number | null | undefined,
): number | null {
  if (expiresAtParam === null || expiresAtParam === undefined || expiresAtParam === '') {
    return null;
  }
  const parsed = Number(expiresAtParam);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isInviteExpired(
  expiresAtMs: number | null | undefined,
  nowMs = Date.now(),
): boolean {
  return typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && nowMs > expiresAtMs;
}

export function buildTimedInviteUrl(options: {
  baseUrl: string;
  routePrefix?: string;
  roomId: string;
  ttlMinutes?: number;
  nowMs?: number;
}): { url: string; expiresAt: number | null } {
  const {
    baseUrl,
    routePrefix = '#/reuniao/',
    roomId,
    ttlMinutes = 0,
    nowMs = Date.now(),
  } = options;
  const expiresAt = ttlMinutes > 0 ? nowMs + ttlMinutes * 60_000 : null;
  const roomPart = `${baseUrl}${routePrefix}${encodeURIComponent(roomId)}`;
  return {
    url: expiresAt ? `${roomPart}?exp=${expiresAt}` : roomPart,
    expiresAt,
  };
}

export function generatePeerId(prefix = 'peer'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}
