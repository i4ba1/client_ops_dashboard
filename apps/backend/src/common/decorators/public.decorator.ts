import { SetMetadata } from '@nestjs/common';

export const PUBLIC_METADATA = 'isPublic';
/**
 * Marks a route as not requiring authentication. Applied to /auth/login,
 * /auth/refresh, /health, etc. The PasetoAuthGuard short-circuits when
 * this metadata is present.
 */
export const Public = () => SetMetadata(PUBLIC_METADATA, true);
