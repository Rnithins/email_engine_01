import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MetricsService } from '../../common/metrics/metrics.service';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class WorkerHeartbeatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metricsService: MetricsService,
  ) {}

  async touch(
    workerName: string,
    queueName: string,
    metadata?: Record<string, unknown>,
  ) {
    const now = new Date();
    await this.prisma.workerHeartbeat.upsert({
      where: { workerName },
      create: {
        workerName,
        queueName,
        status: 'HEALTHY',
        metadata: metadata as Prisma.InputJsonValue,
        lastSeenAt: now,
      },
      update: {
        queueName,
        status: 'HEALTHY',
        metadata: metadata as Prisma.InputJsonValue,
        lastSeenAt: now,
      },
    });
    this.metricsService.setWorkerHeartbeat(
      workerName,
      queueName,
      Math.floor(now.getTime() / 1000),
    );
  }
}
