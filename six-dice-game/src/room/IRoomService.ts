import type { Platform } from 'react-native';
import type {
  CreateRoomParams,
  JoinRoomParams,
  RoomSnapshot,
  RoomSummaryReport,
} from './types';

export type RoomStateListener = (snapshot: RoomSnapshot | null) => void;

export type RoomConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'offline';

export type ConnectionStateListener = (status: RoomConnectionStatus) => void;

export interface ServerHealthResult {
  ok: boolean;
  message: string;
  activeRooms?: number;
}

/**
 * Transport-agnostic Room Multiplayer contract.
 */
export interface IRoomService {
  subscribe(listener: RoomStateListener): () => void;
  subscribeConnection?(listener: ConnectionStateListener): () => void;
  getSnapshot(): RoomSnapshot | null;

  checkServerHealth?(): Promise<ServerHealthResult>;
  reconnectIfNeeded?(): void;

  createRoom(params: CreateRoomParams): Promise<RoomSnapshot>;
  joinRoom(params: JoinRoomParams): Promise<RoomSnapshot>;

  startGame(): Promise<void>;
  placeBet(selectedNumber: number, amount: number): Promise<boolean>;

  exitRoom(): Promise<RoomSummaryReport | null>;
  endRoom(): Promise<RoomSummaryReport | null>;
  dispose(): void;
}

export type { Platform };
