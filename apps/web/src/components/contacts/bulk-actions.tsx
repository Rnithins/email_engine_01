import type { TagSummary } from '@platform/shared';

export function BulkActions({
  selectedCount,
  selectedTagId,
  tags,
  isBusy,
  onTagChange,
  onApplyTag,
  onDelete,
  onRestore,
  onExport,
}: {
  selectedCount: number;
  selectedTagId: string;
  tags: TagSummary[];
  isBusy: boolean;
  onTagChange: (value: string) => void;
  onApplyTag: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onExport: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-[24px] border border-black/10 bg-black/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="min-w-0 grow xl:mr-2">
        <p className="text-xs uppercase tracking-[0.2em] text-copper">Bulk actions</p>
        <p className="text-sm text-ash/70 dark:text-mist/70">
          {selectedCount
            ? `${selectedCount} contact(s) selected`
            : 'Select contacts to mutate in place'}
        </p>
      </div>

      <select
        value={selectedTagId}
        onChange={(event) => onTagChange(event.target.value)}
        className="min-w-[180px] max-w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3 text-sm"
      >
        <option value="">Choose tag</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={!selectedCount || !selectedTagId || isBusy}
        onClick={onApplyTag}
        className="rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-mist disabled:opacity-50 dark:bg-copper dark:text-ink"
      >
        Apply tag
      </button>
      <button
        type="button"
        disabled={!selectedCount || isBusy}
        onClick={onDelete}
        className="rounded-2xl border border-red-500/30 px-4 py-3 text-sm font-medium text-red-500 disabled:opacity-50"
      >
        Delete selected
      </button>
      <button
        type="button"
        disabled={!selectedCount || isBusy}
        onClick={onRestore}
        className="rounded-2xl border border-moss/30 px-4 py-3 text-sm font-medium text-moss disabled:opacity-50"
      >
        Restore selected
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={onExport}
        className="rounded-2xl border border-black/10 px-4 py-3 text-sm font-medium disabled:opacity-50"
      >
        Export current view
      </button>
    </div>
  );
}
