import { Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { QueueRecoveryService } from '../queue/queue-recovery.service';
import { OutboxService } from '../queue/outbox.service';

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outboxService: OutboxService,
    private readonly auditService: AuditService,
    private readonly queueRecoveryService: QueueRecoveryService,
  ) {}

  async listJobs(query: PaginationQueryDto & { status?: JobStatus; search?: string }) {
    const { page, limit, skip } = this.resolvePagination(query);
    const where: Prisma.JobWhereInput = {
      status: query.status,
      ...(query.search
        ? {
            OR: [
              { id: { contains: query.search, mode: 'insensitive' } },
              {
                uploadedFile: {
                  fileName: { contains: query.search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: {
          uploadedFile: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
      },
    };
  }

  async getJob(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        uploadedFile: true,
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        contacts: {
          take: 25,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  async retryJob(jobId: string, actorId: string, reason?: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedJob = await tx.job.update({
        where: { id: jobId },
        data: {
          status: JobStatus.PENDING,
          completedAt: null,
          errorSummary: Prisma.JsonNull,
        },
      });

      await this.outboxService.publishProcessingRequested(tx, jobId);
      await tx.auditLog.create({
        data: {
          actorId,
          jobId,
          action: 'JOB_RETRY_REQUESTED',
          entityType: 'job',
          entityId: jobId,
          message: reason ?? 'Job retry requested',
        },
      });

      return updatedJob;
    });
  }

  listFailedJobs(query: PaginationQueryDto) {
    const { limit, skip } = this.resolvePagination(query);
    return this.prisma.failedJob.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
  }

  listDeadLetters(query: PaginationQueryDto) {
    const { limit, skip } = this.resolvePagination(query);
    return this.prisma.deadLetterJob.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
  }

  async recoverDeadLetter(deadLetterId: string, actorId: string) {
    const recovered = await this.queueRecoveryService.recoverDeadLetter(deadLetterId);
    await this.auditService.createLog({
      actorId,
      action: 'DLQ_RECOVERED',
      entityType: 'dead_letter_job',
      entityId: deadLetterId,
      message: 'Dead letter job requeued',
      payload: recovered.payload as Prisma.InputJsonValue,
    });
    return recovered;
  }

  async summary() {
    const [jobsByStatus, totalContacts, totalEmailJobs, openDeadLetters] =
      await this.prisma.$transaction([
        this.prisma.job.groupBy({
          by: ['status'],
          orderBy: { status: 'asc' },
          _count: { _all: true },
        }),
        this.prisma.contact.count(),
        this.prisma.emailJob.count(),
        this.prisma.deadLetterJob.count({
          where: { status: 'OPEN' },
        }),
      ]);

    return {
      jobsByStatus,
      totalContacts,
      totalEmailJobs,
      openDeadLetters,
    };
  }

  private resolvePagination(query: PaginationQueryDto) {
    const page = Number.isFinite(Number(query.page)) ? Number(query.page) : 1;
    const limit = Number.isFinite(Number(query.limit)) ? Number(query.limit) : 20;

    return {
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }
}
