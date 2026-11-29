import { create } from 'zustand';
import {
  DEFAULT_REFILL_AMOUNT,
  PlayerProfile,
  getOrCreatePlayer,
  refillWalletTransaction,
  resetLocalData,
  updatePlayerName,
} from '../db/repositories';

interface PlayerState {
  player: PlayerProfile | null;
  walletBalance: number;
  isInitializing: boolean;
  error: string | null;

  initializePlayer: () => Promise<PlayerProfile | null>;
  refreshPlayer: () => Promise<void>;
  refillWallet: (amount?: number) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  setWalletBalance: (balance: number) => void;
  resetGameData: () => Promise<void>;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  player: null,
  walletBalance: 0,
  isInitializing: true,
  error: null,

  initializePlayer: async () => {
    try {
      const player = await getOrCreatePlayer();
      set({
        player,
        walletBalance: player.walletBalance,
        isInitializing: false,
        error: null,
      });
      return player;
    } catch (err: any) {
      set({
        isInitializing: false,
        error: err?.message || 'Failed to initialize local database.',
      });
      return null;
    }
  },

  refreshPlayer: async () => {
    try {
      const player = await getOrCreatePlayer();
      set({
        player,
        walletBalance: player.walletBalance,
      });
    } catch {
      // Ignore refresh errors
    }
  },

  refillWallet: async (amount: number = DEFAULT_REFILL_AMOUNT) => {
    const updated = await refillWalletTransaction(amount);
    set({
      player: updated,
      walletBalance: updated.walletBalance,
    });
  },

  updateName: async (name: string) => {
    const updated = await updatePlayerName(name);
    set({
      player: updated,
    });
  },

  setWalletBalance: (balance: number) => {
    set((state) => ({
      walletBalance: balance,
      player: state.player ? { ...state.player, walletBalance: balance } : null,
    }));
  },

  resetGameData: async () => {
    const updated = await resetLocalData();
    set({
      player: updated,
      walletBalance: updated.walletBalance,
    });
  },
}));
