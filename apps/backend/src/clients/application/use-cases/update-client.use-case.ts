import { Inject, Injectable } from '@nestjs/common';
import { IClientRepository } from '../../domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { CLIENT_REPOSITORY, EVENT_PUBLISHER } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { ClientStatus } from '@prisma/client';

export interface UpdateClientInput {
  name?: string;
  company?: string | null;
  email?: string;
  phone?: string | null;
  status?: ClientStatus;
  notes?: string | null;
}

@Injectable()
export class UpdateClientUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly repo: IClientRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(id: string, input: UpdateClientInput, actor: RequestUser) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Client not found'));

    if (input.email && input.email.toLowerCase() !== before.email) {
      const conflict = await this.repo.findByEmail(input.email);
      if (conflict && conflict.id !== id) {
        return err(AppError.conflict(`A client with email ${input.email} already exists`));
      }
    }

    const after = await this.repo.update(id, {
      ...input,
      email: input.email?.toLowerCase(),
    });
    await this.events.publish({
      type: 'client.updated',
      payload: { clientId: id, actorId: actor.id },
    });
    return ok(after);
  }
}
