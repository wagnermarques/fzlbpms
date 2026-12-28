/**
 * @license
 * FZL Software — FzlWebRtcController
 * Headless Reactive Controller com W3C Perfect Negotiation, mídia local/remota,
 * compartilhamento de tela (`replaceTrack`) e `RTCDataChannel` (chat, JSON e arquivos).
 */
import { FzlBaseController, FzlControllerHost } from './base.controller';
import {
  FzlMediaDeviceGroup,
  FzlSignalingAdapter,
  FzlSignalingMessage,
  FzlWebRtcChatMessage,
  FzlWebRtcConnectionState,
  FzlWebRtcErrorInfo,
  FzlWebRtcFileTransfer,
  generatePeerId,
  parseIceServers,
} from '../components/webrtc/webrtc.types';
import {
  BroadcastChannelSignalingAdapter,
  decodeManualSignalToken,
  encodeManualSignalToken,
  WebSocketSignalingAdapter,
} from './webrtc-signaling';

const FILE_CHUNK_SIZE = 16384;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

export interface FzlWebRtcControllerOptions {
  localPeerId?: string;
  iceServers?: string | RTCIceServer[];
  polite?: boolean;
  enableDataChannel?: boolean;
  iceGatheringTimeoutMs?: number;
  createPeerConnection?: (config: RTCConfiguration) => RTCPeerConnection;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  getDisplayMedia?: (constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>;
  enumerateDevices?: () => Promise<MediaDeviceInfo[]>;
  BroadcastChannelCtor?: typeof BroadcastChannel;
  WebSocketCtor?: typeof WebSocket;
}

export interface FzlWebRtcMediaStartOptions {
  audio?: boolean | MediaTrackConstraints;
  video?: boolean | MediaTrackConstraints;
  audioDeviceId?: string;
  videoDeviceId?: string;
  facingMode?: 'user' | 'environment';
}

interface IncomingFileBuffer {
  meta: FzlWebRtcFileTransfer;
  totalChunks: number;
  chunks: Array<Uint8Array | undefined>;
  receivedCount: number;
}

export class FzlWebRtcController extends FzlBaseController {
  readonly localPeerId: string;

  private _iceServers: RTCIceServer[];
  private _explicitPolite?: boolean;
  private _enableDataChannel: boolean;
  private _iceGatheringTimeoutMs: number;

