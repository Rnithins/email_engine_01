import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JobStatus } from '@prisma/client';
import { Logger } from 'nestjs-pino';
import { PROCESSING_QUEUE } from '../../../common/constants/queue.constants';
import { PrismaService } from '../../../common/prisma.service';
import { QueueFailureRecorderService } from '../../queue/queue-failure-recorder.service';
import { WorkerHeartbeatService } from '../../queue/worker-heartbeat.service';
import { ProcessingService } from '../processing.service';

@Processor(PROCESSING_QUEUE, {
  concurrency: 4,
})
export class ProcessingWorker
  extends WorkerHost
  implements OnModuleInit, OnModuleDestroy
{
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly processingService: ProcessingService,
    private readonly heartbeatService: WorkerHeartbeatService,
    private readonly failureRecorder: QueueFailureRecorderService,
    private readonly prisma: PrismaService,
    private readonly logger: Logger,
  ) {
    super();
  }

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.heartbeatService.touch('processing-worker', PROCESSING_QUEUE);
    }, 10000);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async process(job: Job<{ jobId: string }>) {
    await this.heartbeatService.touch('processing-worker', PROCESSING_QUEUE, {
      jobId: job.data.jobId,
    });
    return this.processingService.processJob(job.data.jobId);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job | undefined, error: Error) {
    if (!job) {
      return;
    }

    await this.failureRecorder.recordFailure({
      queueName: PROCESSING_QUEUE,
      bullJobId: job.id ?? job.name,
      reason: error.message,
      payload: job.data,
      jobId: job.data?.jobId,
      attempts: job.attemptsMade,
    });

    const maxAttempts =
      typeof job.opts.attempts === 'number' ? job.opts.attempts : 1;
    if (job.attemptsMade >= maxAttempts) {
      await this.failureRecorder.recordDeadLetter({
        queueName: PROCESSING_QUEUE,
        bullJobId: job.id ?? job.name,
        reason: error.message,
        payload: job.data,
      });

      if (job.data?.jobId) {
        await this.prisma.job.update({
          where: { id: job.data.jobId },
          data: { status: JobStatus.FAILED },
        });
      }
    }

    this.logger.error({ err: error, jobId: job.id }, 'Processing worker job failed');
  }
}
