import type {
  ContactImportDetail,
  ContactImportSummary,
  ImportStatus,
  PaginationMeta,
} from '@platform/shared';
import { api } from '../api/client';

export interface ImportsListResponse {
  items: ContactImportSummary[];
  pagination: PaginationMeta;
}

export interface ImportsListParams {
  page?: number;
  limit?: number;
  status?: ImportStatus | '';
}

export const ACTIVE_IMPORT_STATUSES: ImportStatus[] = ['QUEUED', 'PROCESSING', 'PAUSED'];

export const importsQueryKeys = {
  all: ['imports'] as const,
  lists: () => [...importsQueryKeys.all, 'list'] as const,
  list: (filters: ImportsListParams) => [...importsQueryKeys.lists(), filters] as const,
  detail: (importId: string) => [...importsQueryKeys.all, 'detail', importId] as const,
};

export const importsService = {
  async list(filters: ImportsListParams) {
    const response = await api.get<ImportsListResponse>('/imports', {
      params: filters,
    });
    return response.data;
  },
  async getById(importId: string) {
    const response = await api.get<ContactImportDetail>(`/imports/${importId}`);
    return response.data;
  },
  pause(importId: string) {
    return api.patch(`/imports/${importId}/pause`);
  },
  resume(importId: string) {
    return api.patch(`/imports/${importId}/resume`);
  },
  retry(importId: string) {
    return api.post(`/imports/${importId}/retry`);
  },
  async exportFailedRows(importId: string) {
    const response = await api.get<string>(`/imports/${importId}/errors/export`, {
      responseType: 'text',
    });
    return response.data;
  },
};
