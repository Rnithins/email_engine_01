import type { ContactImportSummary } from '@platform/shared';
import { Link } from 'react-router-dom';
import { ProgressRing } from './progress-ring';
import { StatusPill } from '../status-pill';

export function BatchHistory({
  imports,
  liveProgress,
  onPause,
  onResume,
  onRetry,
  onExportFailedRows,
  isMutating,
}: {
  imports: ContactImportSummary[];
  liveProgress: Record<string, { percentage: number; status: string }>;
  onPause: (importId: string) => void;
  onResume: (importId: string) => void;
  onRetry: (importId: string) => void;
  onExportFailedRows: (importId: string) => void;
  isMutating: boolean;
}) {
  return (
    <div className="grid gap-4">
      {imports.map((record) => {
        const progress = getImportProgress(record, liveProgress);
        const canPause = record.status === 'QUEUED' || record.status === 'PROCESSING';
        const canResume = record.status === 'PAUSED';
        const canRetry =
          record.status === 'FAILED' ||
          record.status === 'PARTIAL_SUCCESS' ||
          record.status === 'CANCELED';
        const canExportFailedRows = (record.invalidRows ?? 0) > 0 || (record.duplicateRows ?? 0) > 0;

        return (
          <div
            key={record.id}
            className="rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5"
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="flex items-start gap-4">
                <ProgressRing value={progress.percentage} tone="sea" label="job" />
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-display text-xl font-semibold">{record.fileName}</p>
                    <StatusPill status={progress.status} />
                  </div>
                  <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">
                    Created {new Date(record.createdAt).toLocaleString()} | merge {record.mergeStrategy.replaceAll('_', ' ')}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <Stat label="Processed" value={record.processedRows} />
                    <Stat label="Imported" value={record.importedRows} />
                    <Stat label="Duplicates" value={record.duplicateRows} />
                    <Stat label="Invalid" value={record.invalidRows} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 xl:justify-end">
                {canPause ? (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onPause(record.id)}
                    className="rounded-2xl border border-amber-500/30 px-4 py-2 text-sm font-medium text-amber-600 disabled:opacity-50"
                  >
                    Pause
                  </button>
                ) : null}
                {canResume ? (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onResume(record.id)}
                    className="rounded-2xl border border-moss/30 px-4 py-2 text-sm font-medium text-moss disabled:opacity-50"
                  >
                    Resume
                  </button>
                ) : null}
                {canRetry ? (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onRetry(record.id)}
                    className="rounded-2xl bg-ink px-4 py-2 text-sm font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
                  >
                    Retry
                  </button>
                ) : null}
                {canExportFailedRows ? (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onExportFailedRows(record.id)}
                    className="rounded-2xl border border-black/10 px-4 py-2 text-sm font-medium disabled:opacity-50"
                  >
                    Export failed rows
                  </button>
                ) : null}
                {record.jobId ? (
                  <Link
                    to="/jobs"
                    className="rounded-2xl border border-black/10 px-4 py-2 text-sm font-medium"
                  >
                    Queue view
                  </Link>
                ) : null}
              </div>
            </div>

            {record.errors?.length ? (
              <div className="mt-4 grid gap-2">
                {record.errors.slice(0, 3).map((error) => (
                  <div
                    key={error.id}
                    className="rounded-2xl border border-black/10 px-4 py-3 text-sm dark:border-white/10"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">
                        Row {error.rowNumber}: {error.message}
                      </p>
                      <span className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">
                        {error.code}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}

      {!imports.length ? (
        <div className="rounded-[24px] border border-dashed border-black/10 px-4 py-16 text-center text-sm text-ash/70 dark:border-white/10 dark:text-mist/70">
          No imports were found for the selected filter.
        </div>
      ) : null}
    </div>
  );
}

function getImportProgress(
  record: ContactImportSummary,
  liveProgress: Record<string, { percentage: number; status: string }>,
) {
  const live = record.jobId ? liveProgress[record.jobId] : undefined;
  const computedPercentage =
    record.totalRows > 0 ? (record.processedRows / record.totalRows) * 100 : record.status === 'COMPLETED' ? 100 : 0;

  return {
    percentage: live?.percentage ?? computedPercentage,
    status: live?.status ?? record.status,
  };
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-black/10 px-3 py-3 dark:border-white/10">
      <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold">{value.toLocaleString()}</p>
    </div>
  );
}
