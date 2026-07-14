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
import { CreateTaskDto, ListTasksQueryDto, UpdateTaskDto } from '../dto/task.dto';
import { CreateTaskUseCase } from '../../application/use-cases/create-task.use-case';
import { UpdateTaskUseCase } from '../../application/use-cases/update-task.use-case';
import { GetTaskUseCase } from '../../application/use-cases/get-task.use-case';
import { ListTasksUseCase } from '../../application/use-cases/list-tasks.use-case';
import { DeleteTaskUseCase } from '../../application/use-cases/delete-task.use-case';
import { FindActivityForEntityUseCase } from '../../../activity-log/application/use-cases/find-activity-for-entity.use-case';

@ApiTags('tasks')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('tasks')
export class TasksController {
  constructor(
    private readonly createUc: CreateTaskUseCase,
    private readonly updateUc: UpdateTaskUseCase,
    private readonly getUc: GetTaskUseCase,
    private readonly listUc: ListTasksUseCase,
    private readonly deleteUc: DeleteTaskUseCase,
    private readonly activityForTask: FindActivityForEntityUseCase,
  ) {}

  @Get()
  list(@Query() query: ListTasksQueryDto) {
    return this.listUc.execute(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.getUc.execute(id);
  }

  @Get(':id/activity')
  activity(
    @Param('id') id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.activityForTask.execute({ entityType: 'TASK', entityId: id, page, limit });
  }

  @Post()
  create(@Body() dto: CreateTaskDto, @CurrentUser() user: RequestUser) {
    return this.createUc.execute(
      {
        ...dto,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      user,
    );
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTaskDto, @CurrentUser() user: RequestUser) {
    return this.updateUc.execute(
      id,
      {
        ...dto,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      user,
    );
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.deleteUc.execute(id);
  }
}
