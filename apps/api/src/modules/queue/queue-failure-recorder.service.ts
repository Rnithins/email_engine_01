import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class QueueFailureRecorderService {
  constructor(private readonly prisma: PrismaService) {}

  async recordFailure(input: {
    queueName: string;
    bullJobId: string;
    reason: string;
    payload: Prisma.InputJsonValue;
    jobId?: string;
    attempts: number;
  }) {
    await this.prisma.failedJob.create({
      data: {
        queueName: input.queueName,
        jobId: input.jobId,
        bullJobId: input.bullJobId,
        reason: input.reason,
        payload: input.payload,
        attemptCount: input.attempts,
      },
    });
  }

  async recordDeadLetter(input: {
    queueName: string;
    bullJobId: string;
    reason: string;
    payload: Prisma.InputJsonValue;
  }) {
    await this.prisma.deadLetterJob.upsert({
      where: { bullJobId: input.bullJobId },
      create: {
        queueName: input.queueName,
        bullJobId: input.bullJobId,
        reason: input.reason,
        payload: input.payload,
      },
      update: {
        queueName: input.queueName,
        reason: input.reason,
        payload: input.payload,
      },
    });
  }
}