  private readonly _createPeerConnection: (config: RTCConfiguration) => RTCPeerConnection;
  private readonly _getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  private readonly _getDisplayMedia: (constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>;
  private readonly _enumerateDevices: () => Promise<MediaDeviceInfo[]>;
  private readonly _BroadcastChannelCtor?: typeof BroadcastChannel;
  private readonly _WebSocketCtor?: typeof WebSocket;

  private _pc: RTCPeerConnection | null = null;
  private _dataChannel: RTCDataChannel | null = null;
  private _adapter: FzlSignalingAdapter | null = null;
  private _unsubAdapter: (() => void) | null = null;

  private _remotePeerId: string | null = null;
  private _roomId = '';
  private _connectionState: FzlWebRtcConnectionState = 'idle';
  private _iceConnectionState: RTCIceConnectionState = 'new';
  private _localStream: MediaStream | null = null;
  private _cameraStream: MediaStream | null = null;
  private _screenStream: MediaStream | null = null;
  private _remoteStream: MediaStream | null = null;
  private _audioEnabled = true;
  private _videoEnabled = true;
  private _screenSharing = false;
  private _facingMode: 'user' | 'environment' = 'user';
  private _dataChannelOpen = false;
  private _makingOffer = false;
  private _ignoreOffer = false;
  private _hasOffered = false;
  private _pendingCandidates: RTCIceCandidateInit[] = [];
  private _messages: FzlWebRtcChatMessage[] = [];
  private _fileTransfers: FzlWebRtcFileTransfer[] = [];
  private _incomingFiles = new Map<string, IncomingFileBuffer>();
  private _lastError: FzlWebRtcErrorInfo | null = null;

  constructor(host?: FzlControllerHost | null, options: FzlWebRtcControllerOptions = {}) {
    super(host);
    this.localPeerId = options.localPeerId || generatePeerId('fzl');
    this._iceServers = parseIceServers(options.iceServers);
    this._explicitPolite = options.polite;
    this._enableDataChannel = options.enableDataChannel ?? true;
    this._iceGatheringTimeoutMs = options.iceGatheringTimeoutMs ?? 2000;
    this._BroadcastChannelCtor = options.BroadcastChannelCtor;
    this._WebSocketCtor = options.WebSocketCtor;

    this._createPeerConnection =
      options.createPeerConnection ??
      ((config) => {
        if (typeof globalThis.RTCPeerConnection !== 'function') {
          throw new Error('RTCPeerConnection não é suportado neste navegador/ambiente.');
        }
        return new globalThis.RTCPeerConnection(config);
      });

    this._getUserMedia =
      options.getUserMedia ??
      ((constraints) => {
        if (!navigator?.mediaDevices?.getUserMedia) {
          throw new Error('navigator.mediaDevices.getUserMedia não é suportado neste contexto (requer HTTPS).');
        }
        return navigator.mediaDevices.getUserMedia(constraints);
      });

    this._getDisplayMedia =
      options.getDisplayMedia ??
      ((constraints) => {
        if (!navigator?.mediaDevices?.getDisplayMedia) {
          throw new Error('Compartilhamento de tela (getDisplayMedia) não é suportado neste navegador.');
        }
        return navigator.mediaDevices.getDisplayMedia(constraints);
      });

    this._enumerateDevices =
      options.enumerateDevices ??
      (async () => {
        if (!navigator?.mediaDevices?.enumerateDevices) return [];
        return navigator.mediaDevices.enumerateDevices();
      });
  }

  get remotePeerId(): string | null {
    return this._remotePeerId;
  }

  get roomId(): string {
    return this._roomId;
  }

  get connectionState(): FzlWebRtcConnectionState {
    return this._connectionState;
  }

  get iceConnectionState(): RTCIceConnectionState {
    return this._iceConnectionState;
  }

  get localStream(): MediaStream | null {
    return this._localStream;
  }

  get remoteStream(): MediaStream | null {
    return this._remoteStream;
  }

  get audioEnabled(): boolean {
    return this._audioEnabled;
  }

  get videoEnabled(): boolean {
    return this._videoEnabled;
  }

  get screenSharing(): boolean {
    return this._screenSharing;
  }

  get facingMode(): 'user' | 'environment' {
    return this._facingMode;
  }

  get dataChannelOpen(): boolean {
    return this._dataChannelOpen;
  }

  get messages(): readonly FzlWebRtcChatMessage[] {
    return this._messages;
  }

  get fileTransfers(): readonly FzlWebRtcFileTransfer[] {
    return this._fileTransfers;
  }

  get lastError(): FzlWebRtcErrorInfo | null {
    return this._lastError;
  }

  setIceServers(servers: string | RTCIceServer[]): void {
    this._iceServers = parseIceServers(servers);
  }

  override hostDisconnected(): void {
    super.hostDisconnected();
    void this.hangup();
  }

  private _reportError(phase: string, err: unknown): void {
    const info: FzlWebRtcErrorInfo = {
      name: err instanceof Error ? err.name : 'WebRtcError',
      message: err instanceof Error ? err.message : String(err),
      phase,
    };
    this._lastError = info;
    this.emitHostEvent('fzl-webrtc-error', info);
    this.notifyChange();
  }

  private _isPolite(remoteId?: string | null): boolean {
    if (this._explicitPolite !== undefined) return this._explicitPolite;
    if (!remoteId) return false;
    return this.localPeerId < remoteId;
  }

  private _ensurePeerConnection(): RTCPeerConnection {
    if (this._pc) return this._pc;

    const pc = this._createPeerConnection({ iceServers: this._iceServers });
    this._pc = pc;
    this._connectionState = 'connecting';

    if (this._localStream) {
      for (const track of this._localStream.getTracks?.() ?? []) {
        pc.addTrack(track, this._localStream);
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && this._adapter?.connected) {
        const serialized =
          typeof event.candidate.toJSON === 'function'
            ? event.candidate.toJSON()
            : (event.candidate as RTCIceCandidateInit);
        void this._adapter.send({
          type: 'candidate',
          roomId: this._roomId,
          senderId: this.localPeerId,
          targetId: this._remotePeerId ?? undefined,
          candidate: serialized,
        });
      }
    };

    pc.ontrack = (event) => {
      const incomingStream = event.streams?.[0];
      if (incomingStream) {
        this._remoteStream = incomingStream;
      } else if (event.track) {
        if (!this._remoteStream && typeof MediaStream === 'function') {
          this._remoteStream = new MediaStream([event.track]);
        } else if (this._remoteStream && typeof this._remoteStream.addTrack === 'function') {
          this._remoteStream.addTrack(event.track);
        }
      }
      this.notifyChange();
    };

    pc.ondatachannel = (event) => {
      if (event?.channel) {
        this._attachDataChannel(event.channel);
      }
    };

    pc.oniceconnectionstatechange = () => {
      this._iceConnectionState = pc.iceConnectionState;
      this.notifyChange();
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === 'connected') {
        this._connectionState = 'connected';
        this.emitHostEvent('fzl-webrtc-peer-connected', {
          peerId: this._remotePeerId,
          roomId: this._roomId,
        });
      } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        this._connectionState = state;
        this.emitHostEvent('fzl-webrtc-peer-disconnected', {
          peerId: this._remotePeerId,
          reason: state,
        });
      } else if (state === 'connecting' || state === 'new') {
        this._connectionState = 'connecting';
      }
      this.notifyChange();
    };

