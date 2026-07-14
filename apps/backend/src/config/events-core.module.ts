import { Global, Module } from '@nestjs/common';
import { NestEventPublisher } from '../shared/infrastructure/nest-event-publisher';
import { EVENT_PUBLISHER } from './tokens';

/**
 * Exposes `IEventPublisher` (the NestEventEmitter2-backed implementation)
 * as a global provider. Any feature module can inject it without
 * explicitly importing this module.
 */
@Global()
@Module({
  providers: [NestEventPublisher, { provide: EVENT_PUBLISHER, useExisting: NestEventPublisher }],
  exports: [EVENT_PUBLISHER],
})
export class EventsCoreModule {}
