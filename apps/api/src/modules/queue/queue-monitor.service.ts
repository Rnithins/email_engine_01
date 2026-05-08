import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { MetricsService } from '../../common/metrics/metrics.service';
import { QueueService } from './queue.service';

@Injectable()
export class QueueMonitorService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly queueService: QueueService,
    private readonly metricsService: MetricsService,
    private readonly logger: Logger,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.captureCounts();
    }, 10000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async captureCounts() {
    try {
      const counts = await this.queueService.getQueueCounts();
      counts.forEach(({ name, counts: queueCounts }) => {
        Object.entries(queueCounts).forEach(([state, value]) => {
          this.metricsService.setQueueDepth(name, state, value);
        });
      });
    } catch (error) {
      this.logger.warn({ err: error }, 'Unable to capture queue counts');
    }
  }
}
