import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
  InternalServerErrorException,
  Logger,
  HttpException,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt.guard.js';

@Controller(['auth', 'api/auth'])
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  private readonly logger = new Logger(AuthController.name);

  @Post('login')
  async login(
    @Body()
    body: {
      mobile?: string;
      username?: string;
      email?: string;
      password: string;
      deviceId?: string;
      sessionId?: string;
    },
  ) {
    try {
      const identifier = body.mobile || body.username || body.email || '';
      return await this.authService.login(
        identifier,
        body.password,
        body.deviceId,
        body.sessionId,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Login error', error instanceof Error ? error.stack : String(error));
      throw new InternalServerErrorException('Login failed, check server logs');
    }
  }

  @Post('demo')
  async loginDemo(@Body() body: { deviceId?: string }) {
    try {
      return await this.authService.loginDemo(body?.deviceId);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Demo login error', error instanceof Error ? error.stack : String(error));
      throw new InternalServerErrorException('Demo mode connection failed');
    }
  }

  @Post('demo/refill')
  @UseGuards(JwtAuthGuard)
  async refillDemo(@Req() req: any, @Body() body: { userId?: string }) {
    const userId = req.user?.sub || body?.userId;
    if (!userId) {
      throw new BadRequestException('userId is required');
    }
    return await this.authService.refillDemo(userId);
  }

  @Post('logout')
  async logout(@Req() req: any, @Body() body: { userId?: string }) {
    // If request has bearer token, JwtStrategy would have placed sub on req.user
    const userId = req.user?.sub || body?.userId;
    if (userId) {
      await this.authService.logout(userId);
    }
    return { ok: true };
  }

  @Post('refresh')
  async refresh(@Body() body: { userId?: string; refreshToken?: string }) {
    const refreshToken = body?.refreshToken;
    if (!refreshToken) {
      throw new BadRequestException('refreshToken is required');
    }
    try {
      return await this.authService.refreshTokens(body?.userId, refreshToken);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Refresh error', error instanceof Error ? error.stack : String(error));
      throw new InternalServerErrorException('Refresh failed, check server logs');
    }
  }
}
