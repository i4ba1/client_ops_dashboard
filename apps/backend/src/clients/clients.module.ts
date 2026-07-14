import { Module } from '@nestjs/common';
import { ClientsController } from './presentation/controllers/clients.controller';
import { CreateClientUseCase } from './application/use-cases/create-client.use-case';
import { UpdateClientUseCase } from './application/use-cases/update-client.use-case';
import { ArchiveClientUseCase } from './application/use-cases/archive-client.use-case';
import { GetClientUseCase } from './application/use-cases/get-client.use-case';
import { ListClientsUseCase } from './application/use-cases/list-clients.use-case';
import { PrismaClientRepository } from './infrastructure/persistence/prisma-client.repository';
import { CLIENT_REPOSITORY } from '../config/tokens';
import { ActivityLogModule } from '../activity-log/activity-log.module';

@Module({
  imports: [ActivityLogModule],
  controllers: [ClientsController],
  providers: [
    CreateClientUseCase,
    UpdateClientUseCase,
    ArchiveClientUseCase,
    GetClientUseCase,
    ListClientsUseCase,
    PrismaClientRepository,
    { provide: CLIENT_REPOSITORY, useClass: PrismaClientRepository },
  ],
  exports: [CLIENT_REPOSITORY],
})
export class ClientsModule {}
