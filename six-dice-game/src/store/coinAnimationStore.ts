import { create } from 'zustand';

export interface AnchorPoint {
  x: number;
  y: number;
}

export type FlightDirection = 'bet' | 'win';

export interface CoinFlightBatch {
  id: string;
  direction: FlightDirection;
  coins: number[];
  fromPoints: AnchorPoint[];
  toPoint: AnchorPoint;
  targetTileNumber?: number;
  winAmount?: number;
}

const DENOMINATIONS = [500, 100, 50, 10] as const;

export function decomposeBetToCoins(amount: number, maxCoins: number = 6): number[] {
  let remaining = Math.max(0, Math.floor(amount / 10) * 10);
  const coins: number[] = [];
  for (const denom of DENOMINATIONS) {
    while (remaining >= denom && coins.length < maxCoins) {
      coins.push(denom);
      remaining -= denom;
    }
  }
  if (coins.length === 0 && amount >= 10) {
    coins.push(10);
  }
  return coins;
}

interface CoinAnimationState {
  walletAnchor: AnchorPoint;
  tileAnchors: Record<number, AnchorPoint>;
  flightQueue: CoinFlightBatch[];
  lastLandedTile: { num: number; ts: number } | null;
  walletPulseTs: number;
  /** Animated counter target when winning coins arrive at wallet */
  winCountUp: { amount: number; ts: number } | null;

  setWalletAnchor: (pt: AnchorPoint) => void;
  setTileAnchor: (num: number, pt: AnchorPoint) => void;
  triggerBetFlight: (selectedNumber: number, amount: number) => void;
  triggerWinFlight: (winningNumbers: number[], totalWon: number, customFromPoint?: AnchorPoint) => void;
  consumeFlight: (id: string) => void;
  notifyTileLanded: (num: number) => void;
  notifyWalletPulse: () => void;
}

export const useCoinAnimationStore = create<CoinAnimationState>((set, get) => ({
  walletAnchor: { x: 310, y: 72 },
  tileAnchors: {},
  flightQueue: [],
  lastLandedTile: null,
  walletPulseTs: 0,
  winCountUp: null,

  setWalletAnchor: (pt) => set({ walletAnchor: pt }),

  setTileAnchor: (num, pt) =>
    set((state) => ({
      tileAnchors: { ...state.tileAnchors, [num]: pt },
    })),

  triggerBetFlight: (selectedNumber, amount) => {
    const { walletAnchor, tileAnchors } = get();
    const target = tileAnchors[selectedNumber];
    if (!target) return;

    const coins = decomposeBetToCoins(amount, 6);
    const batch: CoinFlightBatch = {
      id: `bet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: 'bet',
      coins,
      fromPoints: [walletAnchor],
      toPoint: target,
      targetTileNumber: selectedNumber,
    };

    set((state) => ({
      flightQueue: [...state.flightQueue, batch],
      walletPulseTs: Date.now(),
    }));
  },

  triggerWinFlight: (winningNumbers, totalWon, customFromPoint) => {
    const { walletAnchor, tileAnchors } = get();
    const coins = decomposeBetToCoins(totalWon, 8);
    const fallbackCenter = { x: 195, y: 420 };
    const fromPoints = customFromPoint
      ? [customFromPoint]
      : winningNumbers
          .map((n) => tileAnchors[n])
          .filter((pt): pt is AnchorPoint => Boolean(pt));

    const batch: CoinFlightBatch = {
      id: `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      direction: 'win',
      coins,
      fromPoints: fromPoints.length > 0 ? fromPoints : [fallbackCenter],
      toPoint: walletAnchor,
      winAmount: totalWon,
    };

    set((state) => ({
      flightQueue: [...state.flightQueue, batch],
      winCountUp: { amount: totalWon, ts: Date.now() },
    }));
  },

  consumeFlight: (id) =>
    set((state) => ({
      flightQueue: state.flightQueue.filter((b) => b.id !== id),
    })),

  notifyTileLanded: (num) =>
    set({
      lastLandedTile: { num, ts: Date.now() },
    }),

  notifyWalletPulse: () =>
    set({
      walletPulseTs: Date.now(),
    }),
}));
