import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { jobsApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';
import { DataTable } from '../components/tables/data-table';
import { useUiStore } from '../store/ui-store';

export function JobsPage() {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const progressMap = useUiStore((state) => state.jobProgress);
  const jobsQuery = useQuery({
    queryKey: ['jobs'],
    queryFn: async () => (await jobsApi.list({ page: 1, limit: 25 })).data,
  });
  const jobDetailQuery = useQuery({
    queryKey: ['job', selectedJobId],
    queryFn: async () => (await jobsApi.get(selectedJobId!)).data,
    enabled: Boolean(selectedJobId),
  });

  const rows = (jobsQuery.data?.items ?? []).map((job: any) => [
    <button
      key={`${job.id}-id`}
      type="button"
      onClick={() => setSelectedJobId(job.id)}
      className="font-medium text-sea"
    >
      {job.id.slice(0, 8)}...
    </button>,
    job.uploadedFile.fileName,
    <StatusPill key={`${job.id}-status`} status={job.status} />,
    `${job.processedRows}/${job.totalRows}`,
    `${progressMap[job.id]?.percentage ?? 0}%`,
  ]);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <Panel title="Job Monitoring" eyebrow="Processing Queue">
        <DataTable
          columns={['Job', 'File', 'Status', 'Rows', 'Live Progress']}
          rows={rows}
        />
      </Panel>

      <Panel title="Selected Job" eyebrow="Diagnostics">
        {jobDetailQuery.data ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
              <p className="text-sm text-ash/70 dark:text-mist/70">File</p>
              <p className="mt-1 font-medium">{jobDetailQuery.data.uploadedFile.fileName}</p>
            </div>
            <div className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
              <p className="text-sm text-ash/70 dark:text-mist/70">Counters</p>
              <p className="mt-1">
                {jobDetailQuery.data.successfulRows} successful / {jobDetailQuery.data.failedRows} failed
              </p>
            </div>
            <div className="space-y-3">
              {(jobDetailQuery.data.auditLogs ?? []).slice(0, 6).map((log: any) => (
                <div key={log.id} className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{log.action}</span>
                    <StatusPill status={log.level} />
                  </div>
                  <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">{log.message}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-ash/70 dark:text-mist/70">
            Select a job to inspect its counters, audit trail, and recovery context.
          </p>
        )}
      </Panel>
    </div>
  );
}
