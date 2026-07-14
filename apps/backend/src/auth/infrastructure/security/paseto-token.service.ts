import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { V4 } from 'paseto';
import { createHash, randomBytes } from 'crypto';
import { AppConfig } from '../../../config/app-config';
import { AccessTokenPayload, ITokenService } from '../../application/ports/token-service.interface';
import { IClock } from '../../../shared/domain/clock';
import { CLOCK } from '../../../config/tokens';

/**
 * PASETO v4.public implementation.
 *
 * Why PASETO v4.public over JWT:
 *   - No `alg` header → no "alg: none" bypass, no HS/RS algorithm confusion.
 *   - The signature algorithm (Ed25519) is fixed by the version — there is
 *     no algorithm negotiation at all.
 *   - The footer carries a key-id (`kid`) so key rotation is a non-event.
 *
 * Token format: `v4.public.<base64url-payload>.<base64url-signature>.<base64url-footer>`.
 * We use the footer to carry `{ kid }` and verify against the current key.
 */
@Injectable()
export class PasetoTokenService implements ITokenService {
  private readonly privateKeyPem: string;
  private readonly publicKeyPem: string;
  private readonly keyId: string;
  private readonly accessExpirySeconds: number;

  constructor(
    private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {
    this.privateKeyPem = Buffer.from(this.config.pasetoPrivateKey, 'base64').toString('utf-8');
    this.publicKeyPem = Buffer.from(this.config.pasetoPublicKey, 'base64').toString('utf-8');
    this.keyId = this.config.pasetoKeyId;
    this.accessExpirySeconds = this.parseExpiry(this.config.pasetoAccessExpiry);
  }

  async signAccessToken(input: { userId: string; role: 'ADMIN' | 'STAFF' }): Promise<{
    token: string;
    jti: string;
    expiresAt: Date;
  }> {
    const jti = randomBytes(16).toString('hex');

    const token = await V4.sign(
      { sub: input.userId, role: input.role, jti },
      this.privateKeyPem,
      {
        expiresIn: `${this.accessExpirySeconds}s`,
        footer: JSON.stringify({ kid: this.keyId }),
      },
    );

    return {
      token,
      jti,
      expiresAt: new Date(this.clock.now().getTime() + this.accessExpirySeconds * 1000),
    };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    try {
      const result = (await V4.verify(token, this.publicKeyPem, {
        now: this.clock.now(),
      })) as unknown as AccessTokenPayload;
      if (!result.sub || !result.role || !result.jti) {
        throw new Error('Missing required claims');
      }
      return result;
    } catch {
      // Never leak the underlying crypto error to the caller.
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  generateOpaqueToken(): string {
    return randomBytes(48).toString('hex');
  }

  hashOpaqueToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private parseExpiry(expr: string): number {
    const match = /^(\d+)([smhd])$/.exec(expr);
    if (!match) return 900;
    const value = Number(match[1]);
    const unit = match[2] as 's' | 'm' | 'h' | 'd';
    const multipliers: Record<typeof unit, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * multipliers[unit];
  }
}
