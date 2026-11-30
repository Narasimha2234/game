import { Controller, Get, Optional } from '@nestjs/common';
import { AppService } from './app.service.js';
import { RoomService } from './modules/room/room.service.js';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Optional() private readonly roomService?: RoomService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      message: 'GoodGudi Room Backend is healthy and running',
      service: 'goodgudi-room-backend',
      activeRooms: this.roomService?.getActiveRoomCount() ?? 0,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
