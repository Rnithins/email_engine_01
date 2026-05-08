import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FileStatus, ImportStatus, JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { escapeCsvValue } from '../../common/utils/contacts.util';
import { QueueService } from '../queue/queue.service';
import { ImportsQueryDto } from './dto/imports-query.dto';

@Injectable()
export class ImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
  ) {}

  async list(workspaceId: string, query: ImportsQueryDto) {
    const page = Number.isFinite(Number(query.page)) ? Number(query.page) : 1;
    const limit = Number.isFinite(Number(query.limit)) ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;
    const where = {
      workspaceId,
      ...(query.status ? { status: query.status as any } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.contactImport.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          errors: {
            take: 5,
            orderBy: { rowNumber: 'asc' },
          },
        },
      }),
      this.prisma.contactImport.count({ where }),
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

  async get(workspaceId: string, importId: string) {
    const record = await this.prisma.contactImport.findFirst({
      where: { id: importId, workspaceId },
      include: {
        uploadedFile: true,
        job: true,
        errors: {
          take: 100,
          orderBy: { rowNumber: 'asc' },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Import not found');
    }

    return record;
  }

  async pause(workspaceId: string, importId: string) {
    const record = await this.prisma.contactImport.findFirst({
      where: { id: importId, workspaceId },
    });

    if (!record) {
      throw new NotFoundException('Import not found');
    }

    const updated = await this.prisma.contactImport.update({
      where: { id: importId },
      data: {
        status: 'PAUSED',
        pausedAt: new Date(),
      },
    });

    if (record.jobId) {
      await this.prisma.job.update({
        where: { id: record.jobId },
        data: { status: 'PAUSED' },
      });
    }

    return updated;
  }

  async resume(workspaceId: string, importId: string) {
    const record = await this.prisma.contactImport.findFirst({
      where: { id: importId, workspaceId },
    });

    if (!record) {
      throw new NotFoundException('Import not found');
    }

    const updated = await this.prisma.contactImport.update({
      where: { id: importId },
      data: {
        status: 'QUEUED',
        pausedAt: null,
      },
    });

    if (record.jobId) {
      await this.prisma.job.update({
        where: { id: record.jobId },
        data: { status: 'PENDING' },
      });
      await this.queueService.enqueueProcessingJob({ jobId: record.jobId });
    }

    return updated;
  }

  async exportFailedRows(workspaceId: string, importId: string) {
    const record = await this.prisma.contactImport.findFirst({
      where: { id: importId, workspaceId },
      include: {
        errors: {
          orderBy: { rowNumber: 'asc' },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Import not found');
    }

    const payloadHeaders = Array.from(
      new Set(
        record.errors.flatMap((error) =>
          Object.keys((error.rawRow ?? {}) as Record<string, unknown>),
        ),
      ),
    );

    const headers = [
      'row_number',
      'field_name',
      'code',
      'message',
      'is_duplicate',
      ...payloadHeaders,
    ];

    const lines = [
      headers.join(','),
      ...record.errors.map((error) => {
        const payload = (error.rawRow ?? {}) as Record<string, unknown>;

        return [
          error.rowNumber,
          error.fieldName,
          error.code,
          error.message,
          error.isDuplicate,
          ...payloadHeaders.map((header) => payload[header]),
        ]
          .map((value) => escapeCsvValue(value))
          .join(',');
      }),
    ];

    return lines.join('\n');
  }

  async retry(workspaceId: string, importId: string, actorId?: string | null) {
    const record = await this.prisma.contactImport.findFirst({
      where: { id: importId, workspaceId },
      include: {
        job: true,
      },
    });

    if (!record) {
      throw new NotFoundException('Import not found');
    }

    if (!record.jobId || !record.job) {
      throw new BadRequestException('Import is not attached to a processing job');
    }

    if (record.status === ImportStatus.QUEUED || record.status === ImportStatus.PROCESSING) {
      throw new BadRequestException('Active imports cannot be retried');
    }

    if (record.status === ImportStatus.PAUSED) {
      throw new BadRequestException('Paused imports should be resumed instead of retried');
    }

    await this.prisma.$transaction([
      this.prisma.importError.deleteMany({
        where: { importId: record.id },
      }),
      this.prisma.jobCheckpoint.deleteMany({
        where: { jobId: record.jobId },
      }),
      this.prisma.job.update({
        where: { id: record.jobId },
        data: {
          status: JobStatus.PENDING,
          totalRows: 0,
          processedRows: 0,
          successfulRows: 0,
          failedRows: 0,
          errorSummary: Prisma.JsonNull,
          startedAt: null,
          completedAt: null,
          lastHeartbeatAt: null,
        },
      }),
      this.prisma.contactImport.update({
        where: { id: record.id },
        data: {
          status: ImportStatus.QUEUED,
          totalRows: 0,
          processedRows: 0,
          importedRows: 0,
          duplicateRows: 0,
          invalidRows: 0,
          startedAt: null,
          pausedAt: null,
          completedAt: null,
          stats: this.resetImportStats(record.stats),
          failedRowsObjectKey: null,
        },
      }),
      this.prisma.uploadedFile.update({
        where: { id: record.uploadedFileId },
        data: {
          status: FileStatus.UPLOADED,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          workspaceId,
          importId: record.id,
          jobId: record.jobId,
          actorId: actorId ?? undefined,
          action: 'IMPORT_RETRY_REQUESTED',
          entityType: 'import',
          entityId: record.id,
          message: 'Import was reset and queued for retry',
        },
      }),
      this.prisma.activity.create({
        data: {
          workspaceId,
          actorId: actorId ?? undefined,
          importId: record.id,
          type: 'IMPORT_CREATED',
          message: 'Import was queued again after retry request',
        },
      }),
    ]);

    await this.queueService.enqueueProcessingJob({
      jobId: record.jobId,
      bullJobId: `${record.jobId}:${Date.now()}`,
    });

    return this.get(workspaceId, importId);
  }

  private resetImportStats(stats: Prisma.JsonValue | null) {
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      return Prisma.JsonNull;
    }

    const preview = (stats as Record<string, unknown>).preview;
    if (!preview || typeof preview !== 'object' || Array.isArray(preview)) {
      return Prisma.JsonNull;
    }

    return {
      preview,
    } satisfies Prisma.InputJsonValue;
  }
}
