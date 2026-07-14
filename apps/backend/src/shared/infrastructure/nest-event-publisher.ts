import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEvent, IEventPublisher } from '../domain/events';

/**
 * EventEmitter2-backed publisher. We wrap it in our own interface so the
 * use case layer doesn't import @nestjs/event-emitter directly. Tests
 * inject a fake publisher; production uses this adapter.
 */
@Injectable()
export class NestEventPublisher implements IEventPublisher {
  constructor(private readonly emitter: EventEmitter2) {}

  async publish(event: DomainEvent): Promise<void> {
    await this.emitter.emitAsync(event.type, event.payload);
  }

  publishAsync(event: DomainEvent): void {
    this.emitter.emit(event.type, event.payload);
  }
}
