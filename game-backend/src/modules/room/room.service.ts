import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import type {
  CreateRoomParams,
  JoinRoomParams,
  MaskedFaceBetSummary,
  MyRoomBet,
  RoomConfig,
  RoomParticipant,
  RoomRoundPhase,
  RoomRoundResult,
  RoomSnapshot,
  RoomStatus,
  RoomSummaryReport,
} from './room.types.js';

export const SHAKE_TIME_SECONDS = 5;
export const BET_TIME_SECONDS = 15;
export const ROLL_TIME_SECONDS = 2;
export const SETTLED_TIME_SECONDS = 6;

const HOST_COLOR = '#FACC15';
const PLAYER_COLORS = [
  '#38BDF8',
  '#F472B6',
  '#4ADE80',
  '#FB923C',
  '#A78BFA',
  '#2DD4BF',
  '#F87171',
  '#C084FC',
];

interface InternalParticipant extends RoomParticipant {
  socketId: string | null;
  deviceId?: string;
}

interface InternalBet {
  id: string;
  playerId: string;
  roundNumber: number;
  selectedNumber: number;
  amount: number;
}

export interface InternalRoom {
  config: RoomConfig;
  status: RoomStatus;
  hostId: string;
  participants: InternalParticipant[];
  roundNumber: number;
  roundsCompleted: number;
  phase: RoomRoundPhase;
  timeLeft: number;
  diceResults: number[];
  roundBets: InternalBet[];
  lastRoundResultsByPlayer: Map<string, RoomRoundResult>;
  summaryByPlayer: Map<string, RoomSummaryReport>;
  tickTimer: ReturnType<typeof setInterval> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

export type RoomBroadcastHandler = (room: InternalRoom) => void;

@Injectable()
export class RoomService implements OnModuleDestroy {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketToMembership = new Map<
    string,
    { roomCode: string; playerId: string }
  >();
  private broadcastHandler: RoomBroadcastHandler | null = null;
  private staleCleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Periodically clean up abandoned rooms to prevent memory growth
    this.staleCleanupInterval = setInterval(() => {
      this.cleanupStaleRooms();
    }, 5 * 60_000);
    this.staleCleanupInterval.unref?.();
  }

  setBroadcastHandler(handler: RoomBroadcastHandler): void {
    this.broadcastHandler = handler;
  }

  getActiveRoomCount(): number {
    return this.rooms.size;
  }

  onModuleDestroy(): void {
    if (this.staleCleanupInterval) {
      clearInterval(this.staleCleanupInterval);
      this.staleCleanupInterval = null;
    }
    for (const room of this.rooms.values()) {
      if (room.tickTimer) {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
      }
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
    }
    this.rooms.clear();
    this.socketToMembership.clear();
  }

  private cleanupStaleRooms(): void {
    for (const [code, room] of this.rooms.entries()) {
      const hasConnectedSocket = room.participants.some(
        (p) => p.status === 'joined' && p.socketId !== null,
      );
      if (!hasConnectedSocket && room.status !== 'ENDED') {
        if (room.tickTimer) {
          clearInterval(room.tickTimer);
          room.tickTimer = null;
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = null;
        }
        this.rooms.delete(code);
      }
    }
  }

  normalizeRoomCode(raw: string): string {
    const cleaned = (raw ?? '').trim().toUpperCase();
    if (!cleaned.startsWith('GD-') && /^[A-Z0-9]{4}$/.test(cleaned)) {
      return `GD-${cleaned}`;
    }
    return cleaned;
  }

