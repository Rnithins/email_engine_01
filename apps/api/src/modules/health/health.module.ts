import { DynamicModule, Module } from '@nestjs/common';
import { ApplicationRole } from '../../app.module';
import { HealthController } from './health.controller';

@Module({})
export class HealthModule {
  static register(role: ApplicationRole): DynamicModule {
    return {
      module: HealthModule,
      controllers: role === 'api' ? [HealthController] : [],
    };
  }
}
