import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ActivityType,
  ContactStatus,
  Prisma,
  SuppressionType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import {
  escapeCsvValue,
  normalizeEmail,
  splitCsvValues,
} from '../../common/utils/contacts.util';
import { buildContactsWhere } from './contacts-filter.builder';
import { BulkAssignTagsDto } from './dto/bulk-assign-tags.dto';
import { BulkDeleteContactsDto } from './dto/bulk-delete-contacts.dto';
import { ContactQueryDto } from './dto/contact-query.dto';
import { UpdateContactStatusDto } from './dto/update-contact-status.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async listContacts(workspaceId: string, query: ContactQueryDto) {
    const page = Number.isFinite(Number(query.page)) ? Number(query.page) : 1;
    const limit = Number.isFinite(Number(query.limit)) ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;
    const where = buildContactsWhere(workspaceId, query);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.contact.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      }),
      this.prisma.contact.count({ where }),
    ]);

    return {
      items: items.map((contact) => ({
        ...contact,
        tags: contact.tags.map((contactTag) => contactTag.tag),
      })),
      pagination: {
        page,
        limit,
        total,
      },
    };
  }

  async getContact(workspaceId: string, contactId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: {
        id: contactId,
        workspaceId,
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        customFieldValues: {
          include: {
            customField: true,
          },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    return {
      ...contact,
      tags: contact.tags.map((contactTag) => contactTag.tag),
    };
  }

  async updateStatus(
    workspaceId: string,
    actorId: string,
    contactId: string,
    dto: UpdateContactStatusDto,
  ) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: contactId, workspaceId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    const updated = await this.prisma.contact.update({
      where: { id: contactId },
      data: {
        status: dto.status,
        deletedAt: dto.status === 'DELETED' ? new Date() : null,
        suppressedAt: this.isSuppressedStatus(dto.status) ? new Date() : null,
        lastActivityAt: new Date(),
      },
    });

    if (this.isSuppressedStatus(dto.status)) {
      const existingSuppression = await this.prisma.suppressionEntry.findFirst({
        where: {
          workspaceId,
          normalizedEmail: normalizeEmail(contact.email),
        },
      });

      if (!existingSuppression) {
        await this.prisma.suppressionEntry.create({
          data: {
            workspaceId,
            scope: 'WORKSPACE',
            email: contact.email,
            normalizedEmail: normalizeEmail(contact.email),
            reason: this.mapSuppressionReason(dto.status),
            note: dto.note,
            createdById: actorId,
          },
        });
      }
    }

    await this.prisma.activity.create({
      data: {
        workspaceId,
        actorId,
        contactId,
        type:
          dto.status === 'DELETED'
            ? ActivityType.CONTACT_DELETED
            : ActivityType.CONTACT_UPDATED,
        message: `Contact status changed to ${dto.status}`,
        metadata: {
          note: dto.note,
        },
      },
    });

    return updated;
  }

  async bulkAssignTags(
    workspaceId: string,
    actorId: string,
    dto: BulkAssignTagsDto,
  ) {
    const contacts = await this.prisma.contact.findMany({
      where: {
        workspaceId,
        id: { in: dto.contactIds },
      },
      select: { id: true },
    });

    if (contacts.length !== dto.contactIds.length) {
      throw new BadRequestException('One or more contacts do not belong to this workspace');
    }

    const tags = await this.prisma.tag.findMany({
      where: {
        workspaceId,
        id: { in: dto.tagIds },
      },
      select: { id: true },
    });

    if (tags.length !== dto.tagIds.length) {
      throw new BadRequestException('One or more tags do not belong to this workspace');
    }

    if (dto.removeExisting) {
      await this.prisma.contactTag.deleteMany({
        where: {
          contactId: { in: dto.contactIds },
        },
      });
    }

    const combinations = dto.contactIds.flatMap((contactId) =>
      dto.tagIds.map((tagId) => ({
        contactId,
        tagId,
        assignedById: actorId,
      })),
    );

    if (combinations.length) {
      await this.prisma.contactTag.createMany({
        data: combinations,
        skipDuplicates: true,
      });
    }

    await this.prisma.activity.createMany({
      data: dto.contactIds.map((contactId) => ({
        workspaceId,
        actorId,
        contactId,
        type: ActivityType.TAG_ASSIGNED,
        message: `Assigned ${dto.tagIds.length} tag(s)`,
        metadata: {
          tagIds: dto.tagIds,
        } satisfies Prisma.InputJsonValue,
      })),
    });

    return { updatedContacts: dto.contactIds.length };
  }

  async softDeleteContacts(
    workspaceId: string,
    actorId: string,
    dto: BulkDeleteContactsDto,
  ) {
    const result = await this.prisma.contact.updateMany({
      where: {
        workspaceId,
        id: { in: dto.contactIds },
      },
      data: {
        status: ContactStatus.DELETED,
        deletedAt: new Date(),
        lastActivityAt: new Date(),
      },
    });

    await this.prisma.activity.createMany({
      data: dto.contactIds.map((contactId) => ({
        workspaceId,
        actorId,
        contactId,
        type: ActivityType.CONTACT_DELETED,
        message: 'Contact soft deleted',
        metadata: {
          note: dto.note,
        } satisfies Prisma.InputJsonValue,
      })),
      skipDuplicates: false,
    });

    return { affectedRows: result.count };
  }

  async restoreContacts(
    workspaceId: string,
    actorId: string,
    dto: BulkDeleteContactsDto,
  ) {
    const result = await this.prisma.contact.updateMany({
      where: {
        workspaceId,
        id: { in: dto.contactIds },
      },
      data: {
        status: ContactStatus.SUBSCRIBED,
        deletedAt: null,
        lastActivityAt: new Date(),
      },
    });

    await this.prisma.activity.createMany({
      data: dto.contactIds.map((contactId) => ({
        workspaceId,
        actorId,
        contactId,
        type: ActivityType.CONTACT_RESTORED,
        message: 'Contact restored',
      })),
      skipDuplicates: false,
    });

    return { affectedRows: result.count };
  }

  async exportContactsCsv(workspaceId: string, query: ContactQueryDto) {
    const where = buildContactsWhere(workspaceId, {
      ...query,
      page: 1,
      limit: 100_000,
    });

    const contacts = await this.prisma.contact.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });

    const lines = [
      [
        'email',
        'first_name',
        'last_name',
        'company',
        'phone',
        'external_id',
        'status',
        'tags',
        'created_at',
      ].join(','),
      ...contacts.map((contact) =>
        [
          contact.email,
          contact.firstName,
          contact.lastName,
          contact.company,
          contact.phone,
          contact.externalId,
          contact.status,
          contact.tags.map((contactTag) => contactTag.tag.name).join('|'),
          contact.createdAt.toISOString(),
        ]
          .map((value) => escapeCsvValue(value))
          .join(','),
      ),
    ];

    return lines.join('\n');
  }

  async bulkUnassignTags(
    workspaceId: string,
    actorId: string,
    dto: BulkAssignTagsDto,
  ) {
    const result = await this.prisma.contactTag.deleteMany({
      where: {
        contactId: { in: dto.contactIds },
        tagId: { in: dto.tagIds },
        contact: { workspaceId },
      },
    });

    await this.prisma.activity.createMany({
      data: dto.contactIds.map((contactId) => ({
        workspaceId,
        actorId,
        contactId,
        type: ActivityType.TAG_REMOVED,
        message: `Removed ${splitCsvValues(dto.tagIds).length || dto.tagIds.length} tag(s)`,
        metadata: {
          tagIds: dto.tagIds,
        } satisfies Prisma.InputJsonValue,
      })),
      skipDuplicates: false,
    });

    return { removed: result.count };
  }

  private isSuppressedStatus(status: UpdateContactStatusDto['status']) {
    return ['UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED'].includes(status);
  }

  private mapSuppressionReason(status: UpdateContactStatusDto['status']): SuppressionType {
    switch (status) {
      case 'BOUNCED':
        return SuppressionType.BOUNCE;
      case 'COMPLAINED':
        return SuppressionType.COMPLAINT;
      default:
        return SuppressionType.UNSUBSCRIBE;
    }
  }
}