  private generateUniqueRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += chars[randomInt(chars.length)];
      }
      const full = `GD-${code}`;
      if (!this.rooms.has(full)) {
        return full;
      }
    }
    return `GD-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  private bindSocket(
    socketId: string,
    roomCode: string,
    playerId: string,
  ): void {
    if (!socketId) return;
    this.socketToMembership.set(socketId, { roomCode, playerId });
  }

  private unbindSocket(socketId: string): void {
    if (!socketId) return;
    this.socketToMembership.delete(socketId);
  }

  getMembershipBySocket(
    socketId: string,
  ): { roomCode: string; playerId: string } | undefined {
    return this.socketToMembership.get(socketId);
  }

  getRoom(roomCode: string): InternalRoom | undefined {
    return this.rooms.get(this.normalizeRoomCode(roomCode));
  }

  createRoom(
    params: CreateRoomParams,
    socketId: string,
  ): { room: InternalRoom; playerId: string; snapshot: RoomSnapshot } {
    const startingCoins = Math.max(10, Math.floor(params.startingCoins || 1000));
    const hostStartingBankroll = Math.max(
      100,
      Math.floor(params.hostStartingBankroll || 50000),
    );
    const roomCode = this.generateUniqueRoomCode();
    const hostId = `p_${randomUUID().slice(0, 8)}`;
    const hostName = (params.hostName ?? '').trim() || 'Host';
    const roomName = (params.roomName ?? '').trim() || `${hostName}'s Table`;

    const host: InternalParticipant = {
      id: hostId,
      name: hostName,
      isHost: true,
      isBot: false,
      avatarColor: HOST_COLOR,
      roomWallet: hostStartingBankroll,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
      socketId,
      deviceId: params.deviceId?.trim() || undefined,
    };

    const room: InternalRoom = {
      config: {
        roomId: `room_${randomUUID().slice(0, 8)}`,
        roomCode,
        roomName,
        maxPlayers: params.maxPlayers ?? null,
        startingCoins,
        hostStartingBankroll,
      },
      status: 'LOBBY',
      hostId,
      participants: [host],
      roundNumber: 1,
      roundsCompleted: 0,
      phase: 'BETTING_OPEN',
      timeLeft: BET_TIME_SECONDS,
      diceResults: [1, 2, 3, 4, 5, 6],
      roundBets: [],
      lastRoundResultsByPlayer: new Map(),
      summaryByPlayer: new Map(),
      tickTimer: null,
      cleanupTimer: null,
    };

    this.rooms.set(roomCode, room);
    this.bindSocket(socketId, roomCode, hostId);

    return {
      room,
      playerId: hostId,
      snapshot: this.buildSnapshotForPlayer(room, hostId),
    };
  }

  joinRoom(
    params: JoinRoomParams,
    socketId: string,
  ): { room: InternalRoom; playerId: string; snapshot: RoomSnapshot } {
    const roomCode = this.normalizeRoomCode(params.roomCode);
    if (!roomCode) {
      throw new Error('Please enter a valid room code.');
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new Error(`Room "${roomCode}" not found.`);
    }
    if (room.status === 'ENDED') {
      throw new Error('This room has already ended.');
    }

    const deviceId = params.deviceId?.trim() || undefined;
    const playerName = (params.playerName ?? '').trim() || 'Player';

    // Reconnect existing active participant if same deviceId rejoins
    if (deviceId) {
      const existing = room.participants.find(
        (p) => p.deviceId === deviceId && p.status === 'joined',
      );
      if (existing) {
        if (existing.socketId && existing.socketId !== socketId) {
          this.unbindSocket(existing.socketId);
        }
        existing.socketId = socketId;
        if (!existing.isHost && (params.playerName ?? '').trim()) {
          existing.name = playerName;
        }
        this.bindSocket(socketId, roomCode, existing.id);
        return {
          room,
          playerId: existing.id,
          snapshot: this.buildSnapshotForPlayer(room, existing.id),
        };
      }
    }

    const activeCount = room.participants.filter(
      (p) => p.status === 'joined',
    ).length;
    if (
      room.config.maxPlayers !== null &&
      activeCount >= room.config.maxPlayers
    ) {
      throw new Error('This room is already full.');
    }

    const playerId = `p_${randomUUID().slice(0, 8)}`;
    const colorIdx =
      (room.participants.length - 1) % PLAYER_COLORS.length;

    const participant: InternalParticipant = {
      id: playerId,
      name: playerName,
      isHost: false,
      isBot: false,
      avatarColor: PLAYER_COLORS[Math.max(0, colorIdx)],
      roomWallet: room.config.startingCoins,
      totalWon: 0,
      totalLost: 0,
      status: 'joined',
      socketId,
      deviceId,
    };

    room.participants.push(participant);
    this.bindSocket(socketId, roomCode, playerId);

    return {
      room,
      playerId,
      snapshot: this.buildSnapshotForPlayer(room, playerId),
    };
  }

  /**
   * Generates the 6 dice faces for the upcoming round before betting opens.
   * Centralized here so future custom/admin result overrides only need to update this method.
   */
  protected generateDiceResults(_room: InternalRoom): number[] {
    return Array.from({ length: 6 }, () => randomInt(1, 7));
  }

  startGame(roomCode: string, playerId: string): InternalRoom {
    const room = this.requireRoom(roomCode);
    if (room.hostId !== playerId) {
      throw new Error('Only the Host can start the game.');
    }
    if (room.status !== 'LOBBY') {
      throw new Error('Game has already started.');
    }

    room.status = 'IN_GAME';
    room.phase = 'SHAKING';
    room.roundNumber = 1;
    room.timeLeft = SHAKE_TIME_SECONDS;
    room.diceResults = this.generateDiceResults(room);
    room.roundBets = [];
    room.lastRoundResultsByPlayer.clear();

    if (room.tickTimer) {
      clearInterval(room.tickTimer);
    }
    room.tickTimer = setInterval(() => {
      this.tickRoom(room);
    }, 1000);

    return room;
  }

  placeBet(
    roomCode: string,
    playerId: string,
    selectedNumber: number,
    amount: number,
  ): InternalRoom {
    const room = this.requireRoom(roomCode);
    if (room.status !== 'IN_GAME') {
      throw new Error('Room is not currently in game.');
    }
    if (room.phase !== 'BETTING_OPEN') {
      throw new Error('Betting is closed for this round.');
    }

    const participant = room.participants.find(
      (p) => p.id === playerId && p.status === 'joined',
    );
    if (!participant) {
      throw new Error('Player is not active in this room.');
    }
    if (participant.isHost) {
      throw new Error(
        'As the Host, you manage the bankroll and settle player bets.',
      );
    }
    if (!Number.isInteger(selectedNumber) || selectedNumber < 1 || selectedNumber > 6) {
      throw new Error('Selected symbol face must be between 1 and 6.');
    }
    if (!Number.isFinite(amount) || amount < 10 || amount % 10 !== 0) {
      throw new Error('Please bet in multiples of ₹10.');
    }
    if (participant.roomWallet < amount) {
      throw new Error('Insufficient Room Wallet balance.');
    }

    participant.roomWallet -= amount;
    room.roundBets.push({
      id: `bet_${randomUUID().slice(0, 8)}`,
      playerId,
      roundNumber: room.roundNumber,
      selectedNumber,
      amount,
    });

    return room;
  }

  exitRoom(
    roomCode: string,
    playerId: string,
    socketId?: string,
  ): { room: InternalRoom; summary: RoomSummaryReport } {
    const room = this.requireRoom(roomCode);
    if (playerId === room.hostId) {
      const endedRoom = this.endRoom(roomCode, playerId);
      const summary =
        endedRoom.summaryByPlayer.get(playerId) ??
        this.buildSummaryForPlayer(endedRoom, playerId, true);
      return { room: endedRoom, summary };
    }

    const participant = room.participants.find((p) => p.id === playerId);
    if (participant) {
      participant.status = 'left';
      if (participant.socketId) {
        this.unbindSocket(participant.socketId);
        participant.socketId = null;
      }
    }
    if (socketId) {
      this.unbindSocket(socketId);
    }

    const summary = this.buildSummaryForPlayer(room, playerId, false);
    room.summaryByPlayer.set(playerId, summary);
    return { room, summary };
  }

  endRoom(roomCode: string, playerId: string): InternalRoom {
    const room = this.requireRoom(roomCode);
    if (room.hostId !== playerId) {
      throw new Error('Only the Host can end the room.');
    }

    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
    }

    room.status = 'ENDED';
    for (const p of room.participants) {
      room.summaryByPlayer.set(
        p.id,
        this.buildSummaryForPlayer(room, p.id, true),
      );
      if (p.socketId) {
        this.unbindSocket(p.socketId);
      }
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
    }
    room.cleanupTimer = setTimeout(() => {
      this.rooms.delete(room.config.roomCode);
    }, 60_000);

    return room;
  }

  handleSocketDisconnect(socketId: string): void {
    const membership = this.socketToMembership.get(socketId);
    if (!membership) return;
    this.socketToMembership.delete(socketId);

    const room = this.rooms.get(membership.roomCode);
    if (!room) return;
    const participant = room.participants.find(
      (p) => p.id === membership.playerId,
    );
    if (participant && participant.socketId === socketId) {
      participant.socketId = null;
    }
  }

  private tickRoom(room: InternalRoom): void {
    if (room.status !== 'IN_GAME') return;

    const nextTime = room.timeLeft - 1;
    if (nextTime > 0) {
      room.timeLeft = nextTime;
      this.broadcastHandler?.(room);
      return;
    }

    if (room.phase === 'SHAKING') {
      room.phase = 'BETTING_OPEN';
      room.timeLeft = BET_TIME_SECONDS;
      this.broadcastHandler?.(room);
    } else if (room.phase === 'BETTING_OPEN') {
      this.settleCurrentRound(room);
      this.broadcastHandler?.(room);
    } else if (room.phase === 'ROLLING') {
      this.settleCurrentRound(room);
      this.broadcastHandler?.(room);
    } else if (room.phase === 'SETTLED') {
      room.roundBets = [];
      room.lastRoundResultsByPlayer.clear();
      room.roundNumber += 1;
      room.diceResults = this.generateDiceResults(room);
      room.phase = 'SHAKING';
      room.timeLeft = SHAKE_TIME_SECONDS;
      this.broadcastHandler?.(room);
    }
  }

  private settleCurrentRound(room: InternalRoom): void {
    room.roundsCompleted += 1;
    const { diceResults, roundNumber, roundBets, participants } = room;

    let hostNetDelta = 0;
    const playerDeltas = new Map<
      string,
      { won: number; lost: number; credit: number }
    >();
    const settledBetsByPlayer = new Map<
      string,
      RoomRoundResult['myBets']
    >();
    const totalsByPlayer = new Map<
      string,
      { totalBet: number; totalWon: number }
    >();

    for (const bet of roundBets) {
      const matchingCount = diceResults.filter(
        (d) => d === bet.selectedNumber,
      ).length;
      const payout =
        matchingCount >= 2 ? bet.amount * (matchingCount + 1) : 0;
      const isWin = payout > 0;

      const delta = playerDeltas.get(bet.playerId) ?? {
        won: 0,
        lost: 0,
        credit: 0,
      };
      if (isWin) {
        const profit = payout - bet.amount;
        delta.won += profit;
        delta.credit += payout;
        hostNetDelta -= profit;
      } else {
        delta.lost += bet.amount;
        hostNetDelta += bet.amount;
      }
      playerDeltas.set(bet.playerId, delta);

      const list = settledBetsByPlayer.get(bet.playerId) ?? [];
      list.push({
        selectedNumber: bet.selectedNumber,
        amount: bet.amount,
        payout,
        matchingCount,
        status: isWin ? 'won' : 'lost',
      });
      settledBetsByPlayer.set(bet.playerId, list);

      const tot = totalsByPlayer.get(bet.playerId) ?? {
        totalBet: 0,
        totalWon: 0,
      };
      tot.totalBet += bet.amount;
      tot.totalWon += payout;
      totalsByPlayer.set(bet.playerId, tot);
    }

    for (const p of participants) {
      if (p.isHost) {
        p.roomWallet = Math.max(0, p.roomWallet + hostNetDelta);
        p.totalWon += Math.max(0, hostNetDelta);
        p.totalLost += Math.max(0, -hostNetDelta);
        continue;
      }
      const delta = playerDeltas.get(p.id);
      if (!delta) continue;
      p.roomWallet += delta.credit;
      p.totalWon += delta.won;
      p.totalLost += delta.lost;
    }

    room.lastRoundResultsByPlayer.clear();
    for (const [pid, myBets] of settledBetsByPlayer.entries()) {
      const tot = totalsByPlayer.get(pid) ?? { totalBet: 0, totalWon: 0 };
      room.lastRoundResultsByPlayer.set(pid, {
        roundNumber,
        diceResults: [...diceResults],
        myTotalBet: tot.totalBet,
        myTotalWon: tot.totalWon,
        myHasWon: tot.totalWon > 0,
        myBets,
        hostNetDelta,
      });
    }

    room.phase = 'SETTLED';
    room.timeLeft = SETTLED_TIME_SECONDS;
  }

  private buildSummaryForPlayer(
    room: InternalRoom,
    playerId: string,
    endedByHost: boolean,
  ): RoomSummaryReport {
    const host = room.participants.find((p) => p.isHost);
    const me = room.participants.find((p) => p.id === playerId);
    const standings = room.participants
      .map((p) => this.toPublicParticipant(p))
      .sort((a, b) => b.roomWallet - a.roomWallet);

    return {
      roomName: room.config.roomName,
      roomCode: room.config.roomCode,
      hostName: host?.name ?? 'Host',
      endedByHost,
      roundsPlayed: room.roundsCompleted,
      myPlayerId: playerId,
      myName: me?.name ?? 'Player',
      myIsHost: playerId === room.hostId,
      myTotalWon: me?.totalWon ?? 0,
      myTotalLost: me?.totalLost ?? 0,
      myFinalWallet: me?.roomWallet ?? 0,
      hostFinalWallet: host?.roomWallet ?? 0,
      standings,
    };
  }

  private toPublicParticipant(p: InternalParticipant): RoomParticipant {
    return {
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      isBot: p.isBot,
      avatarColor: p.avatarColor,
      roomWallet: p.roomWallet,
      totalWon: p.totalWon,
      totalLost: p.totalLost,
      status: p.status,
    };
  }

  private buildMaskedFaceBets(
    room: InternalRoom,
    viewerPlayerId: string,
  ): Record<number, MaskedFaceBetSummary> {
    const map: Record<number, MaskedFaceBetSummary> = {};
    for (let n = 1; n <= 6; n++) {
      map[n] = {
        faceNumber: n,
        otherBettorsCount: 0,
        otherBettorColors: [],
      };
    }

    if (room.phase === 'SETTLED') {
      return map;
    }

    const participantById = new Map(
      room.participants.map((p) => [p.id, p] as const),
    );
    for (const bet of room.roundBets) {
      if (bet.playerId === viewerPlayerId) continue;
      const summary = map[bet.selectedNumber];
      if (!summary) continue;
      summary.otherBettorsCount += 1;
      const color = participantById.get(bet.playerId)?.avatarColor ?? '#38BDF8';
      if (summary.otherBettorColors.length < 5) {
        summary.otherBettorColors.push(color);
      }
    }
    return map;
  }

  buildSnapshotForPlayer(
    room: InternalRoom,
    playerId: string,
  ): RoomSnapshot {
    const myBets: MyRoomBet[] =
      room.phase === 'SETTLED'
        ? []
        : room.roundBets
            .filter((b) => b.playerId === playerId)
            .map((b) => ({
              id: b.id,
              roundNumber: b.roundNumber,
              selectedNumber: b.selectedNumber,
              amount: b.amount,
              status: 'pending',
            }));

    const isRevealed = room.phase === 'SETTLED' || room.status === 'ENDED';

    return {
      config: { ...room.config },
      status: room.status,
      myPlayerId: playerId,
      myIsHost: playerId === room.hostId,
      participants: room.participants
        .filter((p) => p.status === 'joined')
        .map((p) => this.toPublicParticipant(p)),
      roundNumber: room.roundNumber,
      phase: room.phase,
      timeLeft: room.timeLeft,
      betTimeSeconds: BET_TIME_SECONDS,
      rollTimeSeconds: ROLL_TIME_SECONDS,
      intervalTimeSeconds: SETTLED_TIME_SECONDS,
      diceResults: isRevealed ? [...room.diceResults] : [],
      myBets,
      maskedFaceBets: this.buildMaskedFaceBets(room, playerId),
      lastRoundResult: room.lastRoundResultsByPlayer.get(playerId) ?? null,
      summaryReport: room.summaryByPlayer.get(playerId) ?? null,
    };
  }

  private requireRoom(roomCode: string): InternalRoom {
    const normalized = this.normalizeRoomCode(roomCode);
    const room = this.rooms.get(normalized);
    if (!room) {
      throw new Error(`Room "${normalized}" not found.`);
    }
    return room;
  }
}
