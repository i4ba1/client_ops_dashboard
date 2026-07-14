import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../config/prisma.service';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.interface';
import { RefreshToken } from '../../domain/entities/refresh-token.entity';

@Injectable()
export class PrismaRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    userId: string;
    tokenHash: string;
    deviceLabel: string | null;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    const row = await this.prisma.refreshToken.create({ data: input });
    return toDomain(row);
  }

  async findActive(tokenHash: string): Promise<RefreshToken | null> {
    const row = await this.prisma.refreshToken.findFirst({
      where: { tokenHash, revoked: false, expiresAt: { gt: new Date() } },
    });
    return row ? toDomain(row) : null;
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { tokenHash }, data: { revoked: true } });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId }, data: { revoked: true } });
  }

  async deleteExpired(before: Date): Promise<number> {
    const res = await this.prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: before } }, { revoked: true, createdAt: { lt: before } }] },
    });
    return res.count;
  }
}

function toDomain(row: {
  id: string;
  userId: string;
  tokenHash: string;
  deviceLabel: string | null;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
}): RefreshToken {
  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    deviceLabel: row.deviceLabel,
    expiresAt: row.expiresAt,
    revoked: row.revoked,
    createdAt: row.createdAt,
  };
}
