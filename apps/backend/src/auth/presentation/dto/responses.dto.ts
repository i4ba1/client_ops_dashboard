import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty()
  accessToken!: string;
  @ApiProperty()
  accessTokenExpiresAt!: string;
  @ApiProperty({ description: 'Opaque refresh token — set as HTTP-only cookie by the server.' })
  refreshToken!: string;
  @ApiProperty()
  user!: { id: string; email: string; name: string; role: 'ADMIN' | 'STAFF' };
}

export class RefreshResponseDto {
  @ApiProperty()
  accessToken!: string;
  @ApiProperty()
  accessTokenExpiresAt!: string;
  @ApiProperty()
  refreshToken!: string;
}
