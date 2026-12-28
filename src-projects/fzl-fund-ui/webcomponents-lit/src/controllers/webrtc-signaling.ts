/**
 * Pluggable WebRTC Signaling Adapters & Serverless Token Codecs
 */
import {
  FzlManualSignalToken,
  FzlSignalingAdapter,
  FzlSignalingMessage,
  FzlSignalingMode,
  generatePeerId,
} from '../components/webrtc/webrtc.types';

function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(token: string): string {
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf-8');
}

/**
 * Codifica um objeto de convite/resposta SDP manual em token Base64URL seguro para copiar/colar ou colocar em links/QR Codes.
 */
export function encodeManualSignalToken(payload: FzlManualSignalToken): string {
  return utf8ToBase64Url(JSON.stringify(payload));
}

/**
 * Extrai e valida um token manual de sinalização WebRTC (token puro ou URL contendo `?webrtcToken=` / `#...webrtcToken=`).
 */
export function decodeManualSignalToken(rawInput: string): FzlManualSignalToken {
  const cleaned = String(rawInput ?? '').trim();
  if (!cleaned) {
    throw new Error('Código de convite ou resposta WebRTC vazio.');
  }

  let candidate = cleaned;
  const paramMatch = cleaned.match(/[?&#]webrtcToken=([^&#\s]+)/i);
  if (paramMatch?.[1]) {
    candidate = decodeURIComponent(paramMatch[1]);
  }
  candidate = candidate.replace(/\s+/g, '');

  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlToUtf8(candidate));
  } catch {
    throw new Error('Código WebRTC inválido ou corrompido. Verifique se o texto foi copiado por completo.');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('sdp' in parsed) ||
    !('role' in parsed)
  ) {
    throw new Error('Código WebRTC não contém oferta ou resposta SDP válida.');
  }

  const obj = parsed as FzlManualSignalToken;
  if (obj.role !== 'offer' && obj.role !== 'answer') {
    throw new Error('Tipo de sinalização WebRTC inválido (esperado "offer" ou "answer").');
  }
  if (!obj.sdp || typeof obj.sdp.sdp !== 'string' || !obj.sdp.type) {
    throw new Error('Sessão SDP ausente ou malformada no código WebRTC.');
  }

  return obj;
}

export interface BroadcastChannelAdapterOptions {
  localPeerId?: string;
  roomId?: string;
  BroadcastChannelCtor?: typeof BroadcastChannel;
}

/**
 * Adaptador de sinalização usando `BroadcastChannel` — conecta instantaneamente duas abas/janelas
 * na mesma origem, ideal para demonstrações, playground e testes locais sem backend.
 */
export class BroadcastChannelSignalingAdapter implements FzlSignalingAdapter {
  readonly kind: FzlSignalingMode = 'broadcast';
  readonly localPeerId: string;
  private readonly _ChannelCtor?: typeof BroadcastChannel;
  private readonly _handlers = new Set<(msg: FzlSignalingMessage) => void>();
  private _channel: BroadcastChannel | null = null;
  private _roomId: string;
  private _connected = false;
  private _onMessage = (event: MessageEvent<FzlSignalingMessage>) => {
    const msg = event?.data;
    if (!msg || typeof msg !== 'object' || !msg.type) return;
    if (msg.senderId === this.localPeerId) return;
    if (msg.targetId && msg.targetId !== this.localPeerId) return;
    for (const handler of [...this._handlers]) {
      handler(msg);
    }
  };

  constructor(options: BroadcastChannelAdapterOptions = {}) {
    this.localPeerId = options.localPeerId || generatePeerId('bc');
    this._roomId = options.roomId || 'default';
    this._ChannelCtor =
      options.BroadcastChannelCtor ??
      (typeof globalThis !== 'undefined' && typeof globalThis.BroadcastChannel === 'function'
        ? globalThis.BroadcastChannel
        : undefined);
  }

  get connected(): boolean {
    return this._connected;
  }

  get roomId(): string {
    return this._roomId;
  }

  async connect(roomId?: string): Promise<void> {
    if (!this._ChannelCtor) {
      throw new Error('BroadcastChannel não é suportado neste navegador/ambiente.');
    }
    if (roomId) this._roomId = roomId;
    await this.disconnect();
    this._channel = new this._ChannelCtor(`fzl-webrtc:${this._roomId}`);
    this._channel.addEventListener('message', this._onMessage as EventListener);
    this._connected = true;
    this.send({
      type: 'peer-ready',
      roomId: this._roomId,
      senderId: this.localPeerId,
      timestamp: Date.now(),
    });
  }

