import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PasetoAuthGuard } from '../../../common/guards/paseto-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { ListUsersService, UserSummary } from '../../application/list-users.service';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly listSvc: ListUsersService) {}

  @Get()
  async list(): Promise<{ success: true; data: UserSummary[] }> {
    const data = await this.listSvc.list();
    return { success: true, data };
  }
}
