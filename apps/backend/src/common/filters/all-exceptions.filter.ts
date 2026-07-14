import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { AppError } from '../../shared/domain/result';

interface ErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

const STATUS_BY_KIND: Record<string, number> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  VALIDATION: HttpStatus.UNPROCESSABLE_ENTITY,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  LOCKED: HttpStatus.FORBIDDEN,
  INTERNAL: HttpStatus.INTERNAL_SERVER_ERROR,
};

/**
 * Catches every uncaught exception and returns a sanitised envelope.
 * Stack traces are logged server-side only; the client only sees
 * `{ success: false, error: { code, message, details? } }`.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const envelope = this.toEnvelope(exception);
    if (envelope.status >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
        exception instanceof Error ? exception.name : undefined,
      );
    }
    response.status(envelope.status).json(envelope.body);
  }

  private toEnvelope(exception: unknown): { status: number; body: ErrorEnvelope } {
    if (exception instanceof AppError) {
      const status = STATUS_BY_KIND[exception.kind] ?? HttpStatus.INTERNAL_SERVER_ERROR;
      return {
        status,
        body: {
          success: false,
          error: {
            code: exception.kind,
            message: exception.message,
            details: exception.details,
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message = typeof res === 'string' ? res : (res as { message?: string }).message ?? exception.message;
      const details = (res as { message?: unknown }).message;
      return {
        status,
        body: {
          success: false,
          error: {
            code: exception.name,
            message: Array.isArray(message) ? 'Validation failed' : (message as string),
            details: Array.isArray(details) ? details : undefined,
          },
        },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      },
    };
  }
}
