import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OutboxStatus, Prisma } from '@prisma/client';
import { Logger } from 'nestjs-pino';
import { PrismaService } from '../../common/prisma.service';
import { QueueService } from './queue.service';

@Injectable()
export class OutboxPublisherService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly logger: Logger,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.flushPendingEvents();
    }, 3000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async flushPendingEvents() {
    const events = await this.prisma.outboxEvent.findMany({
      where: {
        status: OutboxStatus.PENDING,
        availableAt: { lte: new Date() },
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    for (const event of events) {
      const claimed = await this.prisma.outboxEvent.updateMany({
        where: {
          id: event.id,
          status: OutboxStatus.PENDING,
        },
        data: {
          status: OutboxStatus.DISPATCHING,
          attempts: { increment: 1 },
        },
      });

      if (!claimed.count) {
        continue;
      }

      try {
        const payload = event.payload as Prisma.JsonObject;
        const queueName = String(payload.queueName);
        const delay = Math.max(0, event.availableAt.getTime() - Date.now());
        await this.queueService.routeQueueJob(queueName, payload, delay);
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            status: OutboxStatus.DISPATCHED,
            dispatchedAt: new Date(),
            errorMessage: null,
          },
        });
      } catch (error) {
        this.logger.error({ err: error, eventId: event.id }, 'Outbox dispatch failed');
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            status: event.attempts + 1 >= 10 ? OutboxStatus.FAILED : OutboxStatus.PENDING,
            errorMessage: error instanceof Error ? error.message : 'Unknown outbox error',
          },
        });
      }
    }
  }
}
