import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PUBLIC_METADATA } from '../decorators/public.decorator';
import { REVOKED_ACCESS_TOKEN_REPOSITORY, TOKEN_SERVICE } from '../../config/tokens';
import { ITokenService } from '../../auth/application/ports/token-service.interface';
import { IRevokedAccessTokenRepository } from '../../auth/domain/repositories/revoked-access-token.repository.interface';

@Injectable()
export class PasetoAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokens: ITokenService,
    @Inject(REVOKED_ACCESS_TOKEN_REPOSITORY)
    private readonly revoked: IRevokedAccessTokenRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = header.slice('Bearer '.length).trim();
    const payload = await this.tokens.verifyAccessToken(token);

    if (await this.revoked.isRevoked(payload.jti)) {
      throw new UnauthorizedException('Token has been revoked');
    }

    (request as Request & { user: unknown }).user = {
      id: payload.sub,
      role: payload.role,
      jti: payload.jti,
      exp: payload.exp,
    };
    return true;
  }
}
