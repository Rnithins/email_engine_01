import { Injectable, NotFoundException } from '@nestjs/common';
import { ContactStatus, Prisma, SuppressionType } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { normalizeEmail } from '../../common/utils/contacts.util';
import { CreateSuppressionEntryDto } from './dto/create-suppression-entry.dto';

@Injectable()
export class SuppressionService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string) {
    return this.prisma.suppressionEntry.findMany({
      where: {
        OR: [{ scope: 'GLOBAL' }, { workspaceId }],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(workspaceId: string, actorId: string, dto: CreateSuppressionEntryDto) {
    const normalizedEmail = normalizeEmail(dto.email);

    const entry = await this.prisma.suppressionEntry.create({
      data: {
        workspaceId: dto.scope === 'GLOBAL' ? null : workspaceId,
        scope: dto.scope ?? 'WORKSPACE',
        email: normalizedEmail,
        normalizedEmail,
        reason: dto.reason ?? 'MANUAL',
        note: dto.note,
        source: dto.source,
        createdById: actorId,
      },
    });

    await this.applySuppression(entry.scope === 'GLOBAL' ? null : workspaceId, normalizedEmail, entry.reason);

    return entry;
  }

  async remove(workspaceId: string, suppressionId: string) {
    const existing = await this.prisma.suppressionEntry.findFirst({
      where: {
        id: suppressionId,
        OR: [{ scope: 'GLOBAL' }, { workspaceId }],
      },
    });

    if (!existing) {
      throw new NotFoundException('Suppression entry not found');
    }

    await this.prisma.suppressionEntry.delete({
      where: { id: suppressionId },
    });

    return { success: true };
  }

  private async applySuppression(
    workspaceId: string | null,
    normalizedEmail: string,
    reason: SuppressionType,
  ) {
    await this.prisma.contact.updateMany({
      where: {
        normalizedEmail,
        ...(workspaceId ? { workspaceId } : {}),
      },
      data: {
        status:
          reason === 'BOUNCE'
            ? ContactStatus.BOUNCED
            : reason === 'COMPLAINT'
              ? ContactStatus.COMPLAINED
              : ContactStatus.UNSUBSCRIBED,
        suppressedAt: new Date(),
        lastActivityAt: new Date(),
      },
    });
  }
}
