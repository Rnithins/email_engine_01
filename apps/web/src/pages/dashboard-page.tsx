import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Activity, Mail, UploadCloud, Users } from 'lucide-react';
import { emailApi, jobsApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatCard } from '../components/stat-card';
import { StatusPill } from '../components/status-pill';
import { GlassCard } from '../components/ui/glass-card';

export function DashboardPage() {
  const summaryQuery = useQuery({
    queryKey: ['jobs-summary'],
    queryFn: async () => (await jobsApi.summary()).data,
  });
  const campaignsQuery = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await emailApi.campaigns()).data,
  });

  const jobsByStatus = summaryQuery.data?.jobsByStatus ?? [];
  const totalImports = jobsByStatus.reduce(
    (acc: number, item: { _count: { _all: number } }) => acc + item._count._all,
    0,
  );
  const heroStats = [
    {
      label: 'Contacts',
      value: summaryQuery.data?.totalContacts ?? '--',
      hint: 'Deduplicated records ready for orchestration',
    },
    {
      label: 'Campaigns',
      value: summaryQuery.data?.totalEmailJobs ?? '--',
      hint: 'Queued and historical delivery workloads',
    },
    {
      label: 'Open DLQ',
      value: summaryQuery.data?.openDeadLetters ?? '--',
      hint: 'Recovery tasks awaiting operator review',
    },
  ];

  return (
    <div className="space-y-6">
      <GlassCard intense className="overflow-hidden p-6 md:p-8">
        <div className="grid gap-6 xl:grid-cols-[1.35fr_minmax(0,0.95fr)]">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-sea">
              Premium Dashboard
            </p>
            <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold tracking-[-0.05em] text-ink dark:text-white md:text-5xl">
              A minimal operations cockpit for imports, contacts, and campaign health.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-ash/72 dark:text-white/64">
              This view pulls live queue summaries from the API, keeps the layout
              compact on laptops, and uses glass panels instead of heavy enterprise chrome.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {heroStats.map((item, index) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: index * 0.08, ease: 'easeOut' }}
                  className="rounded-[24px] border border-white/70 bg-white/74 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.10)] dark:border-white/10 dark:bg-white/6"
                >
                  <p className="text-xs uppercase tracking-[0.24em] text-ash/52 dark:text-white/48">
                    {item.label}
                  </p>
                  <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.05em]">
                    {item.value}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-ash/68 dark:text-white/58">
                    {item.hint}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-[28px] bg-slate-950 p-5 text-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]">
              <p className="text-xs uppercase tracking-[0.28em] text-white/48">API Sync</p>
              <p className="mt-4 font-display text-4xl font-semibold tracking-[-0.05em]">
                {summaryQuery.isPending ? '...' : totalImports}
              </p>
              <p className="mt-3 text-sm leading-6 text-white/68">
                Total tracked import jobs fetched from the live backend summary endpoint.
              </p>
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/72 p-5 dark:border-white/10 dark:bg-white/6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.28em] text-ash/52 dark:text-white/48">
                    Runtime Mood
                  </p>
                  <p className="mt-3 text-xl font-semibold">
                    {summaryQuery.isPending ? 'Loading live metrics' : 'Realtime data connected'}
                  </p>
                </div>
                <div className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.75)]" />
              </div>
              <div className="mt-5 space-y-3">
                {jobsByStatus.slice(0, 3).map((item: { status: string; _count: { _all: number } }) => (
                  <div key={item.status}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span>{item.status}</span>
                      <span>{item._count._all}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#5f93ff,#95b8ff)]"
                        style={{
                          width: `${Math.max(14, Math.min(100, item._count._all * 12))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Contacts"
          value={summaryQuery.data?.totalContacts ?? '--'}
          hint="Deduplicated contact records in persistent storage"
          icon={Users}
        />
        <StatCard
          title="Campaigns"
          value={summaryQuery.data?.totalEmailJobs ?? '--'}
          hint="Scheduled and historical email automation jobs"
          icon={Mail}
        />
        <StatCard
          title="Open DLQ"
          value={summaryQuery.data?.openDeadLetters ?? '--'}
          hint="Poison messages awaiting operator recovery"
          icon={Activity}
        />
        <StatCard
          title="Imports"
          value={totalImports}
          hint="Processing jobs tracked from upload to completion"
          icon={UploadCloud}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Processing Status" eyebrow="Queue Overview">
          <div className="space-y-4">
            {jobsByStatus.map((item: { status: string; _count: { _all: number } }) => (
              <div
                key={item.status}
                className="flex items-center justify-between rounded-[22px] border border-white/60 bg-white/62 px-4 py-3 dark:border-white/10 dark:bg-white/6"
              >
                <div className="flex items-center gap-3">
                  <StatusPill status={item.status} />
                  <span className="text-sm text-ash/70 dark:text-mist/70">
                    Pipeline jobs currently marked {item.status.toLowerCase()}
                  </span>
                </div>
                <span className="font-display text-2xl">{item._count._all}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recent Campaigns" eyebrow="Email Engine">
          <div className="space-y-4">
            {(campaignsQuery.data ?? []).slice(0, 5).map((campaign: any) => (
              <div
                key={campaign.id}
                className="rounded-[22px] border border-white/60 bg-white/62 p-4 dark:border-white/10 dark:bg-white/6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{campaign.template?.name ?? 'Untitled template'}</p>
                    <p className="text-sm text-ash/70 dark:text-mist/70">
                      {campaign.sentCount} sent / {campaign.failedCount} failed
                    </p>
                  </div>
                  <StatusPill status={campaign.status} />
                </div>
              </div>
            ))}

            {!campaignsQuery.isPending && !(campaignsQuery.data ?? []).length ? (
              <div className="rounded-[22px] border border-dashed border-white/70 bg-white/56 p-4 text-sm text-ash/70 dark:border-white/10 dark:bg-white/4 dark:text-mist/68">
                No campaign history yet. Create a template and launch a send to populate this feed.
              </div>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
