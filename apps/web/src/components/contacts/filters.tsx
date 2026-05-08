import type { ContactStatus, TagSummary } from '@platform/shared';

export function ContactsFilters({
  search,
  status,
  tagId,
  includeDeleted,
  tags,
  onSearchChange,
  onStatusChange,
  onTagChange,
  onIncludeDeletedChange,
  onReset,
}: {
  search: string;
  status: string;
  tagId: string;
  includeDeleted: boolean;
  tags: TagSummary[];
  onSearchChange: (value: string) => void;
  onStatusChange: (value: ContactStatus | '') => void;
  onTagChange: (value: string) => void;
  onIncludeDeletedChange: (value: boolean) => void;
  onReset: () => void;
}) {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1.5fr)_minmax(200px,0.9fr)_minmax(200px,0.9fr)_auto]">
      <input
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search email, company, name, or external ID"
        className="min-w-0 rounded-2xl border border-black/10 bg-transparent px-4 py-3"
      />
      <select
        value={status}
        onChange={(event) => onStatusChange(event.target.value as ContactStatus | '')}
        className="min-w-0 rounded-2xl border border-black/10 bg-transparent px-4 py-3"
      >
        <option value="">All statuses</option>
        <option value="SUBSCRIBED">Subscribed</option>
        <option value="UNSUBSCRIBED">Unsubscribed</option>
        <option value="BOUNCED">Bounced</option>
        <option value="COMPLAINED">Complained</option>
        <option value="PENDING">Pending</option>
        <option value="DELETED">Deleted</option>
      </select>
      <select
        value={tagId}
        onChange={(event) => onTagChange(event.target.value)}
        className="min-w-0 rounded-2xl border border-black/10 bg-transparent px-4 py-3"
      >
        <option value="">All tags</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onReset}
        className="rounded-2xl border border-black/10 px-4 py-3 text-sm font-medium lg:col-span-2 2xl:col-span-1"
      >
        Reset filters
      </button>

      <label className="col-span-full flex items-center gap-3 rounded-2xl border border-black/10 px-4 py-3 text-sm">
        <input
          type="checkbox"
          checked={includeDeleted}
          onChange={(event) => onIncludeDeletedChange(event.target.checked)}
          className="h-4 w-4"
        />
        Include soft-deleted contacts in search and export views
      </label>
    </div>
  );
}
