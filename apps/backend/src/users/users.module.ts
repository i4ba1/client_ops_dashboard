import { Module } from '@nestjs/common';
import { UsersController } from './presentation/controllers/users.controller';
import { ListUsersService } from './application/list-users.service';

@Module({
  controllers: [UsersController],
  providers: [ListUsersService],
})
export class UsersModule {}
