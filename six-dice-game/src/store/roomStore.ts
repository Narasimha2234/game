import { AppState } from 'react-native';
import { create } from 'zustand';
import {
  IRoomService,
  RoomConnectionStatus,
  ServerHealthResult,
} from '../room/IRoomService';
import { WebSocketRoomService } from '../room/WebSocketRoomService';
import {
  getOrCreateDeviceId,
  saveRoomHistory,
} from '../db/roomHistoryRepository';
import {
  CreateRoomParams,
  JoinRoomParams,
  RoomSnapshot,
  RoomSummaryReport,
} from '../room/types';

// Phase 2 uses the authoritative NestJS WebSocket backend.
const roomService: IRoomService = new WebSocketRoomService();

interface RoomStoreState {
  snapshot: RoomSnapshot | null;
  lastSummary: RoomSummaryReport | null;
  selectedNumber: number | null;
  betAmount: number;
  isBusy: boolean;
  error: string | null;
  connectionStatus: RoomConnectionStatus;
  serverHealth: ServerHealthResult | null;

  setSelectedNumber: (num: number | null) => void;
  setBetAmount: (amount: number) => void;
  clearError: () => void;
  checkServerHealth: () => Promise<ServerHealthResult>;

  createRoom: (params: CreateRoomParams) => Promise<RoomSnapshot | null>;
  joinRoom: (params: JoinRoomParams) => Promise<RoomSnapshot | null>;
  startGame: () => Promise<void>;
  placeBet: (selectedNumber: number, amount: number) => Promise<boolean>;
  exitRoom: () => Promise<RoomSummaryReport | null>;
  endRoom: () => Promise<RoomSummaryReport | null>;
  setLastSummary: (summary: RoomSummaryReport | null) => void;
  clearSummary: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  snapshot: roomService.getSnapshot(),
  lastSummary: null,
  selectedNumber: null,
  betAmount: 100,
  isBusy: false,
  error: null,
  connectionStatus: 'idle',
  serverHealth: null,

  setSelectedNumber: (selectedNumber) => set({ selectedNumber }),
  setBetAmount: (betAmount) =>
    set({ betAmount: Math.max(10, Math.round(betAmount / 10) * 10) }),
  clearError: () => set({ error: null }),
  checkServerHealth: async () => {
    const result = roomService.checkServerHealth
      ? await roomService.checkServerHealth()
      : { ok: true, message: 'Ready' };
    set({ serverHealth: result });
    return result;
  },
    setLastSummary: (lastSummary) => set({ lastSummary }),
    clearSummary: () => set({ lastSummary: null }),

    createRoom: async (params) => {
      set({ isBusy: true, error: null, lastSummary: null });
      try {
        const deviceId = await getOrCreateDeviceId();
        const snapshot = await roomService.createRoom({ ...params, deviceId });
        set({
          snapshot,
          isBusy: false,
          betAmount: Math.min(100, snapshot.config.startingCoins),
          selectedNumber: null,
        });
        return snapshot;
      } catch (err: any) {
        set({
          isBusy: false,
          error: err?.message ?? 'Could not create room.',
        });
        return null;
      }
    },

    joinRoom: async (params) => {
      set({ isBusy: true, error: null, lastSummary: null });
      try {
        const deviceId = await getOrCreateDeviceId();
        const snapshot = await roomService.joinRoom({ ...params, deviceId });
        set({
          snapshot,
          isBusy: false,
          betAmount: Math.min(100, snapshot.config.startingCoins),
          selectedNumber: null,
        });
        return snapshot;
      } catch (err: any) {
        set({
          isBusy: false,
          error: err?.message ?? 'Could not join room.',
        });
        return null;
      }
    },

    startGame: async () => {
      set({ isBusy: true, error: null });
      try {
        await roomService.startGame();
        set({ isBusy: false });
      } catch (err: any) {
        set({
          isBusy: false,
          error: err?.message ?? 'Could not start game.',
        });
      }
    },

    placeBet: async (selectedNumber, amount) => {
      set({ error: null });
      try {
        const ok = await roomService.placeBet(selectedNumber, amount);
        if (ok) {
          set({ selectedNumber: null });
        }
        return ok;
      } catch (err: any) {
        set({ error: err?.message ?? 'Could not place bet.' });
        return false;
      }
    },

    exitRoom: async () => {
      set({ isBusy: true, error: null });
      try {
        const report = await roomService.exitRoom();
        if (report) {
          saveRoomHistory(report).catch(() => {});
        }
        set({
          snapshot: null,
          lastSummary: report,
          isBusy: false,
          selectedNumber: null,
        });
        return report;
      } catch (err: any) {
        set({
          isBusy: false,
          error: err?.message ?? 'Could not exit room.',
        });
        return null;
      }
    },

    endRoom: async () => {
      set({ isBusy: true, error: null });
      try {
        const report = await roomService.endRoom();
        if (report) {
          saveRoomHistory(report).catch(() => {});
        }
        set({
          snapshot: null,
          lastSummary: report,
          isBusy: false,
          selectedNumber: null,
        });
        return report;
      } catch (err: any) {
        set({
          isBusy: false,
          error: err?.message ?? 'Could not end room.',
        });
        return null;
      }
    },
}));

roomService.subscribe((nextSnapshot) => {
  if (nextSnapshot?.status === 'ENDED' && nextSnapshot.summaryReport) {
    saveRoomHistory(nextSnapshot.summaryReport).catch(() => {});
  }
  useRoomStore.setState((state) => ({
    snapshot: nextSnapshot,
    lastSummary:
      nextSnapshot?.status === 'ENDED' && nextSnapshot.summaryReport
        ? nextSnapshot.summaryReport
        : (state?.lastSummary ?? null),
    // Clear selection when a new betting round opens fresh
    selectedNumber:
      nextSnapshot?.phase === 'BETTING_OPEN' &&
      state?.snapshot?.phase !== 'BETTING_OPEN'
        ? null
        : (state?.selectedNumber ?? null),
  }));
});

roomService.subscribeConnection?.((connectionStatus) => {
  useRoomStore.setState({ connectionStatus });
});

AppState.addEventListener('change', (nextState) => {
  if (nextState === 'active') {
    roomService.reconnectIfNeeded?.();
  }
});