  async disconnect(): Promise<void> {
    if (this._channel) {
      this._channel.removeEventListener('message', this._onMessage as EventListener);
      this._channel.close();
      this._channel = null;
    }
    this._connected = false;
  }

  send(message: FzlSignalingMessage): void {
    if (!this._channel || !this._connected) return;
    this._channel.postMessage({
      ...message,
      roomId: message.roomId ?? this._roomId,
      senderId: message.senderId ?? this.localPeerId,
      timestamp: message.timestamp ?? Date.now(),
    });
  }

  subscribe(handler: (msg: FzlSignalingMessage) => void): () => void {
    this._handlers.add(handler);
    return () => {
      this._handlers.delete(handler);
    };
  }
}

/**
 * Adaptador para troca manual/serverless (copiar e colar link/código SDP).
 * Permite conectar dois aparelhos distintos pelo GitHub Pages sem nenhum servidor.
 */
export class ManualInviteSignalingAdapter implements FzlSignalingAdapter {
  readonly kind: FzlSignalingMode = 'manual';
  private readonly _handlers = new Set<(msg: FzlSignalingMessage) => void>();
  private readonly _outbound: FzlSignalingMessage[] = [];
  private _connected = false;
  private _roomId = 'manual';

  get connected(): boolean {
    return this._connected;
  }

  get roomId(): string {
    return this._roomId;
  }

  get sentMessages(): readonly FzlSignalingMessage[] {
    return this._outbound;
  }

  async connect(roomId = 'manual'): Promise<void> {
    this._roomId = roomId;
    this._connected = true;
  }

  async disconnect(): Promise<void> {
    this._connected = false;
  }

  send(message: FzlSignalingMessage): void {
    this._outbound.push(message);
  }

  emitIncoming(message: FzlSignalingMessage): void {
    for (const handler of [...this._handlers]) {
      handler(message);
    }
  }

  subscribe(handler: (msg: FzlSignalingMessage) => void): () => void {
    this._handlers.add(handler);
    return () => {
      this._handlers.delete(handler);
    };
  }
}

export interface WebSocketAdapterOptions {
  url: string;
  localPeerId?: string;
  roomId?: string;
  WebSocketCtor?: typeof WebSocket;
}

/**
 * Adaptador de sinalização via WebSocket (`wss://` ou `ws://`), compatível com servidores de salas
 * que encaminhem mensagens JSON `{ type, roomId, senderId, targetId, sdp, candidate }`.
 */
export class WebSocketSignalingAdapter implements FzlSignalingAdapter {
  readonly kind: FzlSignalingMode = 'websocket';
  readonly url: string;
  readonly localPeerId: string;
  private readonly _WsCtor?: typeof WebSocket;
  private readonly _handlers = new Set<(msg: FzlSignalingMessage) => void>();
  private readonly _queue: string[] = [];
  private _ws: WebSocket | null = null;
  private _roomId: string;
  private _connected = false;

  constructor(options: WebSocketAdapterOptions) {
    if (!options?.url || typeof options.url !== 'string') {
      throw new Error('WebSocketSignalingAdapter requer uma URL válida (wss:// ou ws://).');
    }
    this.url = options.url;
    this.localPeerId = options.localPeerId || generatePeerId('ws');
    this._roomId = options.roomId || 'default';
    this._WsCtor =
      options.WebSocketCtor ??
      (typeof globalThis !== 'undefined' && typeof globalThis.WebSocket === 'function'
        ? globalThis.WebSocket
        : undefined);
  }

  get connected(): boolean {
    return this._connected;
  }

