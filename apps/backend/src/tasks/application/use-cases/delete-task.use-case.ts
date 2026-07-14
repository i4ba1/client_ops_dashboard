import { Inject, Injectable } from '@nestjs/common';
import { ITaskRepository } from '../../domain/repositories/task.repository.interface';
import { TASK_REPOSITORY } from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';

@Injectable()
export class DeleteTaskUseCase {
  constructor(@Inject(TASK_REPOSITORY) private readonly repo: ITaskRepository) {}

  async execute(id: string) {
    const before = await this.repo.findById(id);
    if (!before) return err(AppError.notFound('Task not found'));
    await this.repo.remove(id);
    return ok({ id, deleted: true });
  }
}
