import { useQuery } from '@tanstack/react-query';
import { emailApi, jobsApi } from '../api/client';
import { Panel } from '../components/panel';

export function AnalyticsPage() {
  const jobsQuery = useQuery({
    queryKey: ['analytics-jobs'],
    queryFn: async () => (await jobsApi.summary()).data,
  });
  const emailQuery = useQuery({
    queryKey: ['analytics-email'],
    queryFn: async () => (await emailApi.analytics()).data,
  });

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Job Analytics" eyebrow="Pipeline">
        <div className="space-y-4">
          {(jobsQuery.data?.jobsByStatus ?? []).map((entry: any) => (
            <div key={entry.status} className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="font-medium">{entry.status}</span>
                <span className="font-display text-2xl">{entry._count._all}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Email Analytics" eyebrow="Delivery">
        <div className="space-y-4">
          {(emailQuery.data?.logs ?? []).map((entry: any) => (
            <div key={entry.status} className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="font-medium">{entry.status}</span>
                <span className="font-display text-2xl">{entry._count._all}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
