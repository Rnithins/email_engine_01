import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ContactImportSummary, ImportStatus } from '@platform/shared';
import { useState } from 'react';
import { BatchHistory } from '../components/contacts/batch-history';
import { Panel } from '../components/panel';
import { useImportJob } from '../hooks/contacts/useImportJob';
import {
  ACTIVE_IMPORT_STATUSES,
  importsQueryKeys,
  importsService,
} from '../services/imports.api';
import { useUiStore } from '../store/ui-store';

function downloadCsv(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportsPage() {
  const [status, setStatus] = useState<ImportStatus | ''>('');
  const queryClient = useQueryClient();
  const notify = useUiStore((state) => state.notify);

  const importsQuery = useQuery({
    queryKey: importsQueryKeys.list({ page: 1, limit: 20, status: status || undefined }),
    queryFn: () => importsService.list({ page: 1, limit: 20, status: status || undefined }),
    refetchInterval: (query) =>
      query.state.data?.items?.some((record) => ACTIVE_IMPORT_STATUSES.includes(record.status))
        ? 2500
        : false,
    staleTime: 5_000,
  });

  const imports = (importsQuery.data?.items ?? []) as ContactImportSummary[];
  const liveProgress = useImportJob(imports.map((record) => record.jobId));

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: importsQueryKeys.all });
  };

  const pauseMutation = useMutation({
    mutationFn: (importId: string) => importsService.pause(importId),
    onSuccess: refresh,
    onError: () => notify('Pause failed', 'The import could not be paused.'),
  });

  const resumeMutation = useMutation({
    mutationFn: (importId: string) => importsService.resume(importId),
    onSuccess: refresh,
    onError: () => notify('Resume failed', 'The import could not be resumed.'),
  });

  const retryMutation = useMutation({
    mutationFn: (importId: string) => importsService.retry(importId),
    onSuccess: async () => {
      notify('Retry queued', 'The import was reset and re-queued for processing.');
      await refresh();
    },
    onError: (error) =>
      notify(
        'Retry failed',
        error instanceof Error ? error.message : 'The import could not be retried.',
      ),
  });

  const exportFailedRowsMutation = useMutation({
    mutationFn: async (importId: string) => ({
      importId,
      content: await importsService.exportFailedRows(importId),
    }),
    onSuccess: ({ importId, content }) => {
      downloadCsv(`import-${importId}-failed-rows.csv`, content);
      notify('Export ready', 'The failed-row CSV is ready for download.');
    },
    onError: () =>
      notify('Export failed', 'Failed rows could not be exported for this import.'),
  });

  const isMutating =
    pauseMutation.isPending ||
    resumeMutation.isPending ||
    retryMutation.isPending ||
    exportFailedRowsMutation.isPending;

  return (
    <Panel title="Import History" eyebrow="Upload and ingestion telemetry">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-sm text-ash/70 dark:text-mist/70">
            Live import cards subscribe to active BullMQ jobs over WebSockets, then fall back to
            short-interval polling only while a batch is still moving.
          </p>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ImportStatus | '')}
            className="rounded-2xl border border-black/10 bg-transparent px-4 py-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="QUEUED">Queued</option>
            <option value="PROCESSING">Processing</option>
            <option value="PAUSED">Paused</option>
            <option value="COMPLETED">Completed</option>
            <option value="PARTIAL_SUCCESS">Partial success</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELED">Canceled</option>
          </select>
        </div>

        <BatchHistory
          imports={imports}
          liveProgress={liveProgress}
          onPause={(importId) => pauseMutation.mutate(importId)}
          onResume={(importId) => resumeMutation.mutate(importId)}
          onRetry={(importId) => retryMutation.mutate(importId)}
          onExportFailedRows={(importId) => exportFailedRowsMutation.mutate(importId)}
          isMutating={isMutating || importsQuery.isLoading}
        />
      </div>
    </Panel>
  );
}
