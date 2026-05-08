import { Injectable } from '@nestjs/common';
import { AuditLevel, Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  createLog(input: {
    workspaceId?: string;
    importId?: string;
    action: string;
    entityType: string;
    message: string;
    level?: AuditLevel;
    entityId?: string;
    jobId?: string;
    actorId?: string;
    rowNumber?: number;
    payload?: Prisma.InputJsonValue;
  }) {
    return this.prisma.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        importId: input.importId,
        action: input.action,
        entityType: input.entityType,
        message: input.message,
        level: input.level ?? AuditLevel.INFO,
        entityId: input.entityId,
        jobId: input.jobId,
        actorId: input.actorId,
        rowNumber: input.rowNumber,
        payload: input.payload,
      },
    });
  }

  async createMany(
    rows: Array<{
      workspaceId?: string;
      importId?: string;
      action: string;
      entityType: string;
      message: string;
      level?: AuditLevel;
      entityId?: string;
      jobId?: string;
      actorId?: string;
      rowNumber?: number;
      payload?: Prisma.InputJsonValue;
    }>,
  ) {
    if (!rows.length) {
      return;
    }

    await this.prisma.auditLog.createMany({
      data: rows.map((row) => ({
        workspaceId: row.workspaceId,
        importId: row.importId,
        action: row.action,
        entityType: row.entityType,
        message: row.message,
        level: row.level ?? AuditLevel.INFO,
        entityId: row.entityId,
        jobId: row.jobId,
        actorId: row.actorId,
        rowNumber: row.rowNumber,
        payload: row.payload,
      })),
    });
  }

  listLogs(
    query: PaginationQueryDto & {
      jobId?: string;
      level?: AuditLevel;
    },
  ) {
    const skip = (query.page - 1) * query.limit;
    return this.prisma.auditLog.findMany({
      where: {
        jobId: query.jobId,
        level: query.level,
      },
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
    });
  }
}
