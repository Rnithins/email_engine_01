import type {
  ContactStatus,
  ContactsListResponse,
  ContactSummary,
  TagSummary,
} from '@platform/shared';
import { api } from '../api/client';

export interface ContactsListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ContactStatus | '';
  tagIds?: string;
  domain?: string;
  includeDeleted?: boolean;
}

export interface ContactActivitySummary {
  id: string;
  type: string;
  message: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
}

export interface ContactCustomFieldValueSummary {
  contactId: string;
  customFieldId: string;
  value: unknown;
  customField: {
    id: string;
    name: string;
    key: string;
    type: string;
  };
}

export interface ContactDetailResponse extends ContactSummary {
  metadata?: Record<string, unknown> | null;
  tags: TagSummary[];
  customFieldValues: ContactCustomFieldValueSummary[];
  activities: ContactActivitySummary[];
}

export const contactsQueryKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactsQueryKeys.all, 'list'] as const,
  list: (filters: ContactsListParams) => [...contactsQueryKeys.lists(), filters] as const,
  detail: (contactId: string) => [...contactsQueryKeys.all, 'detail', contactId] as const,
};

function toParams(filters: ContactsListParams) {
  return {
    ...filters,
    includeDeleted: filters.includeDeleted ? 'true' : undefined,
  };
}

export const contactsService = {
  async list(filters: ContactsListParams) {
    const response = await api.get<ContactsListResponse>('/contacts', {
      params: toParams(filters),
    });
    return response.data;
  },
  async getById(contactId: string) {
    const response = await api.get<ContactDetailResponse>(`/contacts/${contactId}`);
    return response.data;
  },
  assignTags(payload: {
    contactIds: string[];
    tagIds: string[];
    removeExisting?: boolean;
  }) {
    return api.post('/contacts/bulk/tags', payload);
  },
  bulkDelete(payload: { contactIds: string[]; note?: string }) {
    return api.post('/contacts/bulk/delete', payload);
  },
  bulkRestore(payload: { contactIds: string[]; note?: string }) {
    return api.post('/contacts/bulk/restore', payload);
  },
  async exportCsv(filters: ContactsListParams) {
    const response = await api.get<string>('/contacts/export', {
      params: toParams(filters),
      responseType: 'text',
    });
    return response.data;
  },
};