    pc.onnegotiationneeded = () => {
      if (this._adapter && this._adapter.kind !== 'manual' && this._remotePeerId) {
        void this._initiateOffer();
      }
    };

    this.notifyChange();
    return pc;
  }

  private _ensureDataChannel(): RTCDataChannel | null {
    if (!this._enableDataChannel) return null;
    if (this._dataChannel && this._dataChannel.readyState !== 'closed') {
      return this._dataChannel;
    }
    const pc = this._ensurePeerConnection();
    const channel = pc.createDataChannel('fzl-data');
    this._attachDataChannel(channel);
    return channel;
  }

  private _attachDataChannel(channel: RTCDataChannel): void {
    this._dataChannel = channel;
    this._dataChannelOpen = channel.readyState === 'open';

    channel.onopen = () => {
      this._dataChannelOpen = true;
      if (this._connectionState === 'connecting') {
        this._connectionState = 'connected';
        this.emitHostEvent('fzl-webrtc-peer-connected', {
          peerId: this._remotePeerId,
          roomId: this._roomId,
        });
      }
      this.notifyChange();
    };

    channel.onclose = () => {
      this._dataChannelOpen = false;
      this.notifyChange();
    };

    channel.onerror = (ev) => {
      this._reportError('data-channel', ev);
    };

    channel.onmessage = (event) => {
      this._handleDataMessage(event.data);
    };

    this.notifyChange();
  }

