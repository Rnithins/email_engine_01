import { useMutation, useQuery } from '@tanstack/react-query';
import { jobsApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';
import { DataTable } from '../components/tables/data-table';
import { useUiStore } from '../store/ui-store';

export function DlqPage() {
  const notify = useUiStore((state) => state.notify);
  const deadLettersQuery = useQuery({
    queryKey: ['dead-letters'],
    queryFn: async () => (await jobsApi.deadLetters({ page: 1, limit: 25 })).data,
  });
  const recoverMutation = useMutation({
    mutationFn: jobsApi.recoverDeadLetter,
    onSuccess: () => notify('DLQ recovery triggered', 'The dead-letter item was requeued.'),
  });

  return (
    <Panel title="Dead Letter Recovery" eyebrow="Poison Message Handling">
      <DataTable
        columns={['Queue', 'Bull Job', 'Status', 'Reason', 'Action']}
        rows={(deadLettersQuery.data ?? []).map((item: any) => [
          item.queueName,
          item.bullJobId,
          <StatusPill key={`${item.id}-status`} status={item.status} />,
          item.reason,
          <button
            key={`${item.id}-action`}
            type="button"
            onClick={() => recoverMutation.mutate(item.id)}
            className="rounded-full bg-ink px-3 py-2 text-xs font-medium text-mist dark:bg-copper dark:text-ink"
          >
            Requeue
          </button>,
        ])}
      />
    </Panel>
  );
}
