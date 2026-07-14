import { Global, Module } from '@nestjs/common';
import { CLOCK } from './tokens';
import { SYSTEM_CLOCK } from '../shared/domain/clock';

/**
 * Exposes `IClock` (the system clock by default) as a global provider.
 * Importing this once in AppModule is enough for every feature module
 * to inject `IClock` without re-providing. Tests can override the
 * `CLOCK` token with a fake clock in their test modules.
 */
@Global()
@Module({
  providers: [{ provide: CLOCK, useValue: SYSTEM_CLOCK }],
  exports: [CLOCK],
})
export class ClockCoreModule {}
