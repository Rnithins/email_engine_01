import { DynamicModule, Module } from '@nestjs/common';
import { ApplicationRole } from '../../app.module';
import { AuthModule } from '../auth/auth.module';
import { ProgressPublisherService } from './progress-publisher.service';
import { ProgressSubscriberService } from './progress-subscriber.service';
import { RealtimeGateway } from './realtime.gateway';

@Module({})
export class RealtimeModule {
  static register(role: ApplicationRole): DynamicModule {
    const providers =
      role === 'api'
        ? [ProgressPublisherService, RealtimeGateway, ProgressSubscriberService]
        : [ProgressPublisherService];

    return {
      module: RealtimeModule,
      global: true,
      imports: [AuthModule],
      providers,
      exports: [ProgressPublisherService],
    };
  }
}
