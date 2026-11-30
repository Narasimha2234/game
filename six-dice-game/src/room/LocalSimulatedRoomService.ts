import type { IRoomService, RoomStateListener } from './IRoomService';
import type {
  CreateRoomParams,
  JoinRoomParams,
  MaskedFaceBetSummary,
  MyRoomBet,
  RoomParticipant,
  RoomRoundResult,
  RoomSnapshot,
  RoomSummaryReport,
} from './types';

const BOT_PROFILES = [
  { name: 'Raju', color: '#38BDF8' },
  { name: 'Ananya', color: '#F472B6' },
  { name: 'Vikram', color: '#4ADE80' },
  { name: 'Meera', color: '#FB923C' },
  { name: 'Kiran', color: '#A78BFA' },
];

const BET_TIME_SECONDS = 18;
const ROLL_TIME_SECONDS = 6;
const SETTLED_TIME_SECONDS = 6;

interface InternalBet {
  id: string;
  playerId: string;
  selectedNumber: number;
  amount: number;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GD-${code}`;
}

function emptyMaskedBets(): Record<number, MaskedFaceBetSummary> {
  const map: Record<number, MaskedFaceBetSummary> = {};
  for (let n = 1; n <= 6; n++) {
    map[n] = { faceNumber: n, otherBettorsCount: 0, otherBettorColors: [] };
  }
  return map;
}

export class LocalSimulatedRoomService implements IRoomService {
  private listeners = new Set<RoomStateListener>();
  private snapshot: RoomSnapshot | null = null;
  private roundBets: InternalBet[] = [];
  private roundsCompleted = 0;

  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private botTimers: ReturnType<typeof setTimeout>[] = [];

  subscribe(listener: RoomStateListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): RoomSnapshot | null {
    return this.snapshot;
  }

  private emit() {
    for (const listener of this.listeners) {
      listener(this.snapshot ? { ...this.snapshot } : null);
    }
  }

  private clearAllTimers() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    for (const t of this.botTimers) {
      clearTimeout(t);
    }
    this.botTimers = [];
  }

  async createRoom(params: CreateRoomParams): Promise<RoomSnapshot> {
    this.clearAllTimers();
    this.roundBets = [];
    this.roundsCompleted = 0;

    const roomCode = generateRoomCode();
    const hostId = 'local_host';
    const host: RoomParticipant = {
      id: hostId,
      name: params.hostName.trim() || 'Host',
      isHost: true,
      isBot: false,
      avatarColor: '#FACC15',
      roomWallet: params.hostStartingBankroll,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
    };

    this.snapshot = {
      config: {
        roomId: `room_${Date.now()}`,
        roomCode,
        roomName: params.roomName.trim() || `${host.name}'s Table`,
        maxPlayers: params.maxPlayers,
        startingCoins: params.startingCoins,
        hostStartingBankroll: params.hostStartingBankroll,
      },
      status: 'LOBBY',
      myPlayerId: hostId,
      myIsHost: true,
      participants: [host],
      roundNumber: 1,
      phase: 'BETTING_OPEN',
      timeLeft: BET_TIME_SECONDS,
      betTimeSeconds: BET_TIME_SECONDS,
      rollTimeSeconds: ROLL_TIME_SECONDS,
      intervalTimeSeconds: SETTLED_TIME_SECONDS,
      diceResults: [1, 2, 3, 4, 5, 6],
      myBets: [],
      maskedFaceBets: emptyMaskedBets(),
      lastRoundResult: null,
      summaryReport: null,
    };

    this.emit();
    this.scheduleSimulatedLobbyJoins();
    return this.snapshot;
  }

  async joinRoom(params: JoinRoomParams): Promise<RoomSnapshot> {
    this.clearAllTimers();
    this.roundBets = [];
    this.roundsCompleted = 0;

    const normalizedCode = params.roomCode.trim().toUpperCase() || 'GD-4829';
    const startingCoins = 500;
    const hostBankroll = 25000;

    const simHost: RoomParticipant = {
      id: 'sim_host',
      name: 'Village Host',
      isHost: true,
      isBot: true,
      avatarColor: '#FACC15',
      roomWallet: hostBankroll,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
    };

    const me: RoomParticipant = {
      id: 'local_player',
      name: params.playerName.trim() || 'Player',
      isHost: false,
      isBot: false,
      avatarColor: '#EC4899',
      roomWallet: startingCoins,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
    };

    const extraBots: RoomParticipant[] = BOT_PROFILES.slice(0, 3).map((b, idx) => ({
      id: `bot_${idx + 1}`,
      name: b.name,
      isHost: false,
      isBot: true,
      avatarColor: b.color,
      roomWallet: startingCoins,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
    }));

    this.snapshot = {
      config: {
        roomId: `room_${Date.now()}`,
        roomCode: normalizedCode,
        roomName: 'Festival Room',
        maxPlayers: 10,
        startingCoins,
        hostStartingBankroll: hostBankroll,
      },
      status: 'LOBBY',
      myPlayerId: me.id,
      myIsHost: false,
      participants: [simHost, me, ...extraBots],
      roundNumber: 1,
      phase: 'BETTING_OPEN',
      timeLeft: BET_TIME_SECONDS,
      betTimeSeconds: BET_TIME_SECONDS,
      rollTimeSeconds: ROLL_TIME_SECONDS,
      intervalTimeSeconds: SETTLED_TIME_SECONDS,
      diceResults: [1, 2, 3, 4, 5, 6],
      myBets: [],
      maskedFaceBets: emptyMaskedBets(),
      lastRoundResult: null,
      summaryReport: null,
    };

    this.emit();

    // Simulated Host starts the game automatically after 2.5s
    const startTimer = setTimeout(() => {
      if (this.snapshot && this.snapshot.status === 'LOBBY') {
        this.startGame();
      }
    }, 2500);
    this.botTimers.push(startTimer);

    return this.snapshot;
  }

  private scheduleSimulatedLobbyJoins() {
    if (!this.snapshot) return;
    const maxCap = this.snapshot.config.maxPlayers ?? 20;
    const botsToAdd = Math.min(4, Math.max(1, maxCap - 1));

    for (let i = 0; i < botsToAdd; i++) {
      const botProfile = BOT_PROFILES[i % BOT_PROFILES.length];
      const t = setTimeout(() => {
        if (!this.snapshot || this.snapshot.status !== 'LOBBY') return;
        const alreadyExists = this.snapshot.participants.some(
          (p) => p.id === `bot_${i + 1}`
        );
        if (alreadyExists) return;

        const bot: RoomParticipant = {
          id: `bot_${i + 1}`,
          name: botProfile.name,
          isHost: false,
          isBot: true,
          avatarColor: botProfile.color,
          roomWallet: this.snapshot.config.startingCoins,
          totalWon: 0,
          totalLost: 0,
          status: 'joined',
        };

        this.snapshot = {
          ...this.snapshot,
          participants: [...this.snapshot.participants, bot],
        };
        this.emit();
      }, 900 + i * 750);
      this.botTimers.push(t);
    }
  }

  async startGame(): Promise<void> {
    if (!this.snapshot) return;
    this.clearAllTimers();
    this.roundBets = [];

    this.snapshot = {
      ...this.snapshot,
      status: 'IN_GAME',
      phase: 'BETTING_OPEN',
      timeLeft: BET_TIME_SECONDS,
      myBets: [],
      maskedFaceBets: emptyMaskedBets(),
      lastRoundResult: null,
    };
    this.emit();

    this.scheduleBotBetsForRound();
    this.tickTimer = setInterval(() => this.tickRound(), 1000);
  }

  private scheduleBotBetsForRound() {
    if (!this.snapshot || this.snapshot.status !== 'IN_GAME') return;
    const bots = this.snapshot.participants.filter(
      (p) => p.isBot && !p.isHost && p.status === 'joined' && p.roomWallet >= 10
    );

    bots.forEach((bot, idx) => {
      // Bots sometimes skip a round (~20% chance) for realistic behavior
      if (Math.random() < 0.2) return;

      const delayMs = 1500 + idx * 1400 + Math.floor(Math.random() * 1200);
      const timer = setTimeout(() => {
        if (!this.snapshot || this.snapshot.status !== 'IN_GAME') return;
        if (this.snapshot.phase !== 'BETTING_OPEN') return;

        const currentBot = this.snapshot.participants.find((p) => p.id === bot.id);
        if (!currentBot || currentBot.roomWallet < 10) return;

        const choices = [10, 20, 50, 100].filter((c) => c <= currentBot.roomWallet);
        const amount = choices[Math.floor(Math.random() * choices.length)] || 10;
        const selectedNumber = Math.floor(Math.random() * 6) + 1;

        // Deduct from bot's roomWallet
        const updatedParticipants = this.snapshot.participants.map((p) =>
          p.id === bot.id ? { ...p, roomWallet: p.roomWallet - amount } : p
        );

        this.roundBets.push({
          id: `bet_${Date.now()}_${bot.id}`,
          playerId: bot.id,
          selectedNumber,
          amount,
        });

        // Update masked visual-only summary (NEVER expose amount!)
        const prevFace = this.snapshot.maskedFaceBets[selectedNumber];
        const nextMasked = {
          ...this.snapshot.maskedFaceBets,
          [selectedNumber]: {
            faceNumber: selectedNumber,
            otherBettorsCount: prevFace.otherBettorsCount + 1,
            otherBettorColors: [...prevFace.otherBettorColors.slice(-4), bot.avatarColor],
          },
        };

        this.snapshot = {
          ...this.snapshot,
          participants: updatedParticipants,
          maskedFaceBets: nextMasked,
        };
        this.emit();
      }, delayMs);

      this.botTimers.push(timer);
    });
  }

  async placeBet(selectedNumber: number, amount: number): Promise<boolean> {
    if (!this.snapshot || this.snapshot.status !== 'IN_GAME') return false;
    if (this.snapshot.phase !== 'BETTING_OPEN') return false;
    if (this.snapshot.myIsHost) {
      throw new Error('As the Host, you manage the bankroll and settle player bets.');
    }
    if (amount < 10 || amount % 10 !== 0) {
      throw new Error('Please bet in multiples of ₹10.');
    }

    const me = this.snapshot.participants.find((p) => p.id === this.snapshot!.myPlayerId);
    if (!me || me.roomWallet < amount) {
      throw new Error('Insufficient Room Wallet balance.');
    }

    const betId = `mybet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.roundBets.push({
      id: betId,
      playerId: me.id,
      selectedNumber,
      amount,
    });

    const newMyBet: MyRoomBet = {
      id: betId,
      roundNumber: this.snapshot.roundNumber,
      selectedNumber,
      amount,
      status: 'pending',
    };

    const updatedParticipants = this.snapshot.participants.map((p) =>
      p.id === me.id ? { ...p, roomWallet: p.roomWallet - amount } : p
    );

    this.snapshot = {
      ...this.snapshot,
      participants: updatedParticipants,
      myBets: [...this.snapshot.myBets, newMyBet],
    };
    this.emit();
    return true;
  }

  private tickRound() {
    if (!this.snapshot || this.snapshot.status !== 'IN_GAME') return;

    const nextTime = this.snapshot.timeLeft - 1;
    if (nextTime > 0) {
      this.snapshot = { ...this.snapshot, timeLeft: nextTime };
      this.emit();
      return;
    }

    if (this.snapshot.phase === 'BETTING_OPEN') {
      const diceResults = Array.from(
        { length: 6 },
        () => Math.floor(Math.random() * 6) + 1
      );
      this.snapshot = {
        ...this.snapshot,
        phase: 'ROLLING',
        timeLeft: ROLL_TIME_SECONDS,
        diceResults,
      };
      this.emit();
    } else if (this.snapshot.phase === 'ROLLING') {
      this.settleCurrentRound();
    } else if (this.snapshot.phase === 'SETTLED') {
      this.roundBets = [];
      this.snapshot = {
        ...this.snapshot,
        roundNumber: this.snapshot.roundNumber + 1,
        phase: 'BETTING_OPEN',
        timeLeft: BET_TIME_SECONDS,
        myBets: [],
        maskedFaceBets: emptyMaskedBets(),
      };
      this.emit();
      this.scheduleBotBetsForRound();
    }
  }

  private settleCurrentRound() {
    if (!this.snapshot) return;
    this.roundsCompleted += 1;

    const { diceResults, roundNumber, myPlayerId, participants } = this.snapshot;
    let hostNetDelta = 0;

    const playerDeltas = new Map<string, { won: number; lost: number; credit: number }>();
    const mySettledBets: RoomRoundResult['myBets'] = [];
    let myTotalBet = 0;
    let myTotalWon = 0;

    for (const bet of this.roundBets) {
      const matchingCount = diceResults.filter((d) => d === bet.selectedNumber).length;
      const payout = matchingCount >= 2 ? bet.amount * (matchingCount + 1) : 0;
      const isWin = payout > 0;

      const entry = playerDeltas.get(bet.playerId) || { won: 0, lost: 0, credit: 0 };
      if (isWin) {
        const profit = payout - bet.amount;
        entry.won += profit;
        entry.credit += payout;
        hostNetDelta -= profit;
      } else {
        entry.lost += bet.amount;
        hostNetDelta += bet.amount;
      }
      playerDeltas.set(bet.playerId, entry);

      if (bet.playerId === myPlayerId) {
        myTotalBet += bet.amount;
        myTotalWon += payout;
        mySettledBets.push({
          selectedNumber: bet.selectedNumber,
          amount: bet.amount,
          payout,
          matchingCount,
          status: isWin ? 'won' : 'lost',
        });
      }
    }

    const updatedParticipants = participants.map((p) => {
      if (p.isHost) {
        const nextHostBal = Math.max(0, p.roomWallet + hostNetDelta);
        return {
          ...p,
          roomWallet: nextHostBal,
          totalWon: p.totalWon + Math.max(0, hostNetDelta),
          totalLost: p.totalLost + Math.max(0, -hostNetDelta),
        };
      }
      const delta = playerDeltas.get(p.id);
      if (!delta) return p;
      return {
        ...p,
        roomWallet: p.roomWallet + delta.credit,
        totalWon: p.totalWon + delta.won,
        totalLost: p.totalLost + delta.lost,
      };
    });

    const lastRoundResult: RoomRoundResult | null =
      mySettledBets.length > 0
        ? {
            roundNumber,
            diceResults,
            myTotalBet,
            myTotalWon,
            myHasWon: myTotalWon > 0,
            myBets: mySettledBets,
            hostNetDelta,
          }
        : null;

    this.snapshot = {
      ...this.snapshot,
      phase: 'SETTLED',
      timeLeft: SETTLED_TIME_SECONDS,
      participants: updatedParticipants,
      myBets: [],
      maskedFaceBets: emptyMaskedBets(),
      lastRoundResult,
    };
    this.emit();
  }

  private buildSummary(endedByHost: boolean): RoomSummaryReport | null {
    if (!this.snapshot) return null;
    const host = this.snapshot.participants.find((p) => p.isHost);
    const me = this.snapshot.participants.find(
      (p) => p.id === this.snapshot!.myPlayerId
    );
    const standings = [...this.snapshot.participants].sort(
      (a, b) => b.roomWallet - a.roomWallet
    );

    return {
      roomName: this.snapshot.config.roomName,
      roomCode: this.snapshot.config.roomCode,
      hostName: host?.name || 'Host',
      endedByHost,
      roundsPlayed: this.roundsCompleted,
      myPlayerId: this.snapshot.myPlayerId,
      myName: me?.name || 'Player',
      myIsHost: this.snapshot.myIsHost,
      myTotalWon: me?.totalWon ?? 0,
      myTotalLost: me?.totalLost ?? 0,
      myFinalWallet: me?.roomWallet ?? 0,
      hostFinalWallet: host?.roomWallet ?? 0,
      standings,
    };
  }

  async exitRoom(): Promise<RoomSummaryReport | null> {
    this.clearAllTimers();
    const summary = this.buildSummary(false);
    if (this.snapshot) {
      this.snapshot = {
        ...this.snapshot,
        status: 'ENDED',
        summaryReport: summary,
      };
      this.emit();
    }
    return summary;
  }

  async endRoom(): Promise<RoomSummaryReport | null> {
    this.clearAllTimers();
    const summary = this.buildSummary(true);
    if (this.snapshot) {
      this.snapshot = {
        ...this.snapshot,
        status: 'ENDED',
        summaryReport: summary,
      };
      this.emit();
    }
    return summary;
  }

  dispose(): void {
    this.clearAllTimers();
    this.snapshot = null;
    this.roundBets = [];
    this.emit();
  }
}
