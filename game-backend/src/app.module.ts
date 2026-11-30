import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { RoomModule } from './modules/room/room.module.js';

@Module({
  imports: [RoomModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
