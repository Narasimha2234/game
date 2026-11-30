import { create } from 'zustand';
import {
  BetRecord,
  RoundSettlementUserResult,
  getNextRoundNumber,
  getPendingBetsForRound,
  placeBetTransaction,
  settleRoundTransaction,
  updatePlayerPreferences,
} from '../db/repositories';
import { calculateScore, ScoreResult } from '../game/scoringSystem';
import { usePlayerStore } from './playerStore';

export type LocalGamePhase = 'SHAKING' | 'BETTING_OPEN' | 'ROLLING' | 'SETTLED';
export type LocalGameMode = 'AUTOMATIC';

export interface DiceItem {
  id: number;
  value: number;
}

export type MyBet = BetRecord;
export type LastRoundUserResult = RoundSettlementUserResult;

const SHAKE_TIME_SECONDS = 5;
const BET_TIME_SECONDS = 15;
const ROLL_TIME_SECONDS = 2;
const SETTLED_TIME_SECONDS = 6;

function rollSixDice(): number[] {
  return Array.from({ length: 6 }, () => Math.floor(Math.random() * 6) + 1);
}

function computeBetPools(bets: MyBet[]): Record<number, { totalAmount: number; bettorsCount: number }> {
  const pools: Record<number, { totalAmount: number; bettorsCount: number }> = {};
  for (const bet of bets) {
    const existing = pools[bet.selectedNumber] || { totalAmount: 0, bettorsCount: 0 };
    pools[bet.selectedNumber] = {
      totalAmount: existing.totalAmount + bet.amount,
      bettorsCount: existing.bettorsCount + 1,
    };
  }
  return pools;
}

export interface GameState {
  // Local Round State
  roundNumber: number;
  serverPhase: LocalGamePhase;
  mode: LocalGameMode;
  timeLeft: number;
  betTimeSeconds: number;
  rollTimeSeconds: number;
  intervalTimeSeconds: number;
  betPools: Record<number, { totalAmount: number; bettorsCount: number }>;
  myBets: MyBet[];
  lastRoundUserResult: LastRoundUserResult | null;
  stopMessage: string | null;
  isInitialized: boolean;

  // Local Animation & Audio State
  phase: 'idle' | 'rolling' | 'landing' | 'landed' | 'done';
  gameState: 'idle' | 'rolling' | 'landing' | 'landed' | 'done';
  results: number[];
  diceResults: DiceItem[];
  score: ScoreResult | null;
  rollCount: number;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  selectedNumber: number;
  betAmount: number;
  isPlacingBet: boolean;

  // Win Feedback Modal State
  winModalVisible: boolean;
  lastCelebratedRound: number | null;

  // Actions
  initializeGame: (soundEnabled?: boolean, hapticEnabled?: boolean) => Promise<void>;
  tickGameLoop: () => Promise<void>;
  placeBet: () => Promise<boolean>;
  rollWithResults: (dice: number[]) => void;
  onDiceLanded: (index: number) => void;
  setGameState: (state: 'idle' | 'rolling' | 'landing' | 'landed' | 'done') => void;
  toggleSound: () => void;
  toggleHaptic: () => void;
  setSelectedNumber: (n: number) => void;
  setBetAmount: (amt: number | ((prev: number) => number)) => void;
  closeWinModal: () => void;
  resetRoundState: () => Promise<void>;
}

let landedCount = 0;
let isTicking = false;

