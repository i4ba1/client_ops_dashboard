export interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  deviceLabel: string | null;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
}
