import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent } from 'react';
import { suppressionApi } from '../api/client';
import { Panel } from '../components/panel';

export function SuppressionPage() {
  const queryClient = useQueryClient();
  const suppressionQuery = useQuery({
    queryKey: ['suppression-list'],
    queryFn: async () => (await suppressionApi.list()).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['suppression-list'] });
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => suppressionApi.create(payload),
    onSuccess: refresh,
  });
  const removeMutation = useMutation({
    mutationFn: (id: string) => suppressionApi.remove(id),
    onSuccess: refresh,
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createMutation.mutate({
      email: String(form.get('email') || ''),
      reason: String(form.get('reason') || 'MANUAL'),
      scope: String(form.get('scope') || 'WORKSPACE'),
      note: String(form.get('note') || '') || undefined,
    });
    event.currentTarget.reset();
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <Panel title="Add Suppression" eyebrow="CAN-SPAM enforcement">
        <form className="space-y-4" onSubmit={onSubmit}>
          <input
            name="email"
            type="email"
            required
            placeholder="suppressed@example.com"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <select
            name="reason"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          >
            <option value="MANUAL">Manual</option>
            <option value="UNSUBSCRIBE">Unsubscribe</option>
            <option value="BOUNCE">Bounce</option>
            <option value="COMPLAINT">Complaint</option>
          </select>
          <select
            name="scope"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          >
            <option value="WORKSPACE">Workspace</option>
            <option value="GLOBAL">Global</option>
          </select>
          <textarea
            name="note"
            placeholder="Optional note"
            className="min-h-24 w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <button
            type="submit"
            className="w-full rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-mist dark:bg-copper dark:text-ink"
          >
            Save suppression
          </button>
        </form>
      </Panel>

      <Panel title="Suppression List" eyebrow="Global and workspace rules">
        <div className="grid gap-3">
          {(suppressionQuery.data ?? []).map(
            (entry: {
              id: string;
              email: string;
              reason: string;
              scope: string;
              createdAt: string;
            }) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-2xl border border-black/10 px-4 py-3"
              >
                <div>
                  <p className="font-medium">{entry.email}</p>
                  <p className="text-xs text-ash/70 dark:text-mist/70">
                    {entry.reason} | {entry.scope} |{' '}
                    {new Date(entry.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeMutation.mutate(entry.id)}
                  className="rounded-full border border-red-500/30 px-3 py-1 text-xs text-red-500"
                >
                  Remove
                </button>
              </div>
            ),
          )}
        </div>
      </Panel>
    </div>
  );
}
