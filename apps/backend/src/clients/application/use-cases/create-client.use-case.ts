import { Inject, Injectable } from '@nestjs/common';
import { IClientRepository } from '../../domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import { CLIENT_REPOSITORY, EVENT_PUBLISHER } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { ClientStatus } from '@prisma/client';

export interface CreateClientInput {
  name: string;
  company?: string | null;
  email: string;
  phone?: string | null;
  status?: ClientStatus;
  notes?: string | null;
}

@Injectable()
export class CreateClientUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly repo: IClientRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
  ) {}

  async execute(input: CreateClientInput, actor: RequestUser) {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) {
      return err(AppError.conflict(`A client with email ${input.email} already exists`));
    }
    const client = await this.repo.create({
      name: input.name,
      company: input.company ?? null,
      email: input.email.toLowerCase(),
      phone: input.phone ?? null,
      status: input.status ?? 'ACTIVE',
      notes: input.notes ?? null,
    });
    await this.events.publish({
      type: 'client.created',
      payload: { clientId: client.id, clientName: client.name, actorId: actor.id },
    });
    return ok(client);
  }
}
