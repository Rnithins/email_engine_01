import type {
  ContactImportPreviewResponse,
  StartContactImportRequest,
  StartContactImportResponse,
} from '@platform/shared';
import { api } from '../api/client';

export const contactImportApi = {
  preview: (
    formData: FormData,
    onUploadProgress?: (progress: number) => void,
  ) =>
    api.post<ContactImportPreviewResponse>('/contacts/upload/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (!event.total || !onUploadProgress) {
          return;
        }

        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      },
    }),
  startImport: (payload: StartContactImportRequest) =>
    api.post<StartContactImportResponse>('/contacts/upload/import', payload),
};
