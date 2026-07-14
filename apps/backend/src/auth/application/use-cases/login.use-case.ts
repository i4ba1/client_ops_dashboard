import { Inject, Injectable } from '@nestjs/common';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.interface';
import { IPasswordHasher } from '../ports/password-hasher.interface';
import { ITokenService } from '../ports/token-service.interface';
import { IClock } from '../../../shared/domain/clock';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { AppConfig } from '../../../config/app-config';
import {
  CLOCK,
  PASSWORD_HASHER,
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../../../config/tokens';

export interface LoginInput {
  email: string;
  password: string;
  deviceLabel?: string;
}

export interface LoginOutput {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  user: { id: string; email: string; name: string; role: 'ADMIN' | 'STAFF' };
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    @Inject(TOKEN_SERVICE) private readonly tokens: ITokenService,
    private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {}

  async execute(input: LoginInput): Promise<Result<LoginOutput, AppError>> {
    const user = await this.users.findByEmail(input.email);
    if (!user) {
      // Same response as wrong password — do not leak whether the email exists.
      return err(AppError.unauthorized('Invalid credentials'));
    }

    if (user.lockedUntil && user.lockedUntil > this.clock.now()) {
      return err(
        AppError.locked(
          'Account temporarily locked due to repeated failed login attempts. Try again later.',
        ),
      );
    }

    const passwordValid = await this.hasher.verify(input.password, user.passwordHash);
    if (!passwordValid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
      await this.users.update(user.id, {
        failedLoginAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock
          ? new Date(this.clock.now().getTime() + LOCKOUT_MINUTES * 60 * 1000)
          : null,
      });
      return err(AppError.unauthorized('Invalid credentials'));
    }

    // Success — clear failure counter and issue tokens.
    await this.users.update(user.id, { failedLoginAttempts: 0, lockedUntil: null });

    const access = await this.tokens.signAccessToken({ userId: user.id, role: user.role });
    const refreshToken = this.tokens.generateOpaqueToken();
    const refreshHash = this.tokens.hashOpaqueToken(refreshToken);
    const refreshExpiresAt = this.parseExpiryMs(this.config.refreshTokenExpiry, this.clock.now());

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: refreshHash,
      deviceLabel: input.deviceLabel ?? null,
      expiresAt: refreshExpiresAt,
    });

    return ok({
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  }

  private parseExpiryMs(expr: string, from: Date): Date {
    const match = /^(\d+)([smhd])$/.exec(expr);
    if (!match) return new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
    const value = Number(match[1]);
    const unit = match[2] as 's' | 'm' | 'h' | 'd';
    const multipliers: Record<typeof unit, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return new Date(from.getTime() + value * multipliers[unit]);
  }
}
