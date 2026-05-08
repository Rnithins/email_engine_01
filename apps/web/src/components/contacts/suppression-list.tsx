import type { SuppressionEntrySummary } from '@platform/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { suppressionApi } from '../../api/client';
import { Panel } from '../panel';

export function SuppressionListCard() {
  const suppressionQuery = useQuery({
    queryKey: ['suppression-list'],
    queryFn: async () => (await suppressionApi.list()).data as SuppressionEntrySummary[],
    staleTime: 60_000,
  });

  const entries = suppressionQuery.data ?? [];

  return (
    <Panel title="Suppression Guardrail" eyebrow="Compliance console">
      <div className="space-y-4">
        <div className="rounded-2xl border border-black/10 bg-black/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs uppercase tracking-[0.2em] text-copper">Active rules</p>
          <p className="mt-2 font-display text-3xl font-semibold">{entries.length}</p>
          <p className="mt-1 text-sm text-ash/70 dark:text-mist/70">
            Workspace and global suppressions remain enforceable during imports and contact updates.
          </p>
        </div>

        <div className="space-y-3">
          {entries.slice(0, 4).map((entry) => (
            <div key={entry.id} className="rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10">
              <p className="font-medium">{entry.email}</p>
              <p className="text-xs text-ash/70 dark:text-mist/70">
                {entry.reason} | {new Date(entry.createdAt).toLocaleString()}
              </p>
            </div>
          ))}

          {!entries.length ? (
            <p className="rounded-2xl border border-dashed border-black/10 px-4 py-8 text-center text-sm text-ash/70 dark:border-white/10 dark:text-mist/70">
              No suppression entries were found for this workspace.
            </p>
          ) : null}
        </div>

        <Link
          to="/suppression"
          className="inline-flex rounded-2xl border border-black/10 px-4 py-3 text-sm font-medium hover:bg-black/[0.03] dark:border-white/10 dark:hover:bg-white/[0.03]"
        >
          Open suppression console
        </Link>
      </div>
    </Panel>
  );
}
