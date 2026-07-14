import { Inject, Injectable } from '@nestjs/common';
import { IClientRepository } from '../../domain/repositories/client.repository.interface';
import { CLIENT_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';

@Injectable()
export class GetClientUseCase {
  constructor(@Inject(CLIENT_REPOSITORY) private readonly repo: IClientRepository) {}

  async execute(id: string) {
    const client = await this.repo.findById(id);
    if (!client) return err(AppError.notFound('Client not found'));
    return ok(client);
  }
}
