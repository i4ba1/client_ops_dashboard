import { Module } from '@nestjs/common';
import { InvoicesController } from './presentation/controllers/invoices.controller';
import { CreateInvoiceUseCase } from './application/use-cases/create-invoice.use-case';
import { UpdateInvoiceUseCase } from './application/use-cases/update-invoice.use-case';
import { GetInvoiceUseCase } from './application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from './application/use-cases/list-invoices.use-case';
import { RunScheduledJobsUseCase } from './application/use-cases/run-scheduled-jobs.use-case';
import { PrismaInvoiceRepository } from './infrastructure/persistence/prisma-invoice.repository';
import { ScheduledJobsService } from './infrastructure/scheduled-jobs/scheduled-jobs.service';
import { INVOICE_REPOSITORY, INVOICE_LINE_ITEM_REPOSITORY } from '../config/tokens';
import { ClientsModule } from '../clients/clients.module';
import { ActivityLogModule } from '../activity-log/activity-log.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ClientsModule, ActivityLogModule, AuthModule],
  controllers: [InvoicesController],
  providers: [
    CreateInvoiceUseCase,
    UpdateInvoiceUseCase,
    GetInvoiceUseCase,
    ListInvoicesUseCase,
    RunScheduledJobsUseCase,
    PrismaInvoiceRepository,
    ScheduledJobsService,
    { provide: INVOICE_REPOSITORY, useClass: PrismaInvoiceRepository },
    // Line-item-only operations aren't needed in v1; the symbol exists
    // for future expansion.
    { provide: INVOICE_LINE_ITEM_REPOSITORY, useValue: {} },
  ],
  exports: [INVOICE_REPOSITORY, RunScheduledJobsUseCase],
})
export class InvoicesModule {}
