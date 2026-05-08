import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { Logger } from 'nestjs-pino';
import { REDIS_PROGRESS_CHANNEL } from '../../common/constants/realtime.constants';
import { ProgressEnvelope } from './progress-publisher.service';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class ProgressSubscriberService implements OnModuleInit, OnModuleDestroy {
  private readonly subscriber: IORedis;

  constructor(
    configService: ConfigService,
    private readonly gateway: RealtimeGateway,
    private readonly logger: Logger,
  ) {
    this.subscriber = new IORedis({
      host: configService.get<string>('redis.host'),
      port: configService.get<number>('redis.port'),
      password: configService.get<string>('redis.password'),
      maxRetriesPerRequest: null,
    });
  }

  async onModuleInit() {
    await this.subscriber.subscribe(REDIS_PROGRESS_CHANNEL);
    this.subscriber.on('message', (channel, message) => {
      if (channel !== REDIS_PROGRESS_CHANNEL) {
        return;
      }

      try {
        const envelope = JSON.parse(message) as ProgressEnvelope;
        this.gateway.emit(
          envelope.scope,
          envelope.scopeId,
          envelope.event,
          envelope.payload,
        );
      } catch (error) {
        this.logger.warn({ err: error }, 'Unable to parse realtime envelope');
      }
    });
  }

  async onModuleDestroy() {
    await this.subscriber.quit();
  }
}
