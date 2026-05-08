import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EmailJobStatus } from '@prisma/client';
import { Logger } from 'nestjs-pino';
import { EMAIL_QUEUE } from '../../common/constants/queue.constants';
import { PrismaService } from '../../common/prisma.service';
import { QueueFailureRecorderService } from '../queue/queue-failure-recorder.service';
import { WorkerHeartbeatService } from '../queue/worker-heartbeat.service';
import { EmailService } from './email.service';

@Processor(EMAIL_QUEUE, {
  concurrency: 5,
  limiter: {
    max: 20,
    duration: 1000,
  },
})
export class EmailWorker extends WorkerHost implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly emailService: EmailService,
    private readonly heartbeatService: WorkerHeartbeatService,
    private readonly failureRecorder: QueueFailureRecorderService,
    private readonly prisma: PrismaService,
    private readonly logger: Logger,
  ) {
    super();
  }

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.heartbeatService.touch('email-worker', EMAIL_QUEUE);
    }, 10000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async process(job: Job<{ emailJobId: string }>) {
    await this.heartbeatService.touch('email-worker', EMAIL_QUEUE, {
      jobId: job.data.emailJobId,
    });
    return this.emailService.processEmailJob(job.data.emailJobId);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job | undefined, error: Error) {
    if (!job) {
      return;
    }

    await this.failureRecorder.recordFailure({
      queueName: EMAIL_QUEUE,
      bullJobId: job.id ?? job.name,
      reason: error.message,
      payload: job.data,
      jobId: job.data?.sourceJobId,
      attempts: job.attemptsMade,
    });

    const maxAttempts =
      typeof job.opts.attempts === 'number' ? job.opts.attempts : 1;
    if (job.attemptsMade >= maxAttempts) {
      await this.failureRecorder.recordDeadLetter({
        queueName: EMAIL_QUEUE,
        bullJobId: job.id ?? job.name,
        reason: error.message,
        payload: job.data,
      });

      if (job.data?.emailJobId) {
        await this.prisma.emailJob.update({
          where: { id: job.data.emailJobId },
          data: { status: EmailJobStatus.FAILED },
        });
      }
    }

    this.logger.error({ err: error, jobId: job.id }, 'Email worker job failed');
  }
}
