import { Inject, Injectable } from '@nestjs/common';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.interface';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { ITokenService } from '../ports/token-service.interface';
import { IClock } from '../../../shared/domain/clock';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { AppConfig } from '../../../config/app-config';
import {
  CLOCK,
  REFRESH_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../../../config/tokens';

export interface RefreshInput {
  rawRefreshToken: string;
}

export interface RefreshOutput {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
}

/**
 * Implements refresh-token rotation:
 *   1. Hash the incoming token, look it up (must exist, not revoked, not expired).
 *   2. Revoke the used token.
 *   3. Issue a brand-new access token AND a brand-new refresh token.
 *   4. Persist the new refresh token (old one is dead).
 *
 * If the incoming token is unknown/expired/revoked, this is a 401 — including
 * the case where an attacker replays a token the legitimate user already
 * rotated. (Reuse detection can be added by revoking the user's entire
 * family on unknown-token-presented — out of scope for v1.)
 */
@Injectable()
export class RefreshUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(TOKEN_SERVICE) private readonly tokens: ITokenService,
    private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {}

  async execute(input: RefreshInput): Promise<Result<RefreshOutput, AppError>> {
    const tokenHash = this.tokens.hashOpaqueToken(input.rawRefreshToken);
    const stored = await this.refreshTokens.findActive(tokenHash);
    if (!stored) return err(AppError.unauthorized('Invalid or expired refresh token'));

    const user = await this.users.findById(stored.userId);
    if (!user) return err(AppError.unauthorized('User no longer exists'));

    await this.refreshTokens.revoke(tokenHash);

    const access = await this.tokens.signAccessToken({ userId: user.id, role: user.role });
    const newRefresh = this.tokens.generateOpaqueToken();
    const newHash = this.tokens.hashOpaqueToken(newRefresh);
    const refreshExpiresAt = this.parseExpiryMs(this.config.refreshTokenExpiry, this.clock.now());

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: newHash,
      deviceLabel: stored.deviceLabel,
      expiresAt: refreshExpiresAt,
    });

    return ok({
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken: newRefresh,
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
