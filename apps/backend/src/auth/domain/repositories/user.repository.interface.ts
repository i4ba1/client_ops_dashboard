import { User } from '../entities/user.entity';

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(input: {
    email: string;
    name: string;
    passwordHash: string;
    role: 'ADMIN' | 'STAFF';
  }): Promise<User>;
  update(id: string, patch: Partial<Pick<User, 'failedLoginAttempts' | 'lockedUntil' | 'name' | 'role'>>): Promise<User>;
}
