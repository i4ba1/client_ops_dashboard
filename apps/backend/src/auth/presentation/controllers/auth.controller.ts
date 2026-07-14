import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { LoginRequestDto } from '../dto/login.dto';
import { LoginResponseDto, RefreshResponseDto } from '../dto/responses.dto';
import { LoginUseCase } from '../../application/use-cases/login.use-case';
import { RefreshUseCase } from '../../application/use-cases/refresh.use-case';
import { LogoutUseCase } from '../../application/use-cases/logout.use-case';
import { Public } from '../../../common/decorators/public.decorator';
import { CurrentUser, RequestUser } from '../../../common/decorators/current-user.decorator';
import { ITokenService } from '../../application/ports/token-service.interface';
import { TOKEN_SERVICE } from '../../../config/tokens';

export const REFRESH_COOKIE_NAME = 'refresh_token';

const REFRESH_COOKIE_BASE_OPTS = {
  httpOnly: true,
  secure: true, // overridden below for dev
  sameSite: 'strict' as const,
  path: '/api/v1/auth',
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly login: LoginUseCase,
    private readonly refresh: RefreshUseCase,
    private readonly logout: LogoutUseCase,
    @Inject(TOKEN_SERVICE) private readonly tokens: ITokenService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // 5 req/min on login specifically
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async loginRoute(
    @Body() dto: LoginRequestDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    const result = await this.login.execute({
      email: dto.email,
      password: dto.password,
      deviceLabel: dto.deviceLabel,
    });
    if (!result.ok) throw result.error; // filter maps AppError → HTTP

    res.cookie(REFRESH_COOKIE_NAME, result.value.refreshToken, {
      ...REFRESH_COOKIE_BASE_OPTS,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return {
      accessToken: result.value.accessToken,
      accessTokenExpiresAt: result.value.accessTokenExpiresAt.toISOString(),
      refreshToken: result.value.refreshToken,
      user: result.value.user,
    };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refreshRoute(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RefreshResponseDto> {
    const raw = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!raw) throw new UnauthorizedException('Missing refresh cookie');

    const result = await this.refresh.execute({ rawRefreshToken: raw });
    if (!result.ok) throw result.error;

    res.cookie(REFRESH_COOKIE_NAME, result.value.refreshToken, {
      ...REFRESH_COOKIE_BASE_OPTS,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return {
      accessToken: result.value.accessToken,
      accessTokenExpiresAt: result.value.accessTokenExpiresAt.toISOString(),
      refreshToken: result.value.refreshToken,
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logoutRoute(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: RequestUser,
  ): Promise<{ success: true; data: null }> {
    const raw = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await this.logout.execute({
      rawRefreshToken: raw,
      accessTokenJti: user?.jti,
      accessTokenExpiresAt: user?.exp ? new Date(user.exp) : undefined,
    });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return { success: true, data: null };
  }
}
