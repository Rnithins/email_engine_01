import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../common/prisma.service';
import { MetricsService } from '../../common/metrics/metrics.service';
import { ObjectStorageService } from '../uploads/object-storage.service';

@ApiTags('Health')
@Controller({ path: '', version: '1' })
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly metricsService: MetricsService,
    private readonly objectStorageService: ObjectStorageService,
  ) {}

  @Get('health')
  @Public()
  async health() {
    const redis = new IORedis({
      host: this.configService.get<string>('redis.host'),
      port: this.configService.get<number>('redis.port'),
      password: this.configService.get<string>('redis.password'),
      maxRetriesPerRequest: 1,
      lazyConnect: true,
    });

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      await redis.connect();
      await redis.ping();
      await this.objectStorageService.checkHealth();

      return {
        status: 'ok',
        checks: {
          database: 'up',
          redis: 'up',
          storage: 'up',
        },
        timestamp: new Date().toISOString(),
      };
    } finally {
      redis.disconnect();
    }
  }

  @Get('metrics')
  @Public()
  @Header('Content-Type', 'text/plain; version=0.0.4')
  async metrics() {
    return this.metricsService.render();
  }
}
