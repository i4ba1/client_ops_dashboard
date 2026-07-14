/**
 * A monadic Result type for use cases that need to return either success
 * or a typed error (instead of throwing). Use cases that touch external
 * systems (DB, storage) can return `err` without polluting the call site
 * with try/catch. The presentation layer maps `err.kind` to HTTP codes.
 */
export type Result<T, E = AppError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type AppErrorKind =
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'LOCKED'
  | 'INTERNAL';

export class AppError extends Error {
  constructor(
    public readonly kind: AppErrorKind,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError('NOT_FOUND', message);
  }
  static conflict(message: string): AppError {
    return new AppError('CONFLICT', message);
  }
  static validation(message: string, details?: unknown): AppError {
    return new AppError('VALIDATION', message, details);
  }
  static unauthorized(message = 'Unauthorized'): AppError {
    return new AppError('UNAUTHORIZED', message);
  }
  static forbidden(message = 'Forbidden'): AppError {
    return new AppError('FORBIDDEN', message);
  }
  static locked(message = 'Account locked'): AppError {
    return new AppError('LOCKED', message);
  }
  static internal(message = 'Internal error'): AppError {
    return new AppError('INTERNAL', message);
  }
}
