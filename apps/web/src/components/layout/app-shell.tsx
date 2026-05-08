import { AnimatePresence, motion } from 'framer-motion';
import {
  LogOut,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { navigationItems } from './navigation';
import { useAuthStore } from '../../store/auth-store';
import { useUiStore } from '../../store/ui-store';
import { authApi } from '../../api/client';
import { GlassCard } from '../ui/glass-card';

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    setMobileNavOpen(false);
    setSearch('');
  }, [location.pathname]);

  const normalizedQuery = search.trim().toLowerCase();
  const filteredNavigation = normalizedQuery
    ? navigationItems
        .filter((item) => item.label.toLowerCase().includes(normalizedQuery))
        .slice(0, 6)
    : [];

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.trim() || 'OP';

  const navContent = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-[linear-gradient(135deg,#0f172a,#426b9b)] text-white shadow-[0_18px_40px_rgba(15,23,42,0.20)] dark:bg-[linear-gradient(135deg,#f4f8ff,#bbd2ff)] dark:text-slate-950">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold tracking-[-0.03em]">
              Audience OS
            </p>
            <p className="text-xs uppercase tracking-[0.28em] text-sea">Apple-grade shell</p>
          </div>
        </div>
        <p className="mt-5 max-w-xs text-sm leading-6 text-ash/70 dark:text-mist/68">
          Smooth operations for contacts, imports, delivery, analytics, and queue health.
        </p>
      </div>

      <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {navigationItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-[22px] px-4 py-3 text-sm font-semibold transition ${
                isActive
                  ? 'bg-[linear-gradient(135deg,#111827,#365886)] text-white shadow-[0_18px_40px_rgba(15,23,42,0.18)] dark:bg-[linear-gradient(135deg,#edf4ff,#b9d0ff)] dark:text-slate-950'
                  : 'text-ash/82 hover:bg-white/65 hover:text-ink dark:text-white/72 dark:hover:bg-white/10 dark:hover:text-white'
              }`
            }
          >
            <item.icon className="h-4 w-4" />
            <span className="flex-1">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-6 rounded-[24px] border border-white/70 bg-white/76 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.10)] dark:border-white/10 dark:bg-white/6">
        <p className="text-xs uppercase tracking-[0.26em] text-ash/54 dark:text-white/48">
          Signed In
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#dbe7ff,#ffffff)] text-sm font-semibold text-slate-950 dark:bg-[linear-gradient(135deg,#294062,#162235)] dark:text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{displayName || 'Operator'}</p>
            <p className="truncate text-xs text-ash/60 dark:text-white/50">{user?.email}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden text-ink dark:text-mist">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-8%] top-[-12%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,_rgba(121,168,255,0.28),_transparent_58%)] blur-3xl" />
        <div className="absolute bottom-[-18%] right-[-8%] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,_rgba(255,185,123,0.22),_transparent_58%)] blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1680px] gap-4 px-3 py-3 lg:px-6 lg:py-6">
        <aside className="hidden xl:block xl:w-[300px] xl:flex-shrink-0">
          <GlassCard className="sticky top-6 h-[calc(100vh-3rem)] p-5">{navContent}</GlassCard>
        </aside>

        <AnimatePresence>
          {mobileNavOpen ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/42 backdrop-blur-sm xl:hidden"
            >
              <motion.aside
                initial={{ x: -28, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -28, opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="h-full w-[88vw] max-w-[340px] p-4"
              >
                <GlassCard className="flex h-full flex-col p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="font-display text-lg font-semibold">Navigation</p>
                    <button
                      type="button"
                      className="glass-button h-10 w-10 rounded-full p-0"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {navContent}
                </GlassCard>
              </motion.aside>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <GlassCard intense className="sticky top-3 z-20 px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="glass-button h-11 w-11 rounded-full p-0 xl:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-[0.28em] text-sea">
                    Operations Console
                  </p>
                  <h2 className="truncate font-display text-2xl font-semibold tracking-[-0.04em]">
                    Welcome back, {user?.firstName ?? 'Operator'}
                  </h2>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-[780px] lg:flex-row lg:items-center lg:justify-end">
                <div className="relative min-w-0 flex-1 lg:max-w-md">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ash/45 dark:text-white/42" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search pages, modules, and tools"
                    className="glass-input w-full pl-11"
                  />

                  {filteredNavigation.length ? (
                    <div className="absolute left-0 right-0 top-[calc(100%+0.75rem)] overflow-hidden rounded-[24px] border border-white/70 bg-white/90 p-2 shadow-[0_24px_80px_rgba(15,23,42,0.14)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/88">
                      {filteredNavigation.map((item) => (
                        <button
                          key={item.to}
                          type="button"
                          onClick={() => {
                            navigate(item.to);
                            setSearch('');
                          }}
                          className="flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-left text-sm font-medium text-ash transition hover:bg-slate-100 dark:text-white/82 dark:hover:bg-white/8"
                        >
                          <item.icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="hidden min-w-0 rounded-full border border-white/70 bg-white/72 px-4 py-2 text-xs uppercase tracking-[0.24em] text-ash/58 dark:border-white/10 dark:bg-white/8 dark:text-white/52 sm:block">
                    {theme === 'light' ? 'Light Glass' : 'Dark Glass'}
                  </div>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="glass-button h-11 w-11 rounded-full p-0"
                  >
                    {theme === 'light' ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                  </button>

                  <div className="hidden items-center gap-3 rounded-full border border-white/70 bg-white/72 px-3 py-2 dark:border-white/10 dark:bg-white/8 sm:flex">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#dce9ff,#ffffff)] text-sm font-semibold text-slate-950 dark:bg-[linear-gradient(135deg,#22324d,#111927)] dark:text-white">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold leading-5">
                        {displayName || 'Operator'}
                      </p>
                      <p className="truncate text-xs text-ash/58 dark:text-white/50">
                        {user?.role ?? 'workspace_user'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await authApi.logout().catch(() => undefined);
                      clearSession();
                    }}
                    className="gradient-button gap-2 px-4 py-2.5"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Sign out</span>
                  </button>
                </div>
              </div>
            </div>
          </GlassCard>

          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className="min-w-0 flex-1 pt-4"
          >
            {children}
          </motion.main>
        </div>
      </div>
    </div>
  );
}
