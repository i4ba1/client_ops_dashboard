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
  AssignUserDto,
  CreateProjectDto,
  ListProjectsQueryDto,
  UpdateProjectDto,
} from '../dto/project.dto';
import { CreateProjectUseCase } from '../../application/use-cases/create-project.use-case';
import { UpdateProjectUseCase } from '../../application/use-cases/update-project.use-case';
import { GetProjectUseCase } from '../../application/use-cases/get-project.use-case';
import { ListProjectsUseCase } from '../../application/use-cases/list-projects.use-case';
import { AssignUserToProjectUseCase } from '../../application/use-cases/assign-user-to-project.use-case';
import { UnassignUserFromProjectUseCase } from '../../application/use-cases/unassign-user-from-project.use-case';
import { FindActivityForEntityUseCase } from '../../../activity-log/application/use-cases/find-activity-for-entity.use-case';
import { PrismaProjectAssigneeRepository } from '../../infrastructure/persistence/prisma-project-assignee.repository';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly createUc: CreateProjectUseCase,
    private readonly updateUc: UpdateProjectUseCase,
    private readonly getUc: GetProjectUseCase,
    private readonly listUc: ListProjectsUseCase,
    private readonly assignUc: AssignUserToProjectUseCase,
    private readonly unassignUc: UnassignUserFromProjectUseCase,
    private readonly assigneesRepo: PrismaProjectAssigneeRepository,
    private readonly activityForProject: FindActivityForEntityUseCase,
  ) {}

  @Get()
  list(@Query() query: ListProjectsQueryDto) {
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
    return this.activityForProject.execute({ entityType: 'PROJECT', entityId: id, page, limit });
  }

  @Get(':id/assignees')
  listAssignees(@Param('id') id: string) {
    return this.assigneesRepo.listForProject(id);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: RequestUser) {
    return this.createUc.execute(
      {
        ...dto,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      user,
    );
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto, @CurrentUser() user: RequestUser) {
    return this.updateUc.execute(
      id,
      {
        ...dto,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
      user,
    );
  }

  @Delete(':id')
  @Roles('ADMIN')
  archive(@Param('id') id: string) {
    // Soft-archive: set status=COMPLETED
    return this.updateUc.execute(
      id,
      { status: 'COMPLETED' },
      { id: 'system', role: 'ADMIN' } as RequestUser,
    );
  }

  @Post(':id/assignees')
  @Roles('ADMIN')
  assign(@Param('id') id: string, @Body() dto: AssignUserDto, @CurrentUser() user: RequestUser) {
    return this.assignUc.execute(id, dto.userId, user);
  }

  @Delete(':id/assignees/:userId')
  @Roles('ADMIN')
  unassign(@Param('id') id: string, @Param('userId') userId: string) {
    return this.unassignUc.execute(id, userId);
  }
}