  private _handleDataMessage(raw: unknown): void {
    if (typeof raw !== 'string') return;
    let packet: Record<string, unknown>;
    try {
      packet = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const kind = packet.kind;
    if (kind === 'chat') {
      const msg: FzlWebRtcChatMessage = {
        id: String(packet.id ?? `${Date.now()}`),
        senderId: String(packet.senderId ?? this._remotePeerId ?? 'remote'),
        senderName: String(packet.senderName ?? 'Participante'),
        text: String(packet.text ?? ''),
        timestamp: Number(packet.timestamp ?? Date.now()),
        self: false,
      };
      this._messages = [...this._messages, msg];
      this.emitHostEvent('fzl-webrtc-message', msg);
      this.notifyChange();
      return;
    }

    if (kind === 'json') {
      this.emitHostEvent('fzl-webrtc-data', {
        topic: String(packet.topic ?? 'default'),
        data: packet.data,
        senderId: packet.senderId,
        timestamp: Number(packet.timestamp ?? Date.now()),
      });
      return;
    }

    if (kind === 'file-meta') {
      const id = String(packet.id);
      const transfer: FzlWebRtcFileTransfer = {
        id,
        name: String(packet.name ?? 'arquivo'),
        size: Number(packet.size ?? 0),
        mimeType: String(packet.mimeType ?? 'application/octet-stream'),
        progress: 0,
        direction: 'incoming',
        completed: false,
        timestamp: Date.now(),
      };
      const totalChunks = Math.max(1, Number(packet.totalChunks ?? 1));
      this._incomingFiles.set(id, {
        meta: transfer,
        totalChunks,
        chunks: new Array(totalChunks),
        receivedCount: 0,
      });
      this._fileTransfers = [...this._fileTransfers, transfer];
      this.notifyChange();
      return;
    }

    if (kind === 'file-chunk') {
      const id = String(packet.id);
      const buf = this._incomingFiles.get(id);
      if (!buf) return;
      const idx = Number(packet.index ?? 0);
      const bytes = base64ToBytes(String(packet.data ?? ''));
      if (!buf.chunks[idx]) buf.receivedCount++;
      buf.chunks[idx] = bytes;
      const progress = Math.round((buf.receivedCount / buf.totalChunks) * 100);
      buf.meta = { ...buf.meta, progress };
      this._fileTransfers = this._fileTransfers.map((t) => (t.id === id ? buf.meta : t));
      this.emitHostEvent('fzl-webrtc-file-progress', buf.meta);
      this.notifyChange();
      return;
    }

    if (kind === 'file-complete') {
      const id = String(packet.id);
      const buf = this._incomingFiles.get(id);
      if (!buf) return;
      const parts = buf.chunks.filter((c): c is Uint8Array => Boolean(c));
      const blob = new Blob(parts as BlobPart[], { type: buf.meta.mimeType });
      const url = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(blob)
        : undefined;
      const completedTransfer: FzlWebRtcFileTransfer = {
        ...buf.meta,
        progress: 100,
        completed: true,
        blob,
        url,
      };
      this._incomingFiles.delete(id);
      this._fileTransfers = this._fileTransfers.map((t) => (t.id === id ? completedTransfer : t));
      this.emitHostEvent('fzl-webrtc-file-received', completedTransfer);
      this.notifyChange();
    }
  }

  private async _flushPendingCandidates(): Promise<void> {
    if (!this._pc || !this._pc.remoteDescription) return;
    const queued = [...this._pendingCandidates];
    this._pendingCandidates.length = 0;
    for (const candidate of queued) {
      try {
        await this._pc.addIceCandidate(candidate);
      } catch (err) {
        if (!this._ignoreOffer) {
          this._reportError('ice-candidate', err);
        }
      }
    }
  }

  private async _initiateOffer(): Promise<void> {
    const pc = this._ensurePeerConnection();
    this._ensureDataChannel();
    if (this._makingOffer) return;
    try {
      this._makingOffer = true;
      this._hasOffered = true;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._adapter?.send({
        type: 'offer',
        roomId: this._roomId,
        senderId: this.localPeerId,
        targetId: this._remotePeerId ?? undefined,
        sdp: pc.localDescription ?? offer,
      });
    } catch (err) {
      this._reportError('offer', err);
    } finally {
      this._makingOffer = false;
    }
  }

  private async _handleSignalingMessage(msg: FzlSignalingMessage): Promise<void> {
    if (!msg || msg.senderId === this.localPeerId) return;

    if (msg.type === 'peer-ready') {
      this._remotePeerId = msg.senderId;
      const payloadObj = msg.payload as { reply?: boolean } | undefined;
      if (!payloadObj?.reply && this._adapter?.connected) {
        void this._adapter.send({
          type: 'peer-ready',
          roomId: this._roomId,
          senderId: this.localPeerId,
          targetId: msg.senderId,
          payload: { reply: true },
        });
      }
      if (!this._isPolite(msg.senderId) && !this._hasOffered && (!this._pc || this._pc.signalingState === 'stable')) {
        await this._initiateOffer();
      }
      this.notifyChange();
      return;
    }

    if (msg.type === 'hangup') {
      await this.hangup({ notifyPeer: false });
      return;
    }

    const pc = this._ensurePeerConnection();

    if (msg.type === 'offer' && msg.sdp) {
      this._remotePeerId = msg.senderId;
      const polite = this._isPolite(msg.senderId);
      const offerCollision = this._makingOffer || pc.signalingState !== 'stable';
      this._ignoreOffer = !polite && offerCollision;
      if (this._ignoreOffer) {
        return;
      }

      try {
        if (offerCollision && typeof pc.setLocalDescription === 'function') {
          await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        }
        await pc.setRemoteDescription(msg.sdp);
        await this._flushPendingCandidates();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await this._adapter?.send({
          type: 'answer',
          roomId: this._roomId,
          senderId: this.localPeerId,
          targetId: msg.senderId,
          sdp: pc.localDescription ?? answer,
        });
      } catch (err) {
        this._reportError('answer', err);
      }
      this.notifyChange();
      return;
    }

    if (msg.type === 'answer' && msg.sdp) {
      this._remotePeerId = msg.senderId;
      try {
        await pc.setRemoteDescription(msg.sdp);
        await this._flushPendingCandidates();
      } catch (err) {
        this._reportError('remote-answer', err);
      }
      this.notifyChange();
      return;
    }

    if (msg.type === 'candidate' && msg.candidate) {
      if (!pc.remoteDescription) {
        this._pendingCandidates.push(msg.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(msg.candidate);
      } catch (err) {
        if (!this._ignoreOffer) {
          this._reportError('ice-candidate', err);
        }
      }
    }
  }

  private async _waitForIceGatheringComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        pc.removeEventListener?.('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      const timer = setTimeout(finish, this._iceGatheringTimeoutMs);
      pc.addEventListener?.('icegatheringstatechange', onChange);
    });
  }

