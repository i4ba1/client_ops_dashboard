export interface IRevokedAccessTokenRepository {
  isRevoked(jti: string): Promise<boolean>;
  revoke(input: { jti: string; expiresAt: Date }): Promise<void>;
  deleteExpired(before: Date): Promise<number>;
}
