import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'GoodGudi Multiplayer Room Server';
  }
}
