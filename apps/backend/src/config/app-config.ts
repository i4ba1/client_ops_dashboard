import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import { AppEnv } from './env.validation';
import { Role } from '@prisma/client';

/**
 * Typed wrapper around ConfigService. Injecting ConfigService<{...}> directly
 * is verbose; this lets use cases/guards ask for `AppConfig` and get strict
 * types for the values they care about. Keeps the env shape in one place.
 *
 * At runtime the constructor takes a plain ConfigService; the generic
 * types are erased. We re-cast to `ConfigService<AppEnv, true>` for
 * compile-time strictness.
 */
@Injectable()
export class AppConfig {
  private readonly raw: ConfigService<AppEnv, true>;

  constructor(raw: ConfigService) {
    this.raw = raw as unknown as ConfigService<AppEnv, true>;
  }

  get nodeEnv(): AppEnv['NODE_ENV'] {
    return this.raw.get('NODE_ENV', { infer: true });
  }
  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }
  get isTest(): boolean {
    return this.nodeEnv === 'test';
  }

  get port(): number {
    return this.raw.get('PORT', { infer: true });
  }
  get databaseUrl(): string {
    return this.raw.get('DATABASE_URL', { infer: true });
  }
  get mongoUri(): string {
    return this.raw.get('MONGO_URI', { infer: true });
  }

  get pasetoPrivateKey(): string {
    return this.raw.get('PASETO_PRIVATE_KEY', { infer: true });
  }
  get pasetoPublicKey(): string {
    return this.raw.get('PASETO_PUBLIC_KEY', { infer: true });
  }
  get pasetoKeyId(): string {
    return this.raw.get('PASETO_KEY_ID', { infer: true });
  }
  get pasetoAccessExpiry(): string {
    return this.raw.get('PASETO_ACCESS_EXPIRY', { infer: true });
  }
  get refreshTokenExpiry(): string {
    return this.raw.get('REFRESH_TOKEN_EXPIRY', { infer: true });
  }

  get corsOrigins(): string[] {
    return (this.raw.get('CORS_ORIGIN', { infer: true }) as string)
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);
  }

  get rateLimitTtl(): number {
    return this.raw.get('RATE_LIMIT_TTL', { infer: true });
  }
  get rateLimitMax(): number {
    return this.raw.get('RATE_LIMIT_MAX', { infer: true });
  }

  get discordWebhookUrl(): string | undefined {
    const v = this.raw.get('DISCORD_WEBHOOK_URL', { infer: true });
    return v ? v : undefined;
  }

  get uploadDir(): string {
    return this.raw.get('UPLOAD_DIR', { infer: true });
  }
  get uploadMaxBytes(): number {
    return this.raw.get('UPLOAD_MAX_BYTES', { infer: true });
  }
  get uploadAllowedMime(): string[] {
    return this.raw.get('UPLOAD_ALLOWED_MIME', { infer: true }) as unknown as string[];
  }

  get logLevel(): AppEnv['LOG_LEVEL'] {
    return this.raw.get('LOG_LEVEL', { infer: true });
  }
}

export const APP_CONFIG = Symbol('AppConfig');
export type UserRole = Role;
