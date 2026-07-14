import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PasetoAuthGuard } from '../../../common/guards/paseto-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser, RequestUser } from '../../../common/decorators/current-user.decorator';
import {
  CreateInvoiceDto,
  ListInvoicesQueryDto,
  UpdateInvoiceDto,
} from '../dto/invoice.dto';
import { CreateInvoiceUseCase } from '../../application/use-cases/create-invoice.use-case';
import { UpdateInvoiceUseCase } from '../../application/use-cases/update-invoice.use-case';
import { GetInvoiceUseCase } from '../../application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from '../../application/use-cases/list-invoices.use-case';
import { FindActivityForEntityUseCase } from '../../../activity-log/application/use-cases/find-activity-for-entity.use-case';
import { Public } from '../../../common/decorators/public.decorator';
import { RunScheduledJobsUseCase } from '../../application/use-cases/run-scheduled-jobs.use-case';
import { AppConfig } from '../../../config/app-config';
import { AppError } from '../../../shared/domain/result';

@ApiTags('invoices')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(
    private readonly createUc: CreateInvoiceUseCase,
    private readonly updateUc: UpdateInvoiceUseCase,
    private readonly getUc: GetInvoiceUseCase,
    private readonly listUc: ListInvoicesUseCase,
    private readonly activityForInvoice: FindActivityForEntityUseCase,
    private readonly runJobsUc: RunScheduledJobsUseCase,
    private readonly config: AppConfig,
  ) {}

  @Get()
  list(@Query() query: ListInvoicesQueryDto) {
    return this.listUc.execute(query);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const r = await this.getUc.execute(id);
    if (!r.ok) throw r.error;
    return r.value;
  }

  @Get(':id/activity')
  activity(
    @Param('id') id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.activityForInvoice.execute({ entityType: 'INVOICE', entityId: id, page, limit });
  }

  @Post()
  @Roles('ADMIN')
  async create(@Body() dto: CreateInvoiceDto, @CurrentUser() user: RequestUser) {
    const r = await this.createUc.execute(
      {
        clientId: dto.clientId,
        projectId: dto.projectId ?? null,
        dueDate: new Date(dto.dueDate),
        taxRate: dto.taxRate,
        notes: dto.notes,
        lineItems: dto.lineItems,
      },
      user,
    );
    if (!r.ok) throw r.error;
    return r.value;
  }

  @Patch(':id')
  @Roles('ADMIN')
  async update(@Param('id') id: string, @Body() dto: UpdateInvoiceDto, @CurrentUser() user: RequestUser) {
    const r = await this.updateUc.execute(
      id,
      {
        ...dto,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      },
      user,
    );
    if (!r.ok) throw r.error;
    return r.value;
  }

  /**
   * Manual trigger for the overdue-job suite. Dev-only — guarded by
   * NODE_ENV. In prod, the cron schedules the job on its own; this
   * endpoint returns 404.
   */
  @Public()
  @Post('__run-jobs')
  async runJobs() {
    if (this.config.isProduction) {
      throw AppError.notFound('Not found');
    }
    const r = await this.runJobsUc.execute();
    if (!r.ok) throw r.error;
    return r.value;
  }
}