  /**
   * Conecta utilizando qualquer adaptador de sinalização compatível com `FzlSignalingAdapter`.
   */
  async connectWithAdapter(adapter: FzlSignalingAdapter, roomId = 'sala-fzl'): Promise<void> {
    this._unsubAdapter?.();
    if (this._adapter && this._adapter !== adapter) {
      await this._adapter.disconnect().catch(() => {});
    }
    this._adapter = adapter;
    this._roomId = roomId;
    this._lastError = null;
    this._hasOffered = false;
    this._ensurePeerConnection();
    this._unsubAdapter = adapter.subscribe((msg) => {
      void this._handleSignalingMessage(msg);
    });
    this.emitHostEvent('fzl-webrtc-call-start', { roomId, mode: adapter.kind });
    await adapter.connect(roomId);
    this.notifyChange();
  }

  /**
   * Conecta usando `BroadcastChannelSignalingAdapter` (entre abas do mesmo navegador).
   */
  async connectBroadcast(roomId = 'sala-fzl'): Promise<BroadcastChannelSignalingAdapter> {
    const adapter = new BroadcastChannelSignalingAdapter({
      localPeerId: this.localPeerId,
      roomId,
      BroadcastChannelCtor: this._BroadcastChannelCtor,
    });
    await this.connectWithAdapter(adapter, roomId);
    return adapter;
  }

  /**
   * Conecta usando `WebSocketSignalingAdapter` em uma sala remota (`wss://`).
   */
  async connectWebSocket(url: string, roomId = 'sala-fzl'): Promise<WebSocketSignalingAdapter> {
    const adapter = new WebSocketSignalingAdapter({
      url,
      localPeerId: this.localPeerId,
      roomId,
      WebSocketCtor: this._WebSocketCtor,
    });
    await this.connectWithAdapter(adapter, roomId);
    return adapter;
  }

  /**
   * Modo Serverless (100% estático / GitHub Pages): cria um token de convite Base64URL contendo
   * a oferta SDP e todos os candidatos ICE coletados.
   */
  async createServerlessOffer(
    options: FzlWebRtcMediaStartOptions & { dataChannel?: boolean } = {},
  ): Promise<string> {
    if (options.audio || options.video) {
      await this.startLocalMedia(options);
    }
    const pc = this._ensurePeerConnection();
    if (options.dataChannel !== false && this._enableDataChannel) {
      this._ensureDataChannel();
    }
    this._connectionState = 'connecting';
    this.emitHostEvent('fzl-webrtc-call-start', { roomId: this._roomId || 'manual', mode: 'manual' });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this._waitForIceGatheringComplete(pc);

    this.notifyChange();
    return encodeManualSignalToken({
      v: 1,
      role: 'offer',
      sdp: pc.localDescription ?? offer,
      senderId: this.localPeerId,
      roomId: this._roomId || 'manual',
    });
  }

