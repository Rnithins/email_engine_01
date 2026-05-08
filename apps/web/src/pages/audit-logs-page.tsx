import { useQuery } from '@tanstack/react-query';
import { auditApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';
import { DataTable } from '../components/tables/data-table';

export function AuditLogsPage() {
  const logsQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await auditApi.list({ page: 1, limit: 50 })).data,
  });

  return (
    <Panel title="Audit Logs" eyebrow="Forensics">
      <DataTable
        columns={['Level', 'Action', 'Message', 'Time']}
        rows={(logsQuery.data ?? []).map((log: any) => [
          <StatusPill key={`${log.id}-level`} status={log.level} />,
          log.action,
          log.message,
          new Date(log.createdAt).toLocaleString(),
        ])}
      />
    </Panel>
  );
}
