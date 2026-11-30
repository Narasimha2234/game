import { Platform } from 'react-native';
import { io, Socket } from 'socket.io-client';
import type {
  ConnectionStateListener,
  IRoomService,
  RoomConnectionStatus,
  RoomStateListener,
  ServerHealthResult,
} from './IRoomService';
import type {
  CreateRoomParams,
  JoinRoomParams,
  RoomSnapshot,
  RoomSummaryReport,
} from './types';

function getDefaultServerUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_ROOM_SERVER_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8080'
    : 'http://localhost:8080';
}

interface AckResponse<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  snapshot?: RoomSnapshot;
  summary?: RoomSummaryReport;
  data?: T;
}

interface ActiveSession {
  roomCode: string;
  playerName: string;
  deviceId?: string;
}

export class WebSocketRoomService implements IRoomService {
  private readonly listeners = new Set<RoomStateListener>();
  private readonly connectionListeners = new Set<ConnectionStateListener>();
  private socket: Socket | null = null;
  private snapshot: RoomSnapshot | null = null;
  private connectionStatus: RoomConnectionStatus = 'idle';
  private activeSession: ActiveSession | null = null;
  private readonly serverUrl: string;

  constructor(serverUrl?: string) {
    this.serverUrl = (serverUrl ?? getDefaultServerUrl()).replace(/\/+$/, '');
  }

