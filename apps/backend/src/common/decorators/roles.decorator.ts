import { SetMetadata } from '@nestjs/common';

export const ROLES_METADATA = 'roles';
export const Roles = (...roles: Array<'ADMIN' | 'STAFF'>) => SetMetadata(ROLES_METADATA, roles);
