import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Response } from 'express';

interface SuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

/**
 * Wraps successful controller return values in `{ success: true, data, meta? }`.
 * Controllers don't need to wrap their responses themselves; they just return
 * the data. If the controller already returned an envelope (e.g. paginated
 * list with `meta`), pass it through unchanged.
 */
@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<T, SuccessEnvelope<T>> {
  intercept(_: ExecutionContext, next: CallHandler<T>): Observable<SuccessEnvelope<T>> {
    return next.handle().pipe(
      map((payload) => {
        if (
          payload !== null &&
          typeof payload === 'object' &&
          'success' in payload &&
          (payload as { success: unknown }).success === true
        ) {
          return payload as unknown as SuccessEnvelope<T>;
        }
        if (
          payload !== null &&
          typeof payload === 'object' &&
          'success' in payload) {
          return payload as unknown as SuccessEnvelope<T>;
        }
        return { success: true, data: payload as T };
      }),
    );
  }
}

// re-export for type clarity
export type { Response as ExpressResponse };
