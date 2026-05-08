import { DynamicModule, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { ApplicationRole } from '../../app.module';
import {
  DEAD_LETTER_QUEUE,
  EMAIL_QUEUE,
  PROCESSING_QUEUE,
  RETRY_QUEUE,
} from '../../common/constants/queue.constants';
import { QueueFailureRecorderService } from './queue-failure-recorder.service';
import { QueueMonitorService } from './queue-monitor.service';
import { QueueRecoveryService } from './queue-recovery.service';
import { QueueService } from './queue.service';
import { OutboxPublisherService } from './outbox-publisher.service';
import { OutboxService } from './outbox.service';
import { WorkerHeartbeatService } from './worker-heartbeat.service';

@Module({})
export class QueueModule {
  static register(role: ApplicationRole): DynamicModule {
    const roleProviders =
      role === 'api' ? [OutboxPublisherService, QueueMonitorService] : [];

    return {
      module: QueueModule,
      global: true,
      imports: [
        BullModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => ({
            connection: {
              host: configService.get<string>('redis.host'),
              port: configService.get<number>('redis.port'),
              password: configService.get<string>('redis.password'),
            },
          }),
        }),
        BullModule.registerQueue(
          {
            name: PROCESSING_QUEUE,
            defaultJobOptions: {
              attempts: 5,
              backoff: { type: 'exponential', delay: 5000 },
              removeOnComplete: 1000,
              removeOnFail: 1000,
            },
          },
          {
            name: EMAIL_QUEUE,
            defaultJobOptions: {
              attempts: 7,
              backoff: { type: 'exponential', delay: 10000 },
              removeOnComplete: 1000,
              removeOnFail: 1000,
            },
          },
          {
            name: RETRY_QUEUE,
            defaultJobOptions: {
              attempts: 3,
              backoff: { type: 'exponential', delay: 5000 },
            },
          },
          {
            name: DEAD_LETTER_QUEUE,
            defaultJobOptions: {
              attempts: 1,
            },
          },
        ),
      ],
      providers: [
        QueueService,
        OutboxService,
        QueueRecoveryService,
        WorkerHeartbeatService,
        QueueFailureRecorderService,
        ...roleProviders,
      ],
      exports: [
        QueueService,
        OutboxService,
        QueueRecoveryService,
        WorkerHeartbeatService,
        QueueFailureRecorderService,
      ],
    };
  }
}
