import axios from 'axios';
import { useAuthStore } from '../store/auth-store';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export const api = axios.create({
  baseURL: apiBaseUrl,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      useAuthStore.getState().refreshToken
    ) {
      originalRequest._retry = true;
      try {
        const refreshToken = useAuthStore.getState().refreshToken;
        const response = await axios.post(`${apiBaseUrl}/auth/refresh`, {
          refreshToken,
        });
        useAuthStore.getState().setSession(response.data);
        originalRequest.headers.Authorization = `Bearer ${response.data.accessToken}`;
        return api(originalRequest);
      } catch {
        useAuthStore.getState().clearSession();
      }
    }

    throw error;
  },
);

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    api.post('/auth/login', payload),
  register: (payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => api.post('/auth/register', payload),
  me: () => api.get('/users/me'),
  logout: () => api.post('/auth/logout'),
};

export const jobsApi = {
  summary: () => api.get('/jobs/summary'),
  list: (params: Record<string, unknown>) => api.get('/jobs', { params }),
  get: (id: string) => api.get(`/jobs/${id}`),
  retry: (id: string, reason?: string) => api.post(`/jobs/${id}/retry`, { reason }),
  failed: (params: Record<string, unknown>) => api.get('/jobs/failed', { params }),
  deadLetters: (params: Record<string, unknown>) =>
    api.get('/jobs/dead-letter', { params }),
  recoverDeadLetter: (id: string) => api.post(`/jobs/dead-letter/${id}/recover`),
};

export const contactsApi = {
  list: (params: Record<string, unknown>) => api.get('/contacts', { params }),
  get: (id: string) => api.get(`/contacts/${id}`),
  updateStatus: (id: string, payload: { status: string; note?: string }) =>
    api.patch(`/contacts/${id}/status`, payload),
  assignTags: (payload: {
    contactIds: string[];
    tagIds: string[];
    removeExisting?: boolean;
  }) => api.post('/contacts/bulk/tags', payload),
  removeTags: (payload: {
    contactIds: string[];
    tagIds: string[];
  }) => api.post('/contacts/bulk/tags/remove', payload),
  bulkDelete: (payload: { contactIds: string[]; note?: string }) =>
    api.post('/contacts/bulk/delete', payload),
  bulkRestore: (payload: { contactIds: string[]; note?: string }) =>
    api.post('/contacts/bulk/restore', payload),
  export: (params: Record<string, unknown>) =>
    api.get('/contacts/export', { params, responseType: 'text' }),
};

export const importsApi = {
  list: (params: Record<string, unknown>) => api.get('/imports', { params }),
  get: (id: string) => api.get(`/imports/${id}`),
  pause: (id: string) => api.patch(`/imports/${id}/pause`),
  resume: (id: string) => api.patch(`/imports/${id}/resume`),
};

export const tagsApi = {
  list: () => api.get('/tags'),
  create: (payload: { name: string; color?: string }) => api.post('/tags', payload),
  update: (id: string, payload: { name?: string; color?: string }) =>
    api.patch(`/tags/${id}`, payload),
  remove: (id: string) => api.delete(`/tags/${id}`),
};

export const segmentsApi = {
  list: () => api.get('/segments'),
  create: (payload: Record<string, unknown>) => api.post('/segments', payload),
  preview: (payload: Record<string, unknown>) => api.post('/segments/preview', payload),
  update: (id: string, payload: Record<string, unknown>) =>
    api.patch(`/segments/${id}`, payload),
  remove: (id: string) => api.delete(`/segments/${id}`),
};

export const suppressionApi = {
  list: () => api.get('/suppression-list'),
  create: (payload: Record<string, unknown>) => api.post('/suppression-list', payload),
  remove: (id: string) => api.delete(`/suppression-list/${id}`),
};

export const auditApi = {
  list: (params: Record<string, unknown>) => api.get('/audit-logs', { params }),
};

export const emailApi = {
  templates: () => api.get('/email/templates'),
  createTemplate: (payload: {
    name: string;
    subject: string;
    htmlBody: string;
    textBody?: string;
  }) => api.post('/email/templates', payload),
  campaigns: () => api.get('/email/campaigns'),
  createCampaign: (payload: Record<string, unknown>) =>
    api.post('/email/campaigns', payload),
  analytics: () => api.get('/email/analytics'),
};

export const uploadApi = {
  upload: (formData: FormData, onUploadProgress?: (progress: number) => void) =>
    api.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (!event.total || !onUploadProgress) {
          return;
        }
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      },
    }),
};
