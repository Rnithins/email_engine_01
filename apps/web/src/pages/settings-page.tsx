import { Code2, MoonStar, ShieldCheck, Sparkles } from 'lucide-react';
import { Panel } from '../components/panel';
import { useAuthStore } from '../store/auth-store';
import { useUiStore } from '../store/ui-store';

export function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const notify = useUiStore((state) => state.notify);

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

  return (
    <div className="space-y-6">
      <Panel title="Settings" eyebrow="Profile And Preferences">
        <div className="grid gap-6 xl:grid-cols-[1.15fr_minmax(0,0.85fr)]">
          <div className="rounded-[26px] border border-white/70 bg-white/68 p-5 dark:border-white/10 dark:bg-white/6">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-[24px] bg-[linear-gradient(135deg,#dce8ff,#ffffff)] text-lg font-semibold text-slate-950 dark:bg-[linear-gradient(135deg,#22324d,#111927)] dark:text-white">
                {user?.firstName?.[0] ?? 'O'}
                {user?.lastName?.[0] ?? 'P'}
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-sea">Profile</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em]">
                  {fullName || 'Operator'}
                </h2>
                <p className="mt-2 text-sm text-ash/70 dark:text-white/62">{user?.email}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[22px] border border-white/70 bg-white/74 p-4 dark:border-white/10 dark:bg-white/6">
                <p className="text-xs uppercase tracking-[0.24em] text-ash/54 dark:text-white/48">
                  Role
                </p>
                <p className="mt-2 text-lg font-semibold">{user?.role ?? 'workspace_user'}</p>
              </div>
              <div className="rounded-[22px] border border-white/70 bg-white/74 p-4 dark:border-white/10 dark:bg-white/6">
                <p className="text-xs uppercase tracking-[0.24em] text-ash/54 dark:text-white/48">
                  Workspace
                </p>
                <p className="mt-2 text-lg font-semibold">
                  {user?.defaultWorkspaceId ?? 'Unassigned'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-between rounded-[26px] border border-white/70 bg-white/74 px-5 py-4 text-left transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/6"
            >
              <div className="flex items-center gap-3">
                <MoonStar className="h-5 w-5" />
                <div>
                  <p className="font-semibold">Theme mode</p>
                  <p className="text-sm text-ash/70 dark:text-white/60">
                    Switch between light and dark glass surfaces.
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-white dark:bg-white dark:text-slate-950">
                {theme}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                notify(
                  'Test notification',
                  'Toast notifications are active and styled with the same glass system.',
                )
              }
              className="flex items-center justify-between rounded-[26px] border border-white/70 bg-white/74 px-5 py-4 text-left transition hover:-translate-y-0.5 dark:border-white/10 dark:bg-white/6"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5" />
                <div>
                  <p className="font-semibold">Toast preview</p>
                  <p className="text-sm text-ash/70 dark:text-white/60">
                    Trigger a live toast to validate the notification system.
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold">Run</span>
            </button>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <Panel title="API Integration Example" eyebrow="Developer Friendly">
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-sm text-ash/68 dark:text-white/60">
              <Code2 className="h-4 w-4" />
              Current API base URL: <code className="rounded-full bg-black/5 px-3 py-1 dark:bg-white/10">{apiBaseUrl}</code>
            </div>
            <pre className="overflow-x-auto rounded-[24px] bg-slate-950 p-5 text-sm text-slate-100">
{`import axios from 'axios';

const api = axios.create({
  baseURL: '${apiBaseUrl}',
});

const summary = await api.get('/jobs/summary');`}
            </pre>
          </div>
        </Panel>

        <Panel title="Security Notes" eyebrow="Operational Hygiene">
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[22px] border border-white/70 bg-white/68 p-4 dark:border-white/10 dark:bg-white/6">
              <ShieldCheck className="mt-1 h-5 w-5" />
              <div>
                <p className="font-semibold">Token-backed sessions</p>
                <p className="mt-1 text-sm leading-6 text-ash/70 dark:text-white/60">
                  The UI keeps the current auth flow intact and still refreshes access
                  tokens through the API client interceptor.
                </p>
              </div>
            </div>
            <div className="rounded-[22px] border border-dashed border-white/70 bg-white/56 p-4 text-sm leading-6 text-ash/70 dark:border-white/10 dark:bg-white/4 dark:text-white/60">
              This settings page is intentionally modular: profile, theme controls,
              notification checks, and API examples live in separate panels so the
              surface is easy to extend without reworking the shell.
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
