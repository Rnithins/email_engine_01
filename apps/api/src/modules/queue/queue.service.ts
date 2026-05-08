import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  DEAD_LETTER_QUEUE,
  EMAIL_QUEUE,
  PROCESSING_QUEUE,
  RETRY_QUEUE,
} from '../../common/constants/queue.constants';

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue(PROCESSING_QUEUE) private readonly processingQueue: Queue,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
    @InjectQueue(RETRY_QUEUE) private readonly retryQueue: Queue,
    @InjectQueue(DEAD_LETTER_QUEUE) private readonly deadLetterQueue: Queue,
  ) {}

  enqueueProcessingJob(payload: { jobId: string; bullJobId?: string }) {
    return this.processingQueue.add('process-job', payload, {
      jobId: payload.bullJobId ?? payload.jobId,
    });
  }

  enqueueEmailJob(payload: { emailJobId: string }, delay = 0) {
    return this.emailQueue.add('send-email-job', payload, {
      jobId: payload.emailJobId,
      delay,
    });
  }

  enqueueRetryJob(payload: Record<string, unknown>) {
    return this.retryQueue.add('retry-job', payload);
  }

  enqueueDeadLetterJob(payload: Record<string, unknown>) {
    return this.deadLetterQueue.add('dead-letter-job', payload);
  }

  async getQueueCounts() {
    const queues = [
      [PROCESSING_QUEUE, this.processingQueue],
      [EMAIL_QUEUE, this.emailQueue],
      [RETRY_QUEUE, this.retryQueue],
      [DEAD_LETTER_QUEUE, this.deadLetterQueue],
    ] as const;

    return Promise.all(
      queues.map(async ([name, queue]) => ({
        name,
        counts: await queue.getJobCounts(
          'active',
          'completed',
          'delayed',
          'failed',
          'paused',
          'waiting',
        ),
      })),
    );
  }

  async routeQueueJob(queueName: string, payload: Record<string, unknown>, delay = 0) {
    switch (queueName) {
      case PROCESSING_QUEUE:
        return this.processingQueue.add('process-job', payload, {
          jobId: String(payload.jobId ?? payload.id ?? Date.now()),
          delay,
        });
      case EMAIL_QUEUE:
        return this.emailQueue.add('send-email-job', payload, {
          jobId: String(payload.emailJobId ?? payload.id ?? Date.now()),
          delay,
        });
      case RETRY_QUEUE:
        return this.retryQueue.add('retry-job', payload, { delay });
      case DEAD_LETTER_QUEUE:
        return this.deadLetterQueue.add('dead-letter-job', payload, { delay });
      default:
        throw new Error(`Unsupported queue ${queueName}`);
    }
  }
}
