import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return server greeting', () => {
      expect(appController.getHello()).toBe('GoodGudi Multiplayer Room Server');
    });
  });

  describe('health', () => {
    it('should return ok status and health message', () => {
      const res = appController.getHealth();
      expect(res.status).toBe('ok');
      expect(res.message).toBe('GoodGudi Room Backend is healthy and running');
      expect(res.service).toBe('goodgudi-room-backend');
    });
  });
});
