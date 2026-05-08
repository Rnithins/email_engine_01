import { Injectable } from '@nestjs/common';
import { OutboxStatus, Prisma, PrismaClient } from '@prisma/client';
import {
  DEAD_LETTER_QUEUE,
  EMAIL_QUEUE,
  OUTBOX_EVENT_TYPES,
  PROCESSING_QUEUE,
  RETRY_QUEUE,
} from '../../common/constants/queue.constants';
import { PrismaService } from '../../common/prisma.service';

type TransactionClient = Prisma.TransactionClient | PrismaService | PrismaClient;

@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async createEvent(
    client: TransactionClient,
    input: {
      aggregateType: string;
      aggregateId: string;
      eventType: string;
      payload: Prisma.InputJsonValue;
      availableAt?: Date;
      jobId?: string;
      emailJobId?: string;
    },
  ) {
    return client.outboxEvent.create({
      data: {
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        eventType: input.eventType,
        payload: input.payload,
        availableAt: input.availableAt,
        jobId: input.jobId,
        emailJobId: input.emailJobId,
      },
    });
  }

  async publishProcessingRequested(client: TransactionClient, jobId: string) {
    return this.createEvent(client, {
      aggregateType: 'job',
      aggregateId: jobId,
      eventType: OUTBOX_EVENT_TYPES.PROCESSING_REQUESTED,
      payload: { queueName: PROCESSING_QUEUE, jobId },
      jobId,
    });
  }

  async publishEmailCampaignRequested(
    client: TransactionClient,
    emailJobId: string,
    scheduleAt?: Date,
  ) {
    return this.createEvent(client, {
      aggregateType: 'email_job',
      aggregateId: emailJobId,
      eventType: OUTBOX_EVENT_TYPES.EMAIL_CAMPAIGN_REQUESTED,
      payload: { queueName: EMAIL_QUEUE, emailJobId },
      emailJobId,
      availableAt: scheduleAt,
    });
  }

  async publishRetryRequested(
    client: TransactionClient,
    aggregateId: string,
    queueName: string,
    payload: Prisma.InputJsonValue,
  ) {
    return this.createEvent(client, {
      aggregateType: 'retry',
      aggregateId,
      eventType: OUTBOX_EVENT_TYPES.RETRY_REQUESTED,
      payload: { queueName: RETRY_QUEUE, targetQueue: queueName, payload },
    });
  }

  async publishDeadLetterRequested(
    client: TransactionClient,
    aggregateId: string,
    queueName: string,
    payload: Prisma.InputJsonValue,
  ) {
    return this.createEvent(client, {
      aggregateType: 'dead_letter',
      aggregateId,
      eventType: OUTBOX_EVENT_TYPES.DLQ_REQUESTED,
      payload: { queueName: DEAD_LETTER_QUEUE, sourceQueue: queueName, payload },
    });
  }

  async markDispatched(eventId: string) {
    return this.prisma.outboxEvent.update({
      where: { id: eventId },
      data: {
        status: OutboxStatus.DISPATCHED,
        dispatchedAt: new Date(),
        errorMessage: null,
      },
    });
  }

  async markFailed(eventId: string, errorMessage: string) {
    return this.prisma.outboxEvent.update({
      where: { id: eventId },
      data: {
        status: OutboxStatus.FAILED,
        errorMessage,
      },
    });
  }
}