  /**
   * Modo Serverless (lado convidado): aceita o código de convite SDP e retorna o código de resposta SDP.
   */
  async acceptServerlessOffer(
    offerToken: string,
    options: FzlWebRtcMediaStartOptions = {},
  ): Promise<string> {
    const decoded = decodeManualSignalToken(offerToken);
    if (decoded.role !== 'offer') {
      throw new Error('O código informado não é um convite inicial (role: "offer").');
    }

    if (options.audio || options.video) {
      await this.startLocalMedia(options);
    }

    const pc = this._ensurePeerConnection();
    this._remotePeerId = decoded.senderId ?? 'remote-peer';
    this._roomId = decoded.roomId ?? 'manual';
    this._connectionState = 'connecting';
    this.emitHostEvent('fzl-webrtc-call-start', { roomId: this._roomId, mode: 'manual' });

    await pc.setRemoteDescription(decoded.sdp);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this._waitForIceGatheringComplete(pc);

    this.notifyChange();
    return encodeManualSignalToken({
      v: 1,
      role: 'answer',
      sdp: pc.localDescription ?? answer,
      senderId: this.localPeerId,
      roomId: this._roomId,
    });
  }

  /**
   * Modo Serverless (lado anfitrião): aplica o código de resposta SDP devolvido pelo par.
   */
  async acceptServerlessAnswer(answerToken: string): Promise<void> {
    const decoded = decodeManualSignalToken(answerToken);
    if (decoded.role !== 'answer') {
      throw new Error('O código informado não é uma resposta válida (role: "answer").');
    }
    const pc = this._ensurePeerConnection();
    this._remotePeerId = decoded.senderId ?? this._remotePeerId ?? 'remote-peer';
    await pc.setRemoteDescription(decoded.sdp);
    this.notifyChange();
  }

  /**
   * Inicia captura de áudio e/ou vídeo local e anexa as faixas ao `RTCPeerConnection`.
   */
  async startLocalMedia(options: FzlWebRtcMediaStartOptions = {}): Promise<MediaStream> {
    const { audio = true, video = true, audioDeviceId, videoDeviceId, facingMode } = options;
    if (facingMode) this._facingMode = facingMode;

    const audioConstraint: boolean | MediaTrackConstraints =
      audio && audioDeviceId
        ? { ...(typeof audio === 'object' ? audio : {}), deviceId: { exact: audioDeviceId } }
        : audio;

    const videoConstraint: boolean | MediaTrackConstraints =
      video && videoDeviceId
        ? { ...(typeof video === 'object' ? video : {}), deviceId: { exact: videoDeviceId } }
        : video && facingMode
          ? { ...(typeof video === 'object' ? video : {}), facingMode: { ideal: facingMode } }
          : video;

    try {
      const stream = await this._getUserMedia({ audio: audioConstraint, video: videoConstraint });
      this.stopLocalMedia();
      this._cameraStream = stream;
      this._localStream = stream;
      this._audioEnabled = Boolean(audio);
      this._videoEnabled = Boolean(video);

      if (this._pc) {
        const senders = this._pc.getSenders?.() ?? [];
        for (const track of stream.getTracks?.() ?? []) {
          const matching = senders.find((s) => s.track?.kind === track.kind);
          if (matching && typeof matching.replaceTrack === 'function') {
            await matching.replaceTrack(track);
          } else {
            this._pc.addTrack(track, stream);
          }
        }
      }

      this.notifyChange();
      return stream;
    } catch (err) {
      this._reportError('local-media', err);
      throw err;
    }
  }

  stopLocalMedia(): void {
    for (const track of this._cameraStream?.getTracks?.() ?? []) {
      track.stop?.();
    }
    for (const track of this._screenStream?.getTracks?.() ?? []) {
      track.stop?.();
    }
    this._cameraStream = null;
    this._screenStream = null;
    this._localStream = null;
    this._screenSharing = false;
    this.notifyChange();
  }

  toggleAudio(force?: boolean): boolean {
    const next = force !== undefined ? Boolean(force) : !this._audioEnabled;
    this._audioEnabled = next;
    for (const track of this._localStream?.getAudioTracks?.() ?? []) {
      track.enabled = next;
    }
    this.notifyChange();
    return next;
  }