  async connect(roomId?: string): Promise<void> {
    if (!this._WsCtor) {
      throw new Error('WebSocket não é suportado neste ambiente.');
    }
    if (roomId) this._roomId = roomId;
    await this.disconnect();

    const targetUrl = this.url.includes('room=')
      ? this.url
      : `${this.url}${this.url.includes('?') ? '&' : '?'}room=${encodeURIComponent(this._roomId)}&peerId=${encodeURIComponent(this.localPeerId)}`;

    await new Promise<void>((resolve, reject) => {
      const ws = new this._WsCtor!(targetUrl);
      this._ws = ws;
      let settled = false;

      const onOpen = () => {
        this._connected = true;
        this.send({
          type: 'peer-ready',
          roomId: this._roomId,
          senderId: this.localPeerId,
          timestamp: Date.now(),
        });
        while (this._queue.length > 0 && ws.readyState === 1) {
          const item = this._queue.shift();
          if (item) ws.send(item);
        }
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      const onMessage = (event: MessageEvent<string>) => {
        try {
          const msg = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (!msg || typeof msg !== 'object' || !msg.type) return;
          if (msg.senderId === this.localPeerId) return;
          if (msg.targetId && msg.targetId !== this.localPeerId) return;
          for (const handler of [...this._handlers]) {
            handler(msg as FzlSignalingMessage);
          }
        } catch {
          // Ignora pacotes não-JSON ou malformados no barramento.
        }
      };

      const onError = () => {
        if (!settled) {
          settled = true;
          reject(new Error(`Falha ao conectar ao servidor de sinalização WebSocket (${this.url}).`));
        }
      };

      const onClose = () => {
        this._connected = false;
      };

      ws.addEventListener('open', onOpen);
      ws.addEventListener('message', onMessage as EventListener);
      ws.addEventListener('error', onError);
      ws.addEventListener('close', onClose);
    });
  }

  async disconnect(): Promise<void> {
    this._connected = false;
    this._queue.length = 0;
    if (this._ws) {
      try {
        this._ws.close();
      } catch {
        // Ignora erro ao fechar socket já encerrado.
      }
      this._ws = null;
    }
  }

  send(message: FzlSignalingMessage): void {
    const serialized = JSON.stringify({
      ...message,
      roomId: message.roomId ?? this._roomId,
      senderId: message.senderId ?? this.localPeerId,
      timestamp: message.timestamp ?? Date.now(),
    });
    if (!this._ws) return;
    if (this._ws.readyState === 0) {
      this._queue.push(serialized);
      return;
    }
    if (this._ws.readyState === 1) {
      this._ws.send(serialized);
    }
  }

  subscribe(handler: (msg: FzlSignalingMessage) => void): () => void {
    this._handlers.add(handler);
    return () => {
      this._handlers.delete(handler);
    };
  }
}

export interface CustomSignalingAdapterHooks {
  connect?: (roomId?: string) => Promise<void> | void;
  disconnect?: () => Promise<void> | void;
  send: (message: FzlSignalingMessage) => Promise<void> | void;
  subscribe: (handler: (msg: FzlSignalingMessage) => void) => () => void;
}

/**
 * Adaptador livre para integrar REST+SSE, Supabase Realtime, Firebase ou protocolos proprietários.
 */
export class CustomSignalingAdapter implements FzlSignalingAdapter {
  readonly kind: FzlSignalingMode = 'custom';
  private readonly _hooks: CustomSignalingAdapterHooks;
  private _connected = false;

  constructor(hooks: CustomSignalingAdapterHooks) {
    if (!hooks || typeof hooks.send !== 'function' || typeof hooks.subscribe !== 'function') {
      throw new Error('CustomSignalingAdapter exige callbacks send() e subscribe().');
    }
    this._hooks = hooks;
  }

  get connected(): boolean {
    return this._connected;
  }

  async connect(roomId?: string): Promise<void> {
    await this._hooks.connect?.(roomId);
    this._connected = true;
  }

  async disconnect(): Promise<void> {
    await this._hooks.disconnect?.();
    this._connected = false;
  }

  send(message: FzlSignalingMessage): Promise<void> | void {
    return this._hooks.send(message);
  }

