import { create } from 'zustand';

type Theme = 'light' | 'dark';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
}

interface UiState {
  theme: Theme;
  uploadProgress: number;
  jobProgress: Record<string, { percentage: number; status: string }>;
  emailProgress: Record<string, { percentage: number; status: string }>;
  notifications: NotificationItem[];
  toggleTheme: () => void;
  setUploadProgress: (value: number) => void;
  updateJobProgress: (jobId: string, data: { percentage: number; status: string }) => void;
  updateEmailProgress: (
    emailJobId: string,
    data: { percentage: number; status: string },
  ) => void;
  notify: (title: string, description: string) => void;
  dismiss: (id: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  theme: 'light',
  uploadProgress: 0,
  jobProgress: {},
  emailProgress: {},
  notifications: [],
  toggleTheme: () =>
    set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
  setUploadProgress: (value) => set({ uploadProgress: value }),
  updateJobProgress: (jobId, data) =>
    set((state) => ({
      jobProgress: {
        ...state.jobProgress,
        [jobId]: data,
      },
    })),
  updateEmailProgress: (emailJobId, data) =>
    set((state) => ({
      emailProgress: {
        ...state.emailProgress,
        [emailJobId]: data,
      },
    })),
  notify: (title, description) =>
    set((state) => ({
      notifications: [
        { id: crypto.randomUUID(), title, description },
        ...state.notifications,
      ].slice(0, 5),
    })),
  dismiss: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((item) => item.id !== id),
    })),
}));