  toggleVideo(force?: boolean): boolean {
    const next = force !== undefined ? Boolean(force) : !this._videoEnabled;
    this._videoEnabled = next;
    for (const track of this._localStream?.getVideoTracks?.() ?? []) {
      track.enabled = next;
    }
    this.notifyChange();
    return next;
  }

  async switchCamera(): Promise<'user' | 'environment'> {
    const nextFacing = this._facingMode === 'user' ? 'environment' : 'user';
    this._facingMode = nextFacing;
    const newStream = await this._getUserMedia({
      audio: false,
      video: { facingMode: { ideal: nextFacing } },
    });
    const newVideoTrack = newStream.getVideoTracks?.()[0];
    if (newVideoTrack) {
      for (const oldTrack of this._cameraStream?.getVideoTracks?.() ?? []) {
        oldTrack.stop?.();
        this._cameraStream?.removeTrack?.(oldTrack);
      }
      this._cameraStream?.addTrack?.(newVideoTrack);
      if (!this._screenSharing) {
        this._localStream = this._cameraStream ?? newStream;
        const sender = (this._pc?.getSenders?.() ?? []).find((s) => s.track?.kind === 'video');
        if (sender && typeof sender.replaceTrack === 'function') {
          await sender.replaceTrack(newVideoTrack);
        }
      }
    }
    this.notifyChange();
    return nextFacing;
  }

  async startScreenShare(): Promise<MediaStream> {
    try {
      const displayStream = await this._getDisplayMedia({ video: true, audio: false });
      const screenTrack = displayStream.getVideoTracks?.()[0];
      if (!screenTrack) {
        throw new Error('Nenhuma faixa de vídeo retornada pelo compartilhamento de tela.');
      }
      this._screenStream = displayStream;
      this._screenSharing = true;
      this._localStream = displayStream;

      const sender = (this._pc?.getSenders?.() ?? []).find((s) => s.track?.kind === 'video');
      if (sender && typeof sender.replaceTrack === 'function') {
        await sender.replaceTrack(screenTrack);
      } else if (this._pc) {
        this._pc.addTrack(screenTrack, displayStream);
      }

      screenTrack.addEventListener?.('ended', () => {
        void this.stopScreenShare();
      });

      this.notifyChange();
      return displayStream;
    } catch (err) {
      this._reportError('screen-share', err);
      throw err;
    }
  }

  async stopScreenShare(): Promise<void> {
    if (!this._screenSharing && !this._screenStream) return;
    for (const track of this._screenStream?.getTracks?.() ?? []) {
      track.stop?.();
    }
    this._screenStream = null;
    this._screenSharing = false;
    this._localStream = this._cameraStream;

    const cameraTrack = this._cameraStream?.getVideoTracks?.()[0] ?? null;
    const sender = (this._pc?.getSenders?.() ?? []).find((s) => s.track?.kind === 'video');
    if (sender && typeof sender.replaceTrack === 'function') {
      await sender.replaceTrack(cameraTrack);
    }
    this.notifyChange();
  }

  async listDevices(): Promise<FzlMediaDeviceGroup> {
    const all = await this._enumerateDevices();
    return {
      audioInputs: all.filter((d) => d.kind === 'audioinput'),
      videoInputs: all.filter((d) => d.kind === 'videoinput'),
      audioOutputs: all.filter((d) => d.kind === 'audiooutput'),
    };
  }

  restartIce(): void {
    this._pc?.restartIce?.();
  }

  sendText(text: string, senderName = 'Eu'): FzlWebRtcChatMessage {
    const cleanText = String(text ?? '').trim();
    if (!cleanText) {
      throw new Error('Mensagem vazia não pode ser enviada.');
    }
    if (!this._dataChannel || this._dataChannel.readyState !== 'open') {
      throw new Error('Canal de dados P2P ainda não está aberto.');
    }
    const msg: FzlWebRtcChatMessage = {
      id: generatePeerId('msg'),
      senderId: this.localPeerId,
      senderName,
      text: cleanText,
      timestamp: Date.now(),
      self: true,
    };
    this._dataChannel.send(JSON.stringify({ kind: 'chat', ...msg }));
    this._messages = [...this._messages, msg];
    this.emitHostEvent('fzl-webrtc-message', msg);
    this.notifyChange();
    return msg;
  }

