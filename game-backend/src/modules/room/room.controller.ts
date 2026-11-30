import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { RoomService } from './room.service.js';

@Controller('rooms')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Get(':code')
  getRoomInfo(@Param('code') code: string) {
    const room = this.roomService.getRoom(code);
    if (!room) {
      throw new NotFoundException(`Room "${code}" not found.`);
    }
    return {
      roomCode: room.config.roomCode,
      roomName: room.config.roomName,
      status: room.status,
      maxPlayers: room.config.maxPlayers,
      startingCoins: room.config.startingCoins,
      playerCount: room.participants.filter((p) => p.status === 'joined').length,
    };
  }
}
