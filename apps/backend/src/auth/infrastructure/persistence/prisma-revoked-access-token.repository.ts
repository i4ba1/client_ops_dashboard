import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../config/prisma.service';
import { IRevokedAccessTokenRepository } from '../../domain/repositories/revoked-access-token.repository.interface';

@Injectable()
export class PrismaRevokedAccessTokenRepository implements IRevokedAccessTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isRevoked(jti: string): Promise<boolean> {
    const row = await this.prisma.revokedAccessToken.findUnique({ where: { jti } });
    return row !== null;
  }

  async revoke(input: { jti: string; expiresAt: Date }): Promise<void> {
    try {
      await this.prisma.revokedAccessToken.create({ data: input });
    } catch (e) {
      // Unique constraint on jti — duplicate revoke is fine.
      if (this.isUniqueViolation(e)) return;
      throw e;
    }
  }

  async deleteExpired(before: Date): Promise<number> {
    const res = await this.prisma.revokedAccessToken.deleteMany({
      where: { expiresAt: { lt: before } },
    });
    return res.count;
  }

  private isUniqueViolation(e: unknown): boolean {
    return (
      typeof e === 'object' &&
      e !== null &&
      'code' in e &&
      (e as { code: string }).code === 'P2002'
    );
  }
}
