import { Inject, Injectable } from '@nestjs/common';
import { IClientRepository } from '../../domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { CLIENT_REPOSITORY, EVENT_PUBLISHER } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';

@Injectable()
export class ArchiveClientUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly repo: IClientRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(id: string, actor: RequestUser) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Client not found'));
    if (before.status === 'ARCHIVED') {
      return ok(before); // idempotent
    }
    const after = await this.repo.archive(id);
    await this.events.publish({
      type: 'client.archived',
      payload: { clientId: id, actorId: actor.id },
    });
    return ok(after);
  }
}
