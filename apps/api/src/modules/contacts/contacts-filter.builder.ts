import { Prisma } from '@prisma/client';
import { splitCsvValues } from '../../common/utils/contacts.util';
import { ContactQueryDto } from './dto/contact-query.dto';

type SegmentGroup = {
  operator?: 'AND' | 'OR';
  rules?: SegmentRule[];
};

type SegmentLeaf = {
  field: string;
  operator?: string;
  value?: unknown;
};

export type SegmentRule = SegmentGroup | SegmentLeaf;

function isGroup(rule: SegmentRule): rule is SegmentGroup {
  return 'rules' in rule;
}

function buildLeafFilter(rule: SegmentLeaf): Prisma.ContactWhereInput | null {
  const operator = rule.operator ?? 'eq';

  switch (rule.field) {
    case 'status':
      if (Array.isArray(rule.value)) {
        return { status: { in: rule.value as any[] } };
      }
      return rule.value ? { status: String(rule.value) as any } : null;
    case 'tagIds': {
      const tagIds = Array.isArray(rule.value)
        ? (rule.value as string[])
        : splitCsvValues(typeof rule.value === 'string' ? rule.value : undefined);
      if (!tagIds.length) {
        return null;
      }
      return {
        tags: {
          some: {
            tagId: { in: tagIds },
          },
        },
      };
    }
    case 'createdAt':
      if (
        operator === 'between' &&
        Array.isArray(rule.value) &&
        rule.value.length === 2
      ) {
        return {
          createdAt: {
            gte: new Date(String(rule.value[0])),
            lte: new Date(String(rule.value[1])),
          },
        };
      }
      if (operator === 'gte' && rule.value) {
        return { createdAt: { gte: new Date(String(rule.value)) } };
      }
      if (operator === 'lte' && rule.value) {
        return { createdAt: { lte: new Date(String(rule.value)) } };
      }
      return null;
    case 'emailDomain':
      if (!rule.value) {
        return null;
      }
      return { email: { endsWith: `@${String(rule.value).toLowerCase()}` } };
    case 'company':
      if (!rule.value) {
        return null;
      }
      return { company: { contains: String(rule.value), mode: 'insensitive' } };
    case 'externalId':
      if (!rule.value) {
        return null;
      }
      return { externalId: { equals: String(rule.value) } };
    case 'customField':
      if (
        !rule.value ||
        typeof rule.value !== 'object' ||
        !('customFieldId' in rule.value)
      ) {
        return null;
      }

      return {
        customFieldValues: {
          some: {
            customFieldId: String((rule.value as Record<string, unknown>).customFieldId),
            value: {
              equals: (rule.value as Record<string, unknown>).value as Prisma.InputJsonValue,
            },
          },
        },
      };
    default:
      return null;
  }
}

export function buildSegmentWhere(
  workspaceId: string,
  definition?: SegmentGroup | null,
): Prisma.ContactWhereInput {
  const base: Prisma.ContactWhereInput = {
    workspaceId,
    deletedAt: null,
  };

  if (!definition?.rules?.length) {
    return base;
  }

  const children = definition.rules
    .map((rule) => {
      if (isGroup(rule)) {
        return buildSegmentWhere(workspaceId, rule);
      }
      return buildLeafFilter(rule);
    })
    .filter((value): value is Prisma.ContactWhereInput => Boolean(value));

  if (!children.length) {
    return base;
  }

  if ((definition.operator ?? 'AND') === 'OR') {
    return {
      ...base,
      AND: [
        { deletedAt: null },
        {
          OR: children,
        },
      ],
    };
  }

  return {
    ...base,
    AND: children,
  };
}

export function buildContactsWhere(
  workspaceId: string,
  query: ContactQueryDto,
): Prisma.ContactWhereInput {
  const filters: Prisma.ContactWhereInput[] = [{ workspaceId }];
  const includeDeleted = String(query.includeDeleted ?? 'false') === 'true';

  if (!includeDeleted) {
    filters.push({ deletedAt: null });
  }

  if (query.search) {
    filters.push({
      OR: [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { company: { contains: query.search, mode: 'insensitive' } },
        { externalId: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  if (query.status) {
    filters.push({ status: query.status as any });
  }

  if (query.sourceJobId) {
    filters.push({ sourceJobId: query.sourceJobId });
  }

  if (query.sourceImportId) {
    filters.push({ sourceImportId: query.sourceImportId });
  }

  if (query.domain) {
    filters.push({
      email: { endsWith: `@${query.domain.toLowerCase()}` },
    });
  }

  if (query.createdFrom || query.createdTo) {
    filters.push({
      createdAt: {
        ...(query.createdFrom ? { gte: new Date(query.createdFrom) } : {}),
        ...(query.createdTo ? { lte: new Date(query.createdTo) } : {}),
      },
    });
  }

  const tagIds = splitCsvValues(query.tagIds);
  if (tagIds.length) {
    filters.push({
      tags: {
        some: {
          tagId: { in: tagIds },
        },
      },
    });
  }

  return {
    AND: filters,
  };
}
