export type RoomMaxPlayers = 10 | 20 | null; // null = Unlimited

export type RoomStatus = 'LOBBY' | 'IN_GAME' | 'ENDED';
export type RoomRoundPhase = 'SHAKING' | 'BETTING_OPEN' | 'ROLLING' | 'SETTLED';

export interface RoomConfig {
  roomId: string;
  roomCode: string;
  roomName: string;
  maxPlayers: RoomMaxPlayers;
  startingCoins: number;
  hostStartingBankroll: number;
}

export interface RoomParticipant {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  avatarColor: string;
  roomWallet: number;
  totalWon: number;
  totalLost: number;
  status: 'joined' | 'left';
}

/**
 * Privacy-preserving bet summary per symbol face.
 * Exposes ONLY visual activity (count + colors) of other players, NEVER their bet amounts.
 */
export interface MaskedFaceBetSummary {
  faceNumber: number; // 1..6
  otherBettorsCount: number;
  otherBettorColors: string[];
}

export interface MyRoomBet {
  id: string;
  roundNumber: number;
  selectedNumber: number;
  amount: number;
  matchingCount?: number;
  payout?: number;
  status: 'pending' | 'won' | 'lost';
}

export interface RoomRoundResult {
  roundNumber: number;
  diceResults: number[];
  myTotalBet: number;
  myTotalWon: number;
  myHasWon: boolean;
  myBets: {
    selectedNumber: number;
    amount: number;
    payout: number;
    matchingCount: number;
    status: 'won' | 'lost';
  }[];
  hostNetDelta: number;
}

export interface RoomSummaryReport {
  roomName: string;
  roomCode: string;
  hostName: string;
  endedByHost: boolean;
  roundsPlayed: number;
  myPlayerId: string;
  myName: string;
  myIsHost: boolean;
  myTotalWon: number;
  myTotalLost: number;
  myFinalWallet: number;
  hostFinalWallet: number;
  standings: RoomParticipant[];
}

export interface RoomSnapshot {
  config: RoomConfig;
  status: RoomStatus;
  myPlayerId: string;
  myIsHost: boolean;
  participants: RoomParticipant[];
  roundNumber: number;
  phase: RoomRoundPhase;
  timeLeft: number;
  betTimeSeconds: number;
  rollTimeSeconds: number;
  intervalTimeSeconds: number;
  diceResults: number[];
  myBets: MyRoomBet[];
  maskedFaceBets: Record<number, MaskedFaceBetSummary>;
  lastRoundResult: RoomRoundResult | null;
  summaryReport: RoomSummaryReport | null;
}

export interface CreateRoomParams {
  hostName: string;
  roomName: string;
  maxPlayers: RoomMaxPlayers;
  startingCoins: number;
  hostStartingBankroll: number;
  deviceId?: string;
}

export interface JoinRoomParams {
  roomCode: string;
  playerName: string;
  deviceId?: string;
}
