import { Inject, Injectable } from '@nestjs/common';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.interface';
import { IRevokedAccessTokenRepository } from '../../domain/repositories/revoked-access-token.repository.interface';
import { ITokenService } from '../ports/token-service.interface';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import {
  REFRESH_TOKEN_REPOSITORY,
  REVOKED_ACCESS_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
} from '../../../config/tokens';

export interface LogoutInput {
  rawRefreshToken?: string | undefined;
  accessTokenJti?: string | undefined;
  accessTokenExpiresAt?: Date | undefined;
}

export interface LogoutOutput {
  revoked: boolean;
}

/**
 * Best-effort logout: revokes the refresh token (if provided) and denylists
 * the still-valid access token (if jti + expiry are provided). All operations
 * are idempotent — a second call on the same token is a no-op.
 */
@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(REVOKED_ACCESS_TOKEN_REPOSITORY) private readonly revoked: IRevokedAccessTokenRepository,
    @Inject(TOKEN_SERVICE) private readonly tokens: ITokenService,
  ) {}

  async execute(input: LogoutInput): Promise<Result<LogoutOutput, AppError>> {
    if (input.rawRefreshToken) {
      const hash = this.tokens.hashOpaqueToken(input.rawRefreshToken);
      await this.refreshTokens.revoke(hash);
    }
    if (input.accessTokenJti && input.accessTokenExpiresAt) {
      try {
        await this.revoked.revoke({
          jti: input.accessTokenJti,
          expiresAt: input.accessTokenExpiresAt,
        });
      } catch {
        // Idempotent — a duplicate revoke is fine; swallow.
      }
    }
    return ok({ revoked: true });
  }
}