  subscribe(handler: (msg: FzlSignalingMessage) => void): () => void {
    return this._hooks.subscribe(handler);
  }
}

export interface SupabasePresenceParticipant {
  peerId: string;
  displayName?: string;
  joinedAt?: number;
}

export interface SupabaseRealtimeChannelLike {
  on(
    type: string,
    filter: { event: string },
    callback: (payload: { payload: FzlSignalingMessage }) => void,
  ): SupabaseRealtimeChannelLike;
  subscribe(callback: (status: string, err?: Error) => void): SupabaseRealtimeChannelLike;
  send(message: { type: string; event: string; payload: FzlSignalingMessage }): unknown;
  track?(payload: SupabasePresenceParticipant): Promise<unknown> | unknown;
  presenceState?(): Record<string, SupabasePresenceParticipant[]>;
}

export interface SupabaseRealtimeClientLike {
  channel(
    name: string,
    opts?: {
      config?: {
        broadcast?: { self?: boolean };
        presence?: { key?: string };
      };
    },
  ): SupabaseRealtimeChannelLike;
  removeChannel(channel: SupabaseRealtimeChannelLike): Promise<unknown> | unknown;
}

export interface SupabaseSignalingAdapterOptions {
  supabase: SupabaseRealtimeClientLike | null;
  localPeerId?: string;
  displayName?: string;
  roomId?: string;
  channelPrefix?: string;
  onLog?: ((message: string) => void) | null;
  onPresenceChange?: ((participants: SupabasePresenceParticipant[]) => void) | null;
}

/**
 * Adaptador de sinalização em tempo real utilizando Supabase Realtime Broadcast (+ Presence opcional)
 * para conectar dois participantes em dispositivos ou redes distintas sem backend dedicado.
 */
export function createSupabaseSignalingAdapter(
  options: SupabaseSignalingAdapterOptions,
): FzlSignalingAdapter & {
  readonly roomId: string;
  readonly localPeerId: string;
  getParticipants(): SupabasePresenceParticipant[];
} {
  const {
    supabase,
    localPeerId,
    displayName = 'Participante',
    roomId = 'sala',
    channelPrefix = 'fzl-webrtc-meeting',
    onLog = null,
    onPresenceChange = null,
  } = options;

  const handlers = new Set<(msg: FzlSignalingMessage) => void>();
  let channel: SupabaseRealtimeChannelLike | null = null;
  let connected = false;
  let currentRoomId = roomId;
  let ownPeerId = localPeerId || generatePeerId('peer');
  let participants: SupabasePresenceParticipant[] = [];

  const log = (msg: string) => {
    onLog?.(msg);
  };

  const syncPresence = () => {
    if (!channel?.presenceState) return;
    const state = channel.presenceState();
    const list: SupabasePresenceParticipant[] = [];
    for (const entries of Object.values(state)) {
      if (Array.isArray(entries) && entries[0]) {
        list.push(entries[0]);
      }
    }
    participants = list;
    onPresenceChange?.(list);
  };

  const dispatch = (msg: FzlSignalingMessage) => {
    if (!msg || typeof msg !== 'object' || !msg.type) return;
    if (msg.senderId && msg.senderId === ownPeerId) return;
    if (msg.targetId && msg.targetId !== ownPeerId) return;
    log(`← sinal recebido: ${msg.type} (de ${msg.senderId || 'desconhecido'})`);
    for (const handler of [...handlers]) {
      handler(msg);
    }
  };

  return {
    kind: 'custom',
    get connected() {
      return connected;
    },
    get roomId() {
      return currentRoomId;
    },
    get localPeerId() {
      return ownPeerId;
    },
    getParticipants() {
      return participants;
    },
    async connect(nextRoomId?: string) {
      if (!supabase) {
        log('ERRO: Cliente Supabase não configurado.');
        throw new Error('Serviço de sala online indisponível no momento.');
      }
      if (nextRoomId) currentRoomId = nextRoomId;
      await this.disconnect();

      log(`Conectando ao canal da sala "${currentRoomId}" (peerId=${ownPeerId})...`);

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const ch = supabase.channel(`${channelPrefix}:${currentRoomId}`, {
          config: {
            broadcast: { self: false },
            presence: { key: ownPeerId },
          },
        });
        ch.on('broadcast', { event: 'signal' }, ({ payload }) => {
          dispatch(payload);
        });
        ch.on('presence', { event: 'sync' }, () => {
          syncPresence();
        });
        ch.subscribe((status, err) => {
          log(`Status do canal Realtime: ${status}${err ? ` (${err.message || err})` : ''}`);
          if (status === 'SUBSCRIBED') {
            channel = ch;
            connected = true;
            void ch.track?.({
              peerId: ownPeerId,
              displayName,
              joinedAt: Date.now(),
            });
            this.send({
              type: 'peer-ready',
              roomId: currentRoomId,
              senderId: ownPeerId,
              timestamp: Date.now(),
            });
            if (!settled) {
              settled = true;
              resolve();
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            if (!settled) {
              settled = true;
              reject(new Error(`Não foi possível conectar à sala online (${status}).`));
            }
          }
        });
      });
    },
    async disconnect() {
      if (channel && supabase) {
        log(`Desconectando do canal "${currentRoomId}"...`);
        try {
          await supabase.removeChannel(channel);
        } catch {
          // Ignora erro ao remover canal já encerrado
        }
        channel = null;
      }
      participants = [];
      onPresenceChange?.([]);
      connected = false;
    },
    send(message: FzlSignalingMessage) {
      if (!channel || !connected) {
        log(`AVISO: tentativa de enviar "${message?.type}" sem canal conectado.`);
        return;
      }
      if (message?.senderId && message.senderId !== ownPeerId) {
        ownPeerId = message.senderId;
      }
      const payload: FzlSignalingMessage = {
        ...message,
        roomId: message.roomId ?? currentRoomId,
        senderId: message.senderId ?? ownPeerId,
        timestamp: message.timestamp ?? Date.now(),
      };
      if (payload.type !== 'candidate') {
        log(`→ sinal enviado: ${payload.type}${payload.targetId ? ` (para ${payload.targetId})` : ''}`);
      }
      channel.send({
        type: 'broadcast',
        event: 'signal',
        payload,
      });
    },
    subscribe(handler: (msg: FzlSignalingMessage) => void) {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
  };
}
