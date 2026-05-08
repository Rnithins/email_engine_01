import { create } from 'zustand';

type Session = {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    defaultWorkspaceId?: string | null;
  };
};

interface AuthState extends Partial<Session> {
  isAuthenticated: boolean;
  hydrate: () => void;
  setSession: (session: Session) => void;
  clearSession: () => void;
}

const SESSION_KEY = 'platform-session';

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  hydrate: () => {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) {
      return;
    }

    const parsed = JSON.parse(raw) as Session;
    set({
      ...parsed,
      isAuthenticated: true,
    });
  },
  setSession: (session) => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    set({
      ...session,
      isAuthenticated: true,
    });
  },
  clearSession: () => {
    window.localStorage.removeItem(SESSION_KEY);
    set({
      accessToken: undefined,
      refreshToken: undefined,
      user: undefined,
      isAuthenticated: false,
    });
  },
}));
