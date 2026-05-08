import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { REDIS_PROGRESS_CHANNEL } from '../../common/constants/realtime.constants';

export interface ProgressEnvelope {
  scope: 'user' | 'job' | 'emailJob';
  scopeId: string;
  event: string;
  payload: unknown;
}

@Injectable()
export class ProgressPublisherService implements OnModuleDestroy {
  private readonly publisher: IORedis;

  constructor(configService: ConfigService) {
    this.publisher = new IORedis({
      host: configService.get<string>('redis.host'),
      port: configService.get<number>('redis.port'),
      password: configService.get<string>('redis.password'),
      maxRetriesPerRequest: null,
    });
  }

  async publish(envelope: ProgressEnvelope) {
    await this.publisher.publish(REDIS_PROGRESS_CHANNEL, JSON.stringify(envelope));
  }

  async onModuleDestroy() {
    await this.publisher.quit();
  }
}