  sendJson(topic: string, data: unknown): void {
    if (!this._dataChannel || this._dataChannel.readyState !== 'open') {
      throw new Error('Canal de dados P2P ainda não está aberto.');
    }
    this._dataChannel.send(
      JSON.stringify({
        kind: 'json',
        topic,
        senderId: this.localPeerId,
        data,
        timestamp: Date.now(),
      }),
    );
  }

  async sendFile(
    file: Blob & { name?: string },
    meta?: { name?: string; mimeType?: string },
  ): Promise<FzlWebRtcFileTransfer> {
    if (!this._dataChannel || this._dataChannel.readyState !== 'open') {
      throw new Error('Canal de dados P2P ainda não está aberto.');
    }
    const id = generatePeerId('file');
    const name = meta?.name || file.name || 'arquivo';
    const mimeType = meta?.mimeType || file.type || 'application/octet-stream';
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const totalChunks = Math.max(1, Math.ceil(bytes.byteLength / FILE_CHUNK_SIZE));

    let transfer: FzlWebRtcFileTransfer = {
      id,
      name,
      size: bytes.byteLength,
      mimeType,
      progress: 0,
      direction: 'outgoing',
      completed: false,
      timestamp: Date.now(),
    };
    this._fileTransfers = [...this._fileTransfers, transfer];
    this.notifyChange();

    this._dataChannel.send(
      JSON.stringify({
        kind: 'file-meta',
        id,
        name,
        size: bytes.byteLength,
        mimeType,
        totalChunks,
      }),
    );

    for (let index = 0; index < totalChunks; index++) {
      const start = index * FILE_CHUNK_SIZE;
      const slice = bytes.subarray(start, start + FILE_CHUNK_SIZE);
      this._dataChannel.send(
        JSON.stringify({
          kind: 'file-chunk',
          id,
          index,
          data: bytesToBase64(slice),
        }),
      );
      const progress = Math.round(((index + 1) / totalChunks) * 100);
      transfer = { ...transfer, progress };
      this._fileTransfers = this._fileTransfers.map((t) => (t.id === id ? transfer : t));
      this.emitHostEvent('fzl-webrtc-file-progress', transfer);
    }

    this._dataChannel.send(JSON.stringify({ kind: 'file-complete', id }));
    transfer = { ...transfer, progress: 100, completed: true };
    this._fileTransfers = this._fileTransfers.map((t) => (t.id === id ? transfer : t));
    this.notifyChange();
    return transfer;
  }

  async hangup({ notifyPeer = true }: { notifyPeer?: boolean } = {}): Promise<void> {
    if (notifyPeer && this._adapter?.connected) {
      try {
        await this._adapter.send({
          type: 'hangup',
          roomId: this._roomId,
          senderId: this.localPeerId,
          targetId: this._remotePeerId ?? undefined,
        });
      } catch {
        // Ignora erro se canal de sinalização já fechou.
      }
    }

    this._unsubAdapter?.();
    this._unsubAdapter = null;
    if (this._adapter) {
      await this._adapter.disconnect().catch(() => {});
      this._adapter = null;
    }

    if (this._dataChannel) {
      try {
        this._dataChannel.close();
      } catch {
        // Ignora
      }
      this._dataChannel = null;
    }
    this._dataChannelOpen = false;

    if (this._pc) {
      try {
        this._pc.close();
      } catch {
        // Ignora
      }
      this._pc = null;
    }

    this.stopLocalMedia();
    this._remoteStream = null;
    this._remotePeerId = null;
    this._pendingCandidates.length = 0;
    this._hasOffered = false;

    const hadSession = this._connectionState !== 'idle' && this._connectionState !== 'closed';
    this._connectionState = 'closed';
    if (hadSession) {
      this.emitHostEvent('fzl-webrtc-call-end', {
        roomId: this._roomId,
        reason: notifyPeer ? 'local' : 'remote',
      });
    }
    this.notifyChange();
  }
}
