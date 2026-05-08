import type { ContactImportPreviewData, ImportFieldMapping } from '@platform/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ActivityType,
  AuditLevel,
  FileStatus,
  ImportStatus,
  JobStatus,
  MergeStrategy,
  Prisma,
} from '@prisma/client';
import { Logger } from 'nestjs-pino';
import { PrismaService } from '../../common/prisma.service';
import { toPrismaJson } from '../../common/utils/prisma-json.util';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';
import { ProgressPublisherService } from '../realtime/progress-publisher.service';
import { ObjectStorageService } from '../uploads/object-storage.service';
import { DeduplicationEngine } from './services/deduplication.engine';
import { ParsingService, ParsedRow } from './services/parsing.service';
import { StorageService } from './services/storage.service';
import { TransformationService } from './services/transformation.service';
import { ValidationService } from './services/validation.service';

@Injectable()
export class ProcessingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly objectStorageService: ObjectStorageService,
    private readonly parsingService: ParsingService,
    private readonly validationService: ValidationService,
    private readonly transformationService: TransformationService,
    private readonly deduplicationEngine: DeduplicationEngine,
    private readonly storageService: StorageService,
    private readonly progressPublisher: ProgressPublisherService,
    private readonly auditService: AuditService,
    private readonly emailService: EmailService,
    private readonly logger: Logger,
  ) {}

  async processJob(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { uploadedFile: true, contactImport: true },
    });

    if (!job) {
      throw new NotFoundException(`Job ${jobId} not found`);
    }

    if (!job.contactImport) {
      throw new NotFoundException(`Import record for job ${jobId} not found`);
    }

    if (job.status === JobStatus.COMPLETED) {
      return job;
    }

    if (
      job.status === JobStatus.PAUSED ||
      job.contactImport.status === ImportStatus.PAUSED
    ) {
      return job;
    }

    const latestCheckpoint = await this.prisma.jobCheckpoint.findFirst({
      where: { jobId: job.id },
      orderBy: { updatedAt: 'desc' },
    });
    const resumeFromRow = latestCheckpoint?.lastProcessedRow ?? 0;
    let processedRows = job.processedRows;
    let successfulRows = job.successfulRows;
    let failedRows = job.failedRows;
    let importedRows = job.contactImport.importedRows;
    let duplicateRows = job.contactImport.duplicateRows;
    let invalidRows = job.contactImport.invalidRows;
    let emptyRowsSkipped =
      this.extractSummaryStats(job.contactImport.stats)?.emptyRowsSkipped ?? 0;
    let missingRequiredFields =
      this.extractSummaryStats(job.contactImport.stats)?.missingRequiredFields ?? 0;
    let invalidEmails =
      this.extractSummaryStats(job.contactImport.stats)?.invalidEmails ?? 0;
    let batchNumber = latestCheckpoint?.batchNumber ?? 0;
    const previewStats = this.extractPreviewStats(job.contactImport.stats);
    const fieldMapping = this.extractFieldMapping(job.contactImport.fieldMapping);

    await this.prisma.$transaction([
      this.prisma.job.update({
        where: { id: job.id },
        data: {
          status: JobStatus.PROCESSING,
          startedAt: job.startedAt ?? new Date(),
          lastHeartbeatAt: new Date(),
        },
      }),
      this.prisma.contactImport.update({
        where: { id: job.contactImport.id },
        data: {
          status: ImportStatus.PROCESSING,
          startedAt: job.contactImport.startedAt ?? new Date(),
        },
      }),
      this.prisma.uploadedFile.update({
        where: { id: job.uploadedFileId },
        data: { status: FileStatus.PROCESSING },
      }),
    ]);

    const stream = await this.objectStorageService.getObjectStream(
      job.uploadedFile.objectKey,
    );
    const batchSize = Number(process.env.PROCESSING_BATCH_SIZE ?? 500);
    const batch: ParsedRow[] = [];

    try {
      for await (const row of this.parsingService.parse(
        stream,
        job.uploadedFile.fileName,
        job.uploadedFile.mimeType,
      )) {
        if (row.rowNumber <= resumeFromRow) {
          continue;
        }

        batch.push(row);
        if (batch.length >= batchSize) {
          if (await this.isPaused(job.id, job.contactImport.id)) {
            await this.pauseImport(job.id, job.contactImport.id);
            return this.prisma.job.findUnique({ where: { id: job.id } });
          }

          batchNumber += 1;
          const result = await this.processBatch(
            {
              workspaceId: job.contactImport.workspaceId,
              jobId: job.id,
              importId: job.contactImport.id,
              createdById: job.createdById,
              mergeStrategy: job.contactImport.mergeStrategy,
              fieldMapping,
            },
            batch,
          );

          processedRows += batch.length;
          successfulRows += result.successCount;
          failedRows += result.failureCount;
          importedRows += result.successCount;
          duplicateRows += result.duplicateCount;
          invalidRows += result.invalidCount;
          emptyRowsSkipped += result.emptyRowsSkipped;
          missingRequiredFields += result.missingRequiredFields;
          invalidEmails += result.invalidEmailCount;

          await this.persistProgress(
            job.id,
            job.contactImport.id,
            processedRows,
            successfulRows,
            failedRows,
            importedRows,
            duplicateRows,
            invalidRows,
            {
              emptyRowsSkipped,
              missingRequiredFields,
              invalidEmails,
            },
            previewStats,
            {
              batchNumber,
              lastProcessedRow: batch.at(-1)?.rowNumber ?? processedRows,
            },
          );
          batch.length = 0;
        }
      }

      if (batch.length) {
        if (await this.isPaused(job.id, job.contactImport.id)) {
          await this.pauseImport(job.id, job.contactImport.id);
          return this.prisma.job.findUnique({ where: { id: job.id } });
        }

        batchNumber += 1;
        const result = await this.processBatch(
          {
            workspaceId: job.contactImport.workspaceId,
            jobId: job.id,
            importId: job.contactImport.id,
            createdById: job.createdById,
            mergeStrategy: job.contactImport.mergeStrategy,
            fieldMapping,
          },
          batch,
        );

        processedRows += batch.length;
        successfulRows += result.successCount;
        failedRows += result.failureCount;
        importedRows += result.successCount;
        duplicateRows += result.duplicateCount;
        invalidRows += result.invalidCount;
        emptyRowsSkipped += result.emptyRowsSkipped;
        missingRequiredFields += result.missingRequiredFields;
        invalidEmails += result.invalidEmailCount;

        await this.persistProgress(
          job.id,
          job.contactImport.id,
          processedRows,
          successfulRows,
          failedRows,
          importedRows,
          duplicateRows,
          invalidRows,
          {
            emptyRowsSkipped,
            missingRequiredFields,
            invalidEmails,
          },
          previewStats,
          {
            batchNumber,
            lastProcessedRow: batch.at(-1)?.rowNumber ?? processedRows,
          },
        );
      }

      const status =
        failedRows > 0 ? JobStatus.PARTIAL_SUCCESS : JobStatus.COMPLETED;
      const importStatus =
        failedRows > 0
          ? ImportStatus.PARTIAL_SUCCESS
          : ImportStatus.COMPLETED;

      const updatedJob = await this.prisma.job.update({
        where: { id: job.id },
        data: {
          status,
          totalRows: processedRows,
          processedRows,
          successfulRows,
          failedRows,
          completedAt: new Date(),
          lastHeartbeatAt: new Date(),
        },
      });

      await this.prisma.$transaction([
        this.prisma.contactImport.update({
          where: { id: job.contactImport.id },
          data: {
            status: importStatus,
            totalRows: processedRows,
            processedRows,
            importedRows,
            duplicateRows,
            invalidRows,
            completedAt: new Date(),
            stats: toPrismaJson({
              preview: previewStats,
              summary: {
                successfullyImported: importedRows,
                invalidEmails,
                duplicateEmails: duplicateRows,
                emptyRowsSkipped,
                missingRequiredFields,
                failedRows,
                processedRows,
              },
            }),
          },
        }),
        this.prisma.uploadedFile.update({
          where: { id: job.uploadedFileId },
          data: { status: FileStatus.PROCESSED },
        }),
        this.prisma.activity.create({
          data: {
            workspaceId: job.contactImport.workspaceId,
            actorId: job.createdById,
            importId: job.contactImport.id,
            type: ActivityType.IMPORT_COMPLETED,
            message: `Import finished with status ${importStatus}`,
            metadata: toPrismaJson({
              totalRows: processedRows,
              importedRows,
              duplicateRows,
              invalidRows,
              emptyRowsSkipped,
              missingRequiredFields,
              invalidEmails,
            }),
          },
        }),
      ]);

      await this.progressPublisher.publish({
        scope: 'job',
        scopeId: job.id,
        event: 'job.completed',
        payload: {
          jobId: job.id,
          importId: job.contactImport.id,
          status,
          processedRows,
          successfulRows,
          failedRows,
          importedRows,
          duplicateRows,
          invalidRows,
          percentage: 100,
        },
      });

      const metadata = (job.metadata ?? {}) as Record<string, unknown>;
      if (metadata.autoSend === true && typeof metadata.templateId === 'string') {
        await this.emailService.queueCampaignFromProcessedJob({
          sourceJobId: job.id,
          templateId: metadata.templateId,
          createdById: job.createdById,
          scheduleAt:
            typeof metadata.scheduleAt === 'string'
              ? new Date(metadata.scheduleAt)
              : undefined,
        });
      }

      return updatedJob;
    } catch (error) {
      this.logger.error({ err: error, jobId: job.id }, 'Processing job failed');

      await this.prisma.$transaction([
        this.prisma.job.update({
          where: { id: job.id },
          data: {
            status: JobStatus.FAILED,
            totalRows: processedRows,
            processedRows,
            successfulRows,
            failedRows,
            completedAt: new Date(),
          },
        }),
        this.prisma.contactImport.update({
          where: { id: job.contactImport.id },
          data: {
            status: ImportStatus.FAILED,
            totalRows: processedRows,
            processedRows,
            importedRows,
            duplicateRows,
            invalidRows,
            completedAt: new Date(),
            stats: toPrismaJson({
              preview: previewStats,
              summary: {
                successfullyImported: importedRows,
                invalidEmails,
                duplicateEmails: duplicateRows,
                emptyRowsSkipped,
                missingRequiredFields,
                failedRows,
                processedRows,
              },
            }),
          },
        }),
        this.prisma.uploadedFile.update({
          where: { id: job.uploadedFileId },
          data: { status: FileStatus.FAILED },
        }),
        this.prisma.activity.create({
          data: {
            workspaceId: job.contactImport.workspaceId,
            actorId: job.createdById,
            importId: job.contactImport.id,
            type: ActivityType.IMPORT_FAILED,
            message: error instanceof Error ? error.message : 'Import failed',
          },
        }),
      ]);

      throw error;
    }
  }

  private async processBatch(
    context: {
      workspaceId: string;
      jobId: string;
      importId: string;
      createdById: string;
      mergeStrategy: MergeStrategy;
      fieldMapping: ImportFieldMapping;
    },
    rows: ParsedRow[],
  ) {
    const validation = this.validationService.validateBatch(rows, {
      fieldMapping: context.fieldMapping,
    });
    const transformed = this.transformationService.transformBatch(validation.valid);
    const deduped = this.deduplicationEngine.dedupeBatch(transformed);
    const importErrors = [
      ...validation.errors.map((error) => ({
        importId: context.importId,
        rowNumber: error.rowNumber,
        fieldName: error.fieldName,
        code: error.code,
        message: error.message,
        rawRow: error.payload as Prisma.InputJsonValue,
        normalizedRow: error.normalizedPayload as Prisma.InputJsonValue,
        isDuplicate: false,
      })),
      ...deduped.duplicateErrors.map((error) => ({
        importId: context.importId,
        rowNumber: error.rowNumber,
        code: 'DUPLICATE_ROW',
        message: error.message,
        rawRow: error.payload as Prisma.InputJsonValue,
        normalizedRow: error.payload as Prisma.InputJsonValue,
        isDuplicate: true,
      })),
    ];

    await this.auditService.createMany([
      ...validation.errors.map((error) => ({
        workspaceId: context.workspaceId,
        importId: context.importId,
        jobId: context.jobId,
        actorId: context.createdById,
        action: 'ROW_VALIDATION_FAILED',
        entityType: 'row',
        message: error.message,
        level: AuditLevel.ERROR,
        rowNumber: error.rowNumber,
        payload: error.payload as Prisma.InputJsonValue,
      })),
      ...deduped.duplicateErrors.map((error) => ({
        workspaceId: context.workspaceId,
        importId: context.importId,
        jobId: context.jobId,
        actorId: context.createdById,
        action: 'ROW_DUPLICATE_SKIPPED',
        entityType: 'row',
        message: error.message,
        level: AuditLevel.WARN,
        rowNumber: error.rowNumber,
        payload: error.payload as Prisma.InputJsonValue,
      })),
    ]);

    if (importErrors.length) {
      await this.prisma.importError.createMany({
        data: importErrors,
      });
    }

    const stored = await this.storageService.storeContacts(deduped.uniqueRows, {
      workspaceId: context.workspaceId,
      sourceJobId: context.jobId,
      sourceImportId: context.importId,
      createdById: context.createdById,
      mergeStrategy: context.mergeStrategy,
    });

    return {
      successCount: stored.count,
      failureCount: validation.errors.length + deduped.duplicateErrors.length,
      invalidCount:
        validation.summary.invalidEmails + validation.summary.missingRequiredFields,
      duplicateCount: deduped.duplicateErrors.length,
      emptyRowsSkipped: validation.summary.emptyRowsSkipped,
      missingRequiredFields: validation.summary.missingRequiredFields,
      invalidEmailCount: validation.summary.invalidEmails,
    };
  }

  private async persistProgress(
    jobId: string,
    importId: string,
    processedRows: number,
    successfulRows: number,
    failedRows: number,
    importedRows: number,
    duplicateRows: number,
    invalidRows: number,
    validationSummary: {
      emptyRowsSkipped: number;
      missingRequiredFields: number;
      invalidEmails: number;
    },
    previewStats: ContactImportPreviewData | null,
    checkpoint: { batchNumber: number; lastProcessedRow: number },
  ) {
    await this.prisma.$transaction([
      this.prisma.job.update({
        where: { id: jobId },
        data: {
          processedRows,
          successfulRows,
          failedRows,
          totalRows: processedRows,
          lastHeartbeatAt: new Date(),
        },
      }),
      this.prisma.contactImport.update({
        where: { id: importId },
        data: {
          processedRows,
          importedRows,
          duplicateRows,
          invalidRows,
          totalRows: processedRows,
          stats: toPrismaJson({
            preview: previewStats,
            summary: {
              successfullyImported: importedRows,
              invalidEmails: validationSummary.invalidEmails,
              duplicateEmails: duplicateRows,
              emptyRowsSkipped: validationSummary.emptyRowsSkipped,
              missingRequiredFields: validationSummary.missingRequiredFields,
              failedRows: failedRows,
              processedRows,
            },
          }),
        },
      }),
      this.prisma.jobCheckpoint.create({
        data: {
          jobId,
          batchNumber: checkpoint.batchNumber,
          lastProcessedRow: checkpoint.lastProcessedRow,
          snapshot: toPrismaJson({
            processedRows,
            successfulRows,
            failedRows,
            importedRows,
            duplicateRows,
            invalidRows,
          }),
        },
      }),
    ]);

    await this.progressPublisher.publish({
      scope: 'job',
      scopeId: jobId,
      event: 'job.progress',
      payload: {
        jobId,
        importId,
        status: JobStatus.PROCESSING,
        processedRows,
        successfulRows,
        failedRows,
        importedRows,
        duplicateRows,
        invalidRows,
        percentage: 0,
      },
    });
  }

  private async isPaused(jobId: string, importId: string) {
    const [job, contactImport] = await this.prisma.$transaction([
      this.prisma.job.findUnique({
        where: { id: jobId },
        select: { status: true },
      }),
      this.prisma.contactImport.findUnique({
        where: { id: importId },
        select: { status: true },
      }),
    ]);

    return (
      job?.status === JobStatus.PAUSED ||
      contactImport?.status === ImportStatus.PAUSED
    );
  }

  private async pauseImport(jobId: string, importId: string) {
    await this.prisma.$transaction([
      this.prisma.job.update({
        where: { id: jobId },
        data: { status: JobStatus.PAUSED },
      }),
      this.prisma.contactImport.update({
        where: { id: importId },
        data: {
          status: ImportStatus.PAUSED,
          pausedAt: new Date(),
        },
      }),
    ]);
  }

  private extractFieldMapping(fieldMapping: Prisma.JsonValue | null | undefined) {
    if (!fieldMapping || typeof fieldMapping !== 'object' || Array.isArray(fieldMapping)) {
      return {};
    }

    return fieldMapping as ImportFieldMapping;
  }

  private extractPreviewStats(stats: Prisma.JsonValue | null | undefined) {
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      return null;
    }

    const preview = (stats as Record<string, unknown>).preview;
    if (!preview || typeof preview !== 'object' || Array.isArray(preview)) {
      return null;
    }

    return preview as ContactImportPreviewData;
  }

  private extractSummaryStats(stats: Prisma.JsonValue | null | undefined) {
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      return null;
    }

    const summary = (stats as Record<string, unknown>).summary;
    if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
      return null;
    }

    return summary as {
      emptyRowsSkipped?: number;
      missingRequiredFields?: number;
      invalidEmails?: number;
    };
  }
}
