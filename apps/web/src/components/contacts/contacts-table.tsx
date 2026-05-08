import type { ContactSummary } from '@platform/shared';
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../status-pill';

const GRID_TEMPLATE =
  '56px minmax(220px,2fr) minmax(140px,1fr) minmax(140px,0.9fr) 132px minmax(160px,1fr) 156px 88px';
const ROW_HEIGHT = 72;
const VIEWPORT_HEIGHT = 560;
const OVERSCAN = 6;

export function ContactsTable({
  contacts,
  selectedIds,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  onToggleSelected,
  onSetSelectedIds,
  onOpenContact,
  onLoadMore,
}: {
  contacts: ContactSummary[];
  selectedIds: string[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  onToggleSelected: (contactId: string) => void;
  onSetSelectedIds: (contactIds: string[]) => void;
  onOpenContact: (contactId: string) => void;
  onLoadMore: () => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [scrollTop, setScrollTop] = useState(0);
  const loadedIds = useMemo(() => contacts.map((contact) => contact.id), [contacts]);
  const allLoadedSelected =
    Boolean(loadedIds.length) && loadedIds.every((contactId) => selectedIds.includes(contactId));

  const columns = useMemo<ColumnDef<ContactSummary>[]>(
    () => [
      {
        id: 'select',
        header: () => (
          <input
            type="checkbox"
            checked={allLoadedSelected}
            onChange={(event) =>
              onSetSelectedIds(
                event.target.checked
                  ? Array.from(new Set([...selectedIds, ...loadedIds]))
                  : selectedIds.filter((contactId) => !loadedIds.includes(contactId)),
              )
            }
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedIds.includes(row.original.id)}
            onChange={() => onToggleSelected(row.original.id)}
          />
        ),
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link to={`/contacts/${row.original.id}`} className="font-medium text-sea hover:underline">
              {row.original.email}
            </Link>
            <p className="truncate text-xs text-ash/60 dark:text-mist/60">
              {row.original.externalId || 'No external ID'}
            </p>
          </div>
        ),
      },
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) =>
          `${row.original.firstName ?? ''} ${row.original.lastName ?? ''}`.trim() || '--',
      },
      {
        accessorKey: 'company',
        header: 'Company',
        cell: ({ row }) => row.original.company || '--',
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusPill status={row.original.status} />,
      },
      {
        id: 'tags',
        header: 'Tags',
        cell: ({ row }) => (
          <div className="truncate text-sm">
            {row.original.tags?.length
              ? row.original.tags.map((tag) => tag.name).join(', ')
              : '--'}
          </div>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
      },
      {
        id: 'actions',
        header: 'Peek',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => onOpenContact(row.original.id)}
            className="rounded-full border border-black/10 px-3 py-2 text-xs font-medium dark:border-white/10"
          >
            Open
          </button>
        ),
      },
    ],
    [allLoadedSelected, loadedIds, onOpenContact, onSetSelectedIds, onToggleSelected, selectedIds],
  );

  const table = useReactTable({
    data: contacts,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const rows = table.getRowModel().rows;
  const totalHeight = rows.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(
    rows.length,
    Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN,
  );
  const visibleRows = rows.slice(startIndex, endIndex);

  return (
    <div className="overflow-hidden rounded-[24px] border border-white/40 dark:border-white/10">
      <div className="overflow-x-auto">
        <div className="min-w-[1080px]">
          <div
            className="grid items-center gap-3 border-b border-black/5 bg-black/[0.03] px-4 py-3 text-xs uppercase tracking-[0.2em] text-ash/60 dark:border-white/10 dark:bg-white/[0.03] dark:text-mist/60"
            style={{ gridTemplateColumns: GRID_TEMPLATE }}
          >
            {table.getHeaderGroups()[0]?.headers.map((header) => (
              <button
                key={header.id}
                type="button"
                onClick={header.column.getToggleSortingHandler()}
                className="inline-flex min-w-0 items-center gap-2 text-left"
              >
                {flexRender(header.column.columnDef.header, header.getContext())}
                {header.column.getIsSorted() === 'asc'
                  ? '^'
                  : header.column.getIsSorted() === 'desc'
                    ? 'v'
                    : ''}
              </button>
            ))}
          </div>

          <div
            className="overflow-y-auto"
            style={{ height: VIEWPORT_HEIGHT }}
            onScroll={(event) => {
              const nextScrollTop = event.currentTarget.scrollTop;
              setScrollTop(nextScrollTop);

              const distanceFromBottom =
                event.currentTarget.scrollHeight -
                nextScrollTop -
                event.currentTarget.clientHeight;

              if (distanceFromBottom < ROW_HEIGHT * 4 && hasNextPage && !isFetchingNextPage) {
                onLoadMore();
              }
            }}
          >
            {!rows.length ? (
              <div className="px-4 py-16 text-center text-sm text-ash/70 dark:text-mist/70">
                {isLoading ? 'Loading contacts...' : 'No contacts match the current filter set.'}
              </div>
            ) : (
              <div className="relative" style={{ height: totalHeight }}>
                {visibleRows.map((row, index) => (
                  <motion.div
                    key={row.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.01 }}
                    className="absolute left-0 right-0 border-b border-black/5 px-4 py-3 text-sm dark:border-white/10"
                    style={{
                      top: (startIndex + index) * ROW_HEIGHT,
                      height: ROW_HEIGHT,
                    }}
                  >
                    <div
                      className="grid items-center gap-3"
                      style={{ gridTemplateColumns: GRID_TEMPLATE }}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <div key={cell.id} className="min-w-0 truncate">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {isFetchingNextPage ? (
              <div className="border-t border-black/5 px-4 py-3 text-sm text-ash/70 dark:border-white/10 dark:text-mist/70">
                Loading more contacts...
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
