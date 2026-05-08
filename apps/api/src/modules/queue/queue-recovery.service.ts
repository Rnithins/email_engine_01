import { Injectable, NotFoundException } from '@nestjs/common';
import { QueueFailureStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { QueueService } from './queue.service';

@Injectable()
export class QueueRecoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
  ) {}

  async recoverDeadLetter(deadLetterId: string) {
    const deadLetter = await this.prisma.deadLetterJob.findUnique({
      where: { id: deadLetterId },
    });

    if (!deadLetter) {
      throw new NotFoundException('Dead letter job not found');
    }

    const payload = (deadLetter.payload ?? {}) as Record<string, unknown>;
    await this.queueService.routeQueueJob(deadLetter.queueName, payload);

    return this.prisma.deadLetterJob.update({
      where: { id: deadLetter.id },
      data: {
        status: QueueFailureStatus.REQUEUED,
        recoveredAt: new Date(),
      },
    });
  }
}
