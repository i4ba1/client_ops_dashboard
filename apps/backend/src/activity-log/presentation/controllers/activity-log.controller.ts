import { Controller, DefaultValuePipe, Get, Inject, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PasetoAuthGuard } from '../../../common/guards/paseto-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { FindActivityForEntityUseCase } from '../../application/use-cases/find-activity-for-entity.use-case';
import { FindRecentActivityUseCase } from '../../application/use-cases/find-recent-activity.use-case';

@ApiTags('activity-log')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('activity-log')
export class ActivityLogController {
  constructor(
    private readonly findForEntity: FindActivityForEntityUseCase,
    private readonly findRecent: FindRecentActivityUseCase,
  ) {}

  @Get('recent')
  recent(@Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number) {
    return this.findRecent.execute(limit);
  }

  @Get()
  forEntity(
    @Query('entityType') entityType: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE',
    @Query('entityId') entityId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.findForEntity.execute({ entityType, entityId, page, limit });
  }
}
