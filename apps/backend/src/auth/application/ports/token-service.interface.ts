export interface AccessTokenPayload {
  sub: string;
  role: 'ADMIN' | 'STAFF';
  jti: string;
  iat?: string;
  /** ISO-8601 UTC string */
  exp?: string;
}

export interface ITokenService {
  signAccessToken(input: { userId: string; role: 'ADMIN' | 'STAFF' }): Promise<{ token: string; jti: string; expiresAt: Date }>;
  verifyAccessToken(token: string): Promise<AccessTokenPayload>;
  generateOpaqueToken(): string;
  hashOpaqueToken(token: string): string;
}