export const useGameStore = create<GameState>((set, get) => ({
  roundNumber: 1001,
  serverPhase: 'SHAKING',
  mode: 'AUTOMATIC',
  timeLeft: SHAKE_TIME_SECONDS,
  betTimeSeconds: BET_TIME_SECONDS,
  rollTimeSeconds: ROLL_TIME_SECONDS,
  intervalTimeSeconds: SETTLED_TIME_SECONDS,
  betPools: {},
  myBets: [],
  lastRoundUserResult: null,
  stopMessage: null,
  isInitialized: false,

  phase: 'idle',
  gameState: 'idle',
  results: [1, 2, 3, 4, 5, 6],
  diceResults: [
    { id: 0, value: 1 },
    { id: 1, value: 2 },
    { id: 2, value: 3 },
    { id: 3, value: 4 },
    { id: 4, value: 5 },
    { id: 5, value: 6 },
  ],
  score: null,
  rollCount: 0,
  soundEnabled: true,
  hapticEnabled: true,
  selectedNumber: 1,
  betAmount: 100,
  isPlacingBet: false,
  winModalVisible: false,
  lastCelebratedRound: null,

  initializeGame: async (soundEnabled?: boolean, hapticEnabled?: boolean) => {
    if (get().isInitialized) return;
    const nextRound = await getNextRoundNumber();
    const pendingBets = await getPendingBetsForRound(nextRound);
    set((state) => ({
      roundNumber: nextRound,
      serverPhase: 'SHAKING',
      timeLeft: SHAKE_TIME_SECONDS,
      results: rollSixDice(),
      myBets: pendingBets,
      betPools: computeBetPools(pendingBets),
      soundEnabled: soundEnabled ?? state.soundEnabled,
      hapticEnabled: hapticEnabled ?? state.hapticEnabled,
      isInitialized: true,
    }));
  },

  tickGameLoop: async () => {
    if (isTicking) return;
    isTicking = true;

    try {
      const state = get();
      if (!state.isInitialized) return;

      const nextTimeLeft = state.timeLeft - 1;

      if (nextTimeLeft > 0) {
        if (state.serverPhase === 'SETTLED' && nextTimeLeft <= 1 && state.winModalVisible) {
          set({ timeLeft: nextTimeLeft, winModalVisible: false });
        } else {
          set({ timeLeft: nextTimeLeft });
        }
        return;
      }

      // Phase transitions when countdown reaches 0 (100% offline, pre-rolled before betting)
      if (state.serverPhase === 'SHAKING') {
        set({
          serverPhase: 'BETTING_OPEN',
          timeLeft: state.betTimeSeconds,
        });
      } else if (state.serverPhase === 'BETTING_OPEN' || state.serverPhase === 'ROLLING') {
        const { roundNumber, results, intervalTimeSeconds, lastCelebratedRound } = get();
        const settlement = await settleRoundTransaction(roundNumber, results);

        await usePlayerStore.getState().refreshPlayer();

        const shouldShowModal =
          settlement.userResult !== null &&
          settlement.userResult.roundNumber !== lastCelebratedRound;

        set({
          serverPhase: 'SETTLED',
          phase: 'landed',
          gameState: 'done',
          timeLeft: intervalTimeSeconds,
          myBets: [],
          betPools: {},
          lastRoundUserResult: settlement.userResult,
          winModalVisible: shouldShowModal,
          lastCelebratedRound: shouldShowModal
            ? settlement.userResult!.roundNumber
            : lastCelebratedRound,
        });
      } else if (state.serverPhase === 'SETTLED') {
        const nextRound = state.roundNumber + 1;
        set({
          roundNumber: nextRound,
          serverPhase: 'SHAKING',
          timeLeft: SHAKE_TIME_SECONDS,
          results: rollSixDice(),
          myBets: [],
          betPools: {},
          phase: 'idle',
          gameState: 'idle',
          winModalVisible: false,
        });
      }
    } finally {
      isTicking = false;
    }
  },

  placeBet: async () => {
    const { roundNumber, selectedNumber, betAmount, isPlacingBet, serverPhase } = get();
    if (isPlacingBet || serverPhase !== 'BETTING_OPEN') return false;

    set({ isPlacingBet: true });
    try {
      const { bet, walletBalance } = await placeBetTransaction(
        roundNumber,
        selectedNumber,
        betAmount
      );

      usePlayerStore.getState().setWalletBalance(walletBalance);

      set((state) => {
        const updatedBets = [...state.myBets, bet];
        return {
          myBets: updatedBets,
          betPools: computeBetPools(updatedBets),
          isPlacingBet: false,
        };
      });
      return true;
    } catch (err) {
      set({ isPlacingBet: false });
      throw err;
    }
  },

  rollWithResults: (dice: number[]) => {
    landedCount = 0;
    const newDiceResults = dice.map((val, idx) => ({ id: idx, value: val }));
    set({
      phase: 'rolling',
      gameState: 'rolling',
      results: dice,
      diceResults: newDiceResults,
      score: null,
      rollCount: get().rollCount + 1,
    });
  },

  setGameState: (state: 'idle' | 'rolling' | 'landing' | 'landed' | 'done') => {
    if (state === 'done' || state === 'landed') {
      const { results } = get();
      const score = calculateScore(results);
      set({ phase: 'landed', gameState: 'done', score });
    } else {
      set({ phase: state, gameState: state });
    }
  },

  onDiceLanded: (_index: number) => {
    landedCount++;
    if (landedCount >= 6) {
      const { results } = get();
      const score = calculateScore(results);
      set({ phase: 'landed', gameState: 'done', score });
      landedCount = 0;
    }
  },

  toggleSound: () => {
    const nextSound = !get().soundEnabled;
    const haptic = get().hapticEnabled;
    set({ soundEnabled: nextSound });
    updatePlayerPreferences(nextSound, haptic).catch(() => {});
  },

  toggleHaptic: () => {
    const sound = get().soundEnabled;
    const nextHaptic = !get().hapticEnabled;
    set({ hapticEnabled: nextHaptic });
    updatePlayerPreferences(sound, nextHaptic).catch(() => {});
  },

  setSelectedNumber: (n: number) => set({ selectedNumber: n }),

  setBetAmount: (amt: number | ((prev: number) => number)) =>
    set((state) => ({
      betAmount: typeof amt === 'function' ? amt(state.betAmount) : amt,
    })),

  closeWinModal: () => set({ winModalVisible: false }),

  resetRoundState: async () => {
    const nextRound = await getNextRoundNumber();
    set({
      roundNumber: nextRound,
      serverPhase: 'BETTING_OPEN',
      timeLeft: BET_TIME_SECONDS,
      myBets: [],
      betPools: {},
      lastRoundUserResult: null,
      phase: 'idle',
      gameState: 'idle',
      winModalVisible: false,
      lastCelebratedRound: null,
    });
  },
}));
