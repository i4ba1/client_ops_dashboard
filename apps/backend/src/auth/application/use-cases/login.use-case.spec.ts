/**
 * Unit tests for LoginUseCase.
 *
 * All collaborators (repositories, hasher, token service) are stubbed in
 * here so this test runs in milliseconds and exercises the business
 * rules of the use case in isolation — no DB, no Mongo, no NestJS.
 */
import { LoginUseCase, LoginInput } from './login.use-case';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.interface';
import { IPasswordHasher } from '../ports/password-hasher.interface';
import { ITokenService } from '../ports/token-service.interface';
import { IClock } from '../../../shared/domain/clock';
import { AppConfig } from '../../../config/app-config';
import { Role } from '@prisma/client';
import { User } from '../../domain/entities/user.entity';
import { AppError } from '../../../shared/domain/result';

const TEST_NOW = new Date('2026-01-15T12:00:00.000Z');

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u-1',
    email: 'admin@example.com',
    name: 'Admin',
    role: Role.ADMIN,
    passwordHash: 'hashed:correct-password',
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function makeSut(opts: { user?: User | null } = {}) {
  const user = opts.user === undefined ? makeUser() : opts.user;
  const users: jest.Mocked<IUserRepository> = {
    findById: jest.fn(),
    findByEmail: jest.fn(async (email) => (user && user.email === email ? user : null)),
    create: jest.fn(),
    update: jest.fn(async (id, patch) => ({ ...(user as User), ...patch, id })),
  };
  const refreshTokens: jest.Mocked<IRefreshTokenRepository> = {
    create: jest.fn(async (input) => ({
      id: 'rt-1',
      userId: input.userId,
      tokenHash: input.tokenHash,
      deviceLabel: input.deviceLabel,
      expiresAt: input.expiresAt,
      revoked: false,
      createdAt: new Date(),
    })),
    findActive: jest.fn(),
    revoke: jest.fn(),
    revokeAllForUser: jest.fn(),
    deleteExpired: jest.fn(),
  };
  const hasher: jest.Mocked<IPasswordHasher> = {
    hash: jest.fn(async (p) => `hashed:${p}`),
    verify: jest.fn(async (p, h) => h === `hashed:${p}`),
  };
  const tokens: jest.Mocked<ITokenService> = {
    signAccessToken: jest.fn(async ({ userId, role }) => ({
      token: `access.${userId}.${role}`,
      jti: 'jti-1',
      expiresAt: new Date(TEST_NOW.getTime() + 15 * 60 * 1000),
    })),
    verifyAccessToken: jest.fn(),
    generateOpaqueToken: jest.fn(() => 'opaque-refresh-token'),
    hashOpaqueToken: jest.fn((t) => `sha:${t}`),
  };
  const clock: IClock = { now: () => TEST_NOW };
  const config = {
    refreshTokenExpiry: '7d',
  } as unknown as AppConfig;

  const sut = new LoginUseCase(users, refreshTokens, hasher, tokens, config, clock);
  return { sut, users, refreshTokens, hasher, tokens };
}

const validInput: LoginInput = { email: 'admin@example.com', password: 'correct-password' };

describe('LoginUseCase', () => {
  it('returns 401 (Invalid credentials) for unknown email — same response as wrong password to prevent enumeration', async () => {
    const { sut } = makeSut({ user: null });
    const r = await sut.execute(validInput);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBeInstanceOf(AppError);
    if (!r.ok) expect(r.error.kind).toBe('UNAUTHORIZED');
    if (!r.ok) expect(r.error.message).toBe('Invalid credentials');
  });

  it('returns 401 + bumps failedLoginAttempts on wrong password', async () => {
    const { sut, users } = makeSut();
    const r = await sut.execute({ ...validInput, password: 'wrong' });
    expect(r.ok).toBe(false);
    expect(users.update).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ failedLoginAttempts: 1, lockedUntil: null }),
    );
  });

  it('locks the account after 5 failed attempts and resets the counter', async () => {
    const { sut, users } = makeSut({ user: makeUser({ failedLoginAttempts: 4 }) });
    const r = await sut.execute({ ...validInput, password: 'wrong' });
    expect(r.ok).toBe(false);
    expect(users.update).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({
        failedLoginAttempts: 0,
        lockedUntil: expect.any(Date),
      }),
    );
  });

  it('returns 403 LOCKED while lockedUntil is in the future', async () => {
    const { sut } = makeSut({
      user: makeUser({ lockedUntil: new Date(TEST_NOW.getTime() + 60_000) }),
    });
    const r = await sut.execute(validInput);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('LOCKED');
  });

  it('issues access + refresh tokens on successful login and clears the failure counter', async () => {
    const { sut, users, refreshTokens, tokens, hasher } = makeSut({
      user: makeUser({ failedLoginAttempts: 3 }),
    });
    const r = await sut.execute(validInput);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.accessToken).toBe('access.u-1.ADMIN');
      expect(r.value.refreshToken).toBe('opaque-refresh-token');
      expect(r.value.user.email).toBe('admin@example.com');
    }
    expect(hasher.verify).toHaveBeenCalledWith('correct-password', 'hashed:correct-password');
    expect(tokens.signAccessToken).toHaveBeenCalledWith({ userId: 'u-1', role: 'ADMIN' });
    expect(refreshTokens.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u-1', tokenHash: 'sha:opaque-refresh-token' }),
    );
    expect(users.update).toHaveBeenCalledWith('u-1', {
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
  });
});
