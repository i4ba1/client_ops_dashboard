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
import { CreateClientDto, ListClientsQueryDto, UpdateClientDto } from '../dto/client.dto';
import { CreateClientUseCase } from '../../application/use-cases/create-client.use-case';
import { UpdateClientUseCase } from '../../application/use-cases/update-client.use-case';
import { ArchiveClientUseCase } from '../../application/use-cases/archive-client.use-case';
import { GetClientUseCase } from '../../application/use-cases/get-client.use-case';
import { ListClientsUseCase } from '../../application/use-cases/list-clients.use-case';
import { FindActivityForEntityUseCase } from '../../../activity-log/application/use-cases/find-activity-for-entity.use-case';

@ApiTags('clients')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('clients')
export class ClientsController {
  constructor(
    private readonly createUc: CreateClientUseCase,
    private readonly updateUc: UpdateClientUseCase,
    private readonly archiveUc: ArchiveClientUseCase,
    private readonly getUc: GetClientUseCase,
    private readonly listUc: ListClientsUseCase,
    private readonly activityForClient: FindActivityForEntityUseCase,
  ) {}

  @Get()
  list(@Query() query: ListClientsQueryDto) {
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
    return this.activityForClient.execute({ entityType: 'CLIENT', entityId: id, page, limit });
  }

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateClientDto, @CurrentUser() user: RequestUser) {
    return this.createUc.execute(dto, user);
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateClientDto, @CurrentUser() user: RequestUser) {
    return this.updateUc.execute(id, dto, user);
  }

  @Delete(':id')
  @Roles('ADMIN')
  archive(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.archiveUc.execute(id, user);
  }
}
