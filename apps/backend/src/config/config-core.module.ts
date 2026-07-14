import { Global, Module } from '@nestjs/common';
import { AppConfig } from './app-config';

/**
 * Exposes `AppConfig` as a global provider. Importing this once in
 * AppModule is enough for every feature module to inject AppConfig
 * without re-importing.
 *
 * Note: `ConfigService` from `@nestjs/config` is provided globally by
 * `ConfigModule.forRoot({ isGlobal: true })` in `AppModule`, so it is
 * already available for injection here.
 */
@Global()
@Module({
  providers: [AppConfig],
  exports: [AppConfig],
})
export class ConfigCoreModule {}