  subscribe(listener: RoomStateListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeConnection(listener: ConnectionStateListener): () => void {
    this.connectionListeners.add(listener);
    listener(this.connectionStatus);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  getSnapshot(): RoomSnapshot | null {
    return this.snapshot;
  }

  private setConnectionStatus(status: RoomConnectionStatus) {
    if (this.connectionStatus === status) return;
    this.connectionStatus = status;
    for (const listener of this.connectionListeners) {
      listener(status);
    }
  }

  private emitSnapshot() {
    for (const listener of this.listeners) {
      listener(this.snapshot ? { ...this.snapshot } : null);
    }
  }

  async checkServerHealth(): Promise<ServerHealthResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(`${this.serverUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          message: `Server returned status ${res.status}.`,
        };
      }
      const data = await res.json();
      return {
        ok: data?.status === 'ok',
        message: data?.message ?? 'Server is online.',
        activeRooms: data?.activeRooms,
      };
    } catch {
      return {
        ok: false,
        message:
          'Cannot reach game server. Check your internet connection and try again.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  reconnectIfNeeded(): void {
    if (
      this.socket &&
      !this.socket.connected &&
      this.snapshot &&
      this.snapshot.status !== 'ENDED'
    ) {
      this.setConnectionStatus('reconnecting');
      this.socket.connect();
    }
  }

  private createSocket(): Socket {
    const sock = io(`${this.serverUrl}/room`, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 8000,
    });

    sock.on('room:snapshot', (nextSnapshot: RoomSnapshot) => {
      this.snapshot = nextSnapshot;
      this.emitSnapshot();
    });

    sock.on('connect', () => {
      this.setConnectionStatus('connected');
      // Auto-rejoin active room after a transient network drop
      if (
        this.snapshot &&
        this.snapshot.status !== 'ENDED' &&
        this.activeSession
      ) {
        sock
          .timeout(6000)
          .emitWithAck('room:join', {
            roomCode: this.activeSession.roomCode,
            playerName: this.activeSession.playerName,
            deviceId: this.activeSession.deviceId,
          })
          .then((res: AckResponse) => {
            if (res?.ok && res.snapshot) {
              this.snapshot = res.snapshot;
              this.emitSnapshot();
            }
          })
          .catch(() => {
            // Will retry on next reconnect attempt if needed
          });
      }
    });

    sock.on('disconnect', () => {
      if (this.snapshot && this.snapshot.status !== 'ENDED') {
        this.setConnectionStatus('reconnecting');
      } else {
        this.setConnectionStatus('idle');
      }
    });

    sock.io.on('reconnect_failed', () => {
      this.setConnectionStatus('offline');
    });

    return sock;
  }

  private async ensureConnected(): Promise<Socket> {
    if (this.socket?.connected) {
      this.setConnectionStatus('connected');
      return this.socket;
    }

    if (!this.socket) {
      this.socket = this.createSocket();
    }

    this.setConnectionStatus('connecting');
    const sock = this.socket;

    return new Promise<Socket>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        this.setConnectionStatus('offline');
        reject(
          new Error(
            'Game server is not responding. Check your internet connection and try again.',
          ),
        );
      }, 8000);

      const onConnect = () => {
        cleanup();
        this.setConnectionStatus('connected');
        resolve(sock);
      };

      const onError = () => {
        cleanup();
        this.setConnectionStatus('offline');
        reject(
          new Error(
            'Unable to connect to the game server. Check your internet connection or try again.',
          ),
        );
      };

      const cleanup = () => {
        clearTimeout(timer);
        sock.off('connect', onConnect);
        sock.off('connect_error', onError);
      };

      sock.once('connect', onConnect);
      sock.once('connect_error', onError);
      sock.connect();
    });
  }

  private async request<T extends AckResponse>(
    event: string,
    payload: unknown,
  ): Promise<T> {
    const sock = await this.ensureConnected();
    try {
      const res = (await sock.timeout(8000).emitWithAck(event, payload)) as T;
      if (!res?.ok) {
        throw new Error(res?.error ?? 'Room server request failed.');
      }
      return res;
    } catch (err: any) {
      if (
        err?.message?.includes('operation has timed out') ||
        err?.message?.includes('timeout')
      ) {
        throw new Error(
          'Server took too long to respond. Please check your network and try again.',
        );
      }
      throw err;
    }
  }

  async createRoom(params: CreateRoomParams): Promise<RoomSnapshot> {
    const res = await this.request<AckResponse>('room:create', params);
    if (!res.snapshot) {
      throw new Error('Server did not return a room snapshot.');
    }
    this.activeSession = {
      roomCode: res.snapshot.config.roomCode,
      playerName: params.hostName,
      deviceId: params.deviceId,
    };
    this.snapshot = res.snapshot;
    this.emitSnapshot();
    return res.snapshot;
  }

  async joinRoom(params: JoinRoomParams): Promise<RoomSnapshot> {
    const res = await this.request<AckResponse>('room:join', params);
    if (!res.snapshot) {
      throw new Error('Server did not return a room snapshot.');
    }
    this.activeSession = {
      roomCode: res.snapshot.config.roomCode,
      playerName: params.playerName,
      deviceId: params.deviceId,
    };
    this.snapshot = res.snapshot;
    this.emitSnapshot();
    return res.snapshot;
  }

  async startGame(): Promise<void> {
    if (!this.snapshot) {
      throw new Error('No active room.');
    }
    await this.request('room:start', {
      roomCode: this.snapshot.config.roomCode,
      playerId: this.snapshot.myPlayerId,
    });
  }

  async placeBet(selectedNumber: number, amount: number): Promise<boolean> {
    if (!this.snapshot) return false;
    await this.request('room:bet', {
      roomCode: this.snapshot.config.roomCode,
      playerId: this.snapshot.myPlayerId,
      selectedNumber,
      amount,
    });
    return true;
  }

  async exitRoom(): Promise<RoomSummaryReport | null> {
    if (!this.snapshot) return null;
    let summary: RoomSummaryReport | null = this.snapshot.summaryReport ?? null;
    try {
      const res = await this.request<AckResponse>('room:exit', {
        roomCode: this.snapshot.config.roomCode,
        playerId: this.snapshot.myPlayerId,
      });
      summary = res.summary ?? summary;
    } finally {
      this.activeSession = null;
      this.disconnectSocket();
      this.snapshot = null;
      this.emitSnapshot();
    }
    return summary;
  }

  async endRoom(): Promise<RoomSummaryReport | null> {
    if (!this.snapshot) return null;
    let summary: RoomSummaryReport | null = this.snapshot.summaryReport ?? null;
    try {
      const res = await this.request<AckResponse>('room:end', {
        roomCode: this.snapshot.config.roomCode,
        playerId: this.snapshot.myPlayerId,
      });
      summary = res.summary ?? summary;
    } finally {
      this.activeSession = null;
      this.disconnectSocket();
      this.snapshot = null;
      this.emitSnapshot();
    }
    return summary;
  }

  private disconnectSocket(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.io.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.setConnectionStatus('idle');
  }

  dispose(): void {
    this.activeSession = null;
    this.disconnectSocket();
    this.snapshot = null;
    this.emitSnapshot();
  }
}
