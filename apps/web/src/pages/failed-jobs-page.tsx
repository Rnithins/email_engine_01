import { useQuery } from '@tanstack/react-query';
import { jobsApi } from '../api/client';
import { Panel } from '../components/panel';
import { DataTable } from '../components/tables/data-table';

export function FailedJobsPage() {
  const failedJobsQuery = useQuery({
    queryKey: ['failed-jobs'],
    queryFn: async () => (await jobsApi.failed({ page: 1, limit: 25 })).data,
  });

  return (
    <Panel title="Failed Jobs" eyebrow="Retry Surface">
      <DataTable
        columns={['Queue', 'Bull Job', 'Attempts', 'Reason']}
        rows={(failedJobsQuery.data ?? []).map((item: any) => [
          item.queueName,
          item.bullJobId,
          item.attemptCount,
          item.reason,
        ])}
      />
    </Panel>
  );
}
