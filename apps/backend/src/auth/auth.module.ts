import { Global, Module } from '@nestjs/common';
import { AuthController } from './presentation/controllers/auth.controller';
import { LoginUseCase } from './application/use-cases/login.use-case';
import { RefreshUseCase } from './application/use-cases/refresh.use-case';
import { LogoutUseCase } from './application/use-cases/logout.use-case';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository';
import { PrismaRefreshTokenRepository } from './infrastructure/persistence/prisma-refresh-token.repository';
import { PrismaRevokedAccessTokenRepository } from './infrastructure/persistence/prisma-revoked-access-token.repository';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password.hasher';
import { PasetoTokenService } from './infrastructure/security/paseto-token.service';
import {
  PASSWORD_HASHER,
  REFRESH_TOKEN_REPOSITORY,
  REVOKED_ACCESS_TOKEN_REPOSITORY,
  TOKEN_SERVICE,
  USER_REPOSITORY,
} from '../config/tokens';

/**
 * DI wiring for the auth module.
 *
 * Notice: use cases depend on the *symbol* (`USER_REPOSITORY`), not the
 * class. The symbol→class binding is done here. Tests rebind the symbol
 * to an in-memory fake with one line in their test module.
 *
 * Marked @Global so the global PasetoAuthGuard (registered as APP_GUARD
 * in AppModule) can resolve ITokenService and IRevokedAccessTokenRepository
 * without explicit imports.
 */
@Global()
@Module({
  controllers: [AuthController],
  providers: [
    LoginUseCase,
    RefreshUseCase,
    LogoutUseCase,
    PrismaUserRepository,
    PrismaRefreshTokenRepository,
    PrismaRevokedAccessTokenRepository,
    BcryptPasswordHasher,
    PasetoTokenService,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: PrismaRefreshTokenRepository },
    { provide: REVOKED_ACCESS_TOKEN_REPOSITORY, useClass: PrismaRevokedAccessTokenRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    { provide: TOKEN_SERVICE, useClass: PasetoTokenService },
  ],
  exports: [
    TOKEN_SERVICE,
    REVOKED_ACCESS_TOKEN_REPOSITORY,
    REFRESH_TOKEN_REPOSITORY,
  ],
})
export class AuthModule {}
