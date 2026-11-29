import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { UserService } from '../user/user.service.js';
import { UserRole } from '../user/roles/user.role.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly userService: UserService,
  ) {}

  private get accessSecret(): string {
    return this.config.get('JWT_ACCESS_TOKEN_SECRET') || 'goodgudiSecureJwtAccessSecret2026';
  }

  private get refreshSecret(): string {
    return this.config.get('JWT_REFRESH_TOKEN_SECRET') || 'goodgudiSecureJwtRefreshSecret2026';
  }

  private get accessExpiration(): string {
    return this.config.get('JWT_ACCESS_EXPIRATION') || '15m';
  }

  private get refreshExpiration(): string {
    return this.config.get('JWT_REFRESH_EXPIRATION') || '7d';
  }

  async login(
    mobile: string,
    password: string,
    deviceId?: string,
    clientSessionId?: string,
  ) {
    // userService.login validates credentials and returns sanitized user
    const user = await this.userService.login({ mobile, password });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    // Strict Single-Device Enforcement
    if (user.role === UserRole.USER) {
      const fullUser = await this.userService.getUserById(user.id);
      const now = Date.now();
      const lastActiveTime = fullUser.lastActiveAt ? new Date(fullUser.lastActiveAt).getTime() : 0;
      const isCurrentlyActive = !!(fullUser.activeSessionId && (now - lastActiveTime < 60 * 1000));

      // Same device check: if re-logging in on the exact same device, allow immediately
      const isSameDevice = !!(
        (deviceId && fullUser.activeDeviceId === deviceId) ||
        (clientSessionId && fullUser.activeSessionId === clientSessionId)
      );

      if (isCurrentlyActive && !isSameDevice) {
        throw new ConflictException(
          'This account is already active in another device. Only 1 active device is allowed per account. Please logout from the old device to login here.',
        );
      }
    }

    const tokens = await this.getTokens(user.id, user.role);
    // hash and store refresh token
    const hashed = await bcrypt.hash(tokens.refreshToken, 10);
    await this.userService.setRefreshToken(user.id, hashed);

    // Generate and register active session
    const sessionId = randomUUID();
    await this.userService.updateActiveSession(user.id, sessionId, deviceId || 'Mobile App');

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      sessionId,
      user,
    };
  }

  async loginDemo(deviceId?: string) {
    const demoUser = await this.userService.findOrCreateDemoUser(deviceId);

    const tokens = await this.getTokens(demoUser.id, demoUser.role);
    const hashed = await bcrypt.hash(tokens.refreshToken, 10);
    await this.userService.setRefreshToken(demoUser.id, hashed);

    const sessionId = randomUUID();
    await this.userService.updateActiveSession(demoUser.id, sessionId, deviceId || 'Demo Device');

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      sessionId,
      user: {
        id: demoUser.id,
        name: demoUser.name,
        mobile: demoUser.mobile,
        email: demoUser.email,
        role: demoUser.role,
        walletBalance: demoUser.walletBalance,
        isActive: demoUser.isActive,
        isDemo: true,
        createdAt: demoUser.createdAt,
      },
    };
  }

  async refillDemo(userId: string) {
    const balance = await this.userService.refillDemoUser(userId);
    return { ok: true, walletBalance: balance };
  }

  async logout(userId: string) {
    await this.userService.setRefreshToken(userId, null);
    await this.userService.clearActiveSession(userId);
    return { ok: true };
  }

  async refreshTokens(userId?: string, refreshToken?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    let effectiveUserId = userId;

    // If userId not provided in body, extract it from the cryptographically signed refreshToken
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.refreshSecret,
      });
      if (!effectiveUserId && payload?.sub) {
        effectiveUserId = payload.sub;
      }
    } catch {
      throw new UnauthorizedException('Refresh token is expired or invalid. Please log in again.');
    }

    if (!effectiveUserId) {
      throw new UnauthorizedException('Invalid token claims');
    }

    const user = await this.userService.getUserById(effectiveUserId);
    if (!user || user.isActive === false) {
      throw new UnauthorizedException('Account is deactivated or does not exist');
    }

    if (!user.refreshToken) {
      throw new UnauthorizedException('Session expired. Please log in again.');
    }

    const isMatch = await bcrypt.compare(refreshToken, user.refreshToken);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid or reused refresh token. Please log in again.');
    }

    // Rotate tokens
    const tokens = await this.getTokens(user.id, user.role);
    const hashed = await bcrypt.hash(tokens.refreshToken, 10);
    await this.userService.setRefreshToken(user.id, hashed);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        walletBalance: user.walletBalance,
        isActive: user.isActive,
      },
    };
  }

  private async getTokens(userId: string, role: string) {
    const payload = { sub: userId, role };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.accessSecret,
      expiresIn: this.accessExpiration as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshExpiration as any,
    });

    return { accessToken, refreshToken };
  }
}
