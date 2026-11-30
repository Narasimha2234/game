import { OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { RoomService, type InternalRoom } from './room.service.js';
import type { CreateRoomParams, JoinRoomParams } from './room.types.js';

interface RoomActionPayload {
  roomCode: string;
  playerId: string;
}

interface PlaceBetPayload extends RoomActionPayload {
  selectedNumber: number;
  amount: number;
}

@WebSocketGateway({
  namespace: '/room',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RoomGateway implements OnModuleInit, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly roomService: RoomService) {}

  onModuleInit(): void {
    this.roomService.setBroadcastHandler((room) => this.broadcastRoom(room));
  }

  handleDisconnect(client: Socket): void {
    this.roomService.handleSocketDisconnect(client.id);
  }

  private broadcastRoom(room: InternalRoom, excludePlayerId?: string): void {
    for (const participant of room.participants) {
      if (excludePlayerId && participant.id === excludePlayerId) continue;
      if (!participant.socketId) continue;
      if (participant.status !== 'joined' && room.status !== 'ENDED') continue;

      const snapshot = this.roomService.buildSnapshotForPlayer(
        room,
        participant.id,
      );
      this.server.to(participant.socketId).emit('room:snapshot', snapshot);
    }
  }

  @SubscribeMessage('room:create')
  handleCreateRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: CreateRoomParams,
  ) {
    try {
      const { snapshot } = this.roomService.createRoom(payload, client.id);
      return { ok: true, snapshot };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not create room.' };
    }
  }

  @SubscribeMessage('room:join')
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomParams,
  ) {
    try {
      const { room, playerId, snapshot } = this.roomService.joinRoom(
        payload,
        client.id,
      );
      this.broadcastRoom(room, playerId);
      return { ok: true, snapshot };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not join room.' };
    }
  }

  @SubscribeMessage('room:start')
  handleStartGame(@MessageBody() payload: RoomActionPayload) {
    try {
      const room = this.roomService.startGame(
        payload.roomCode,
        payload.playerId,
      );
      this.broadcastRoom(room);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not start game.' };
    }
  }

  @SubscribeMessage('room:bet')
  handlePlaceBet(@MessageBody() payload: PlaceBetPayload) {
    try {
      const room = this.roomService.placeBet(
        payload.roomCode,
        payload.playerId,
        payload.selectedNumber,
        payload.amount,
      );
      this.broadcastRoom(room);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not place bet.' };
    }
  }

  @SubscribeMessage('room:exit')
  handleExitRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionPayload,
  ) {
    try {
      const { room, summary } = this.roomService.exitRoom(
        payload.roomCode,
        payload.playerId,
        client.id,
      );
      this.broadcastRoom(room, payload.playerId);
      return { ok: true, summary };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not exit room.' };
    }
  }

  @SubscribeMessage('room:end')
  handleEndRoom(@MessageBody() payload: RoomActionPayload) {
    try {
      const room = this.roomService.endRoom(
        payload.roomCode,
        payload.playerId,
      );
      this.broadcastRoom(room);
      const summary =
        room.summaryByPlayer.get(payload.playerId) ??
        this.roomService.buildSnapshotForPlayer(room, payload.playerId)
          .summaryReport;
      return { ok: true, summary };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? 'Could not end room.' };
    }
  }
}
