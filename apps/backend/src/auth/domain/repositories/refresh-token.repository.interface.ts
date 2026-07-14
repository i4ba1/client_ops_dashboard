import { RefreshToken } from '../entities/refresh-token.entity';

export interface IRefreshTokenRepository {
  create(input: {
    userId: string;
    tokenHash: string;
    deviceLabel: string | null;
    expiresAt: Date;
  }): Promise<RefreshToken>;
  findActive(tokenHash: string): Promise<RefreshToken | null>;
  revoke(tokenHash: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
  deleteExpired(before: Date): Promise<number>;
}
