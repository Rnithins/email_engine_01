import { Injectable } from '@nestjs/common';
import {
  ContactStatus,
  MergeStrategy,
  Prisma,
  SuppressionType,
} from '@prisma/client';
import { PrismaService } from '../../../common/prisma.service';
import { TransformedContactRow } from './transformation.service';

interface StoreContactsInput {
  workspaceId: string;
  sourceJobId: string;
  sourceImportId: string;
  createdById: string;
  mergeStrategy: MergeStrategy;
}

@Injectable()
export class StorageService {
  constructor(private readonly prisma: PrismaService) {}

  async storeContacts(rows: TransformedContactRow[], input: StoreContactsInput) {
    if (!rows.length) {
      return { count: 0 };
    }

    const emailKeys = rows.map((row) => row.normalizedEmail);
    const phoneKeys = rows
      .map((row) => row.phoneNormalized)
      .filter((value): value is string => Boolean(value));
    const externalIds = rows
      .map((row) => row.externalId)
      .filter((value): value is string => Boolean(value));

    const [existingContacts, suppressionEntries] = await Promise.all([
      this.prisma.contact.findMany({
        where: {
          workspaceId: input.workspaceId,
          OR: [
            { normalizedEmail: { in: emailKeys } },
            ...(phoneKeys.length ? [{ phoneNormalized: { in: phoneKeys } }] : []),
            ...(externalIds.length ? [{ externalId: { in: externalIds } }] : []),
          ],
        },
      }),
      this.prisma.suppressionEntry.findMany({
        where: {
          normalizedEmail: { in: emailKeys },
          OR: [{ scope: 'GLOBAL' }, { workspaceId: input.workspaceId }],
        },
      }),
    ]);

    const existingByEmail = new Map(
      existingContacts
        .filter((contact) => contact.normalizedEmail)
        .map((contact) => [contact.normalizedEmail as string, contact]),
    );
    const existingByPhone = new Map(
      existingContacts
        .filter((contact) => contact.phoneNormalized)
        .map((contact) => [contact.phoneNormalized as string, contact]),
    );
    const existingByExternalId = new Map(
      existingContacts
        .filter((contact) => contact.externalId)
        .map((contact) => [contact.externalId as string, contact]),
    );
    const suppressionByEmail = new Map(
      suppressionEntries.map((entry) => [entry.normalizedEmail, entry.reason]),
    );

    const operations = rows.map((row) => {
      const existing =
        existingByEmail.get(row.normalizedEmail) ??
        (row.externalId ? existingByExternalId.get(row.externalId) : undefined) ??
        (row.phoneNormalized ? existingByPhone.get(row.phoneNormalized) : undefined);

      const suppressedStatus = this.mapSuppressedStatus(
        suppressionByEmail.get(row.normalizedEmail),
      );

      if (!existing) {
        return this.prisma.contact.create({
          data: {
            workspaceId: input.workspaceId,
            email: row.email,
            normalizedEmail: row.normalizedEmail,
            externalId: row.externalId,
            firstName: row.firstName,
            lastName: row.lastName,
            company: row.company,
            phone: row.phone,
            phoneNormalized: row.phoneNormalized,
            status: suppressedStatus ?? ContactStatus.SUBSCRIBED,
            metadata: row.metadata as Prisma.InputJsonValue,
            sourceJobId: input.sourceJobId,
            sourceImportId: input.sourceImportId,
            createdById: input.createdById,
            suppressedAt: suppressedStatus ? new Date() : null,
            lastActivityAt: new Date(),
          },
        });
      }

      const mergedMetadata =
        input.mergeStrategy === MergeStrategy.KEEP_EXISTING
          ? {
              ...(row.metadata as Record<string, unknown>),
              ...((existing.metadata as Record<string, unknown> | null) ?? {}),
            }
          : {
              ...((existing.metadata as Record<string, unknown> | null) ?? {}),
              ...(row.metadata as Record<string, unknown>),
            };

      return this.prisma.contact.update({
        where: { id: existing.id },
        data: {
          email: row.email,
          normalizedEmail: row.normalizedEmail,
          externalId: this.pickValue(existing.externalId, row.externalId, input.mergeStrategy),
          firstName: this.pickValue(existing.firstName, row.firstName, input.mergeStrategy),
          lastName: this.pickValue(existing.lastName, row.lastName, input.mergeStrategy),
          company: this.pickValue(existing.company, row.company, input.mergeStrategy),
          phone: this.pickValue(existing.phone, row.phone, input.mergeStrategy),
          phoneNormalized: this.pickValue(
            existing.phoneNormalized,
            row.phoneNormalized,
            input.mergeStrategy,
          ),
          status: suppressedStatus ?? existing.status,
          metadata: mergedMetadata as Prisma.InputJsonValue,
          sourceJobId: input.sourceJobId,
          sourceImportId: input.sourceImportId,
          suppressedAt: suppressedStatus ? new Date() : existing.suppressedAt,
          lastActivityAt: new Date(),
          deletedAt:
            existing.status === ContactStatus.DELETED &&
            input.mergeStrategy !== MergeStrategy.KEEP_EXISTING
              ? null
              : existing.deletedAt,
        },
      });
    });

    await this.prisma.$transaction(operations);

    return { count: rows.length };
  }

  private pickValue<T extends string | null | undefined>(
    existingValue: T,
    nextValue: T,
    mergeStrategy: MergeStrategy,
  ) {
    if (mergeStrategy === MergeStrategy.KEEP_EXISTING) {
      return existingValue || nextValue || null;
    }

    return nextValue || existingValue || null;
  }

  private mapSuppressedStatus(reason?: SuppressionType) {
    switch (reason) {
      case SuppressionType.BOUNCE:
        return ContactStatus.BOUNCED;
      case SuppressionType.COMPLAINT:
        return ContactStatus.COMPLAINED;
      case SuppressionType.UNSUBSCRIBE:
      case SuppressionType.MANUAL:
        return ContactStatus.UNSUBSCRIBED;
      default:
        return null;
    }
  }
}
