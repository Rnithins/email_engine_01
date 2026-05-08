import { useEffect, useState } from 'react';
import { BulkActions } from '../components/contacts/bulk-actions';
import { ContactDetailsDrawer } from '../components/contacts/contact-details-drawer';
import { ContactsFilters } from '../components/contacts/filters';
import { ContactsTable } from '../components/contacts/contacts-table';
import { QuotaBanner } from '../components/contacts/quota-banner';
import { SuppressionListCard } from '../components/contacts/suppression-list';
import { Panel } from '../components/panel';
import { useBulkActions } from '../hooks/contacts/useBulkActions';
import { useContacts } from '../hooks/contacts/useContacts';
import { useContactsStore } from '../store/contacts-store';

export function ContactsPage() {
  const [bulkTagId, setBulkTagId] = useState('');
  const search = useContactsStore((state) => state.search);
  const status = useContactsStore((state) => state.status);
  const tagId = useContactsStore((state) => state.tagId);
  const includeDeleted = useContactsStore((state) => state.includeDeleted);
  const selectedIds = useContactsStore((state) => state.selectedIds);
  const activeContactId = useContactsStore((state) => state.activeContactId);
  const setSearch = useContactsStore((state) => state.setSearch);
  const setStatus = useContactsStore((state) => state.setStatus);
  const setTagId = useContactsStore((state) => state.setTagId);
  const setIncludeDeleted = useContactsStore((state) => state.setIncludeDeleted);
  const toggleSelectedId = useContactsStore((state) => state.toggleSelectedId);
  const setSelectedIds = useContactsStore((state) => state.setSelectedIds);
  const clearSelection = useContactsStore((state) => state.clearSelection);
  const resetFilters = useContactsStore((state) => state.resetFilters);
  const openContactDrawer = useContactsStore((state) => state.openContactDrawer);
  const closeContactDrawer = useContactsStore((state) => state.closeContactDrawer);

  const { contacts, total, loadedCount, hasActiveFilters, tags, contactsQuery } = useContacts();
  const {
    assignTagsMutation,
    deleteMutation,
    restoreMutation,
    exportMutation,
  } = useBulkActions({
    selectedTagId: bulkTagId,
    availableTags: tags,
  });

  useEffect(() => {
    clearSelection();
  }, [clearSelection, includeDeleted, search, status, tagId]);

  const activeFiltersCount = [search, status, tagId, includeDeleted ? 'deleted' : '']
    .filter(Boolean)
    .length;
  const isBulkMutating =
    assignTagsMutation.isPending ||
    deleteMutation.isPending ||
    restoreMutation.isPending ||
    exportMutation.isPending;

  return (
    <div className="min-w-0 space-y-6">
      <QuotaBanner
        total={total}
        loaded={loadedCount}
        selected={selectedIds.length}
        activeFilters={activeFiltersCount}
      />

      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1.7fr)_320px]">
        <Panel title="Contacts Engine" eyebrow="Search, segment, tag, and govern">
          <div className="space-y-4">
            <ContactsFilters
              search={search}
              status={status}
              tagId={tagId}
              includeDeleted={includeDeleted}
              tags={tags}
              onSearchChange={setSearch}
              onStatusChange={setStatus}
              onTagChange={setTagId}
              onIncludeDeletedChange={setIncludeDeleted}
              onReset={resetFilters}
            />

            <BulkActions
              selectedCount={selectedIds.length}
              selectedTagId={bulkTagId}
              tags={tags}
              isBusy={isBulkMutating}
              onTagChange={setBulkTagId}
              onApplyTag={() => assignTagsMutation.mutate()}
              onDelete={() => deleteMutation.mutate()}
              onRestore={() => restoreMutation.mutate()}
              onExport={() => exportMutation.mutate()}
            />

            <ContactsTable
              contacts={contacts}
              selectedIds={selectedIds}
              isLoading={contactsQuery.isLoading}
              isFetchingNextPage={contactsQuery.isFetchingNextPage}
              hasNextPage={Boolean(contactsQuery.hasNextPage)}
              onToggleSelected={toggleSelectedId}
              onSetSelectedIds={setSelectedIds}
              onOpenContact={openContactDrawer}
              onLoadMore={() => void contactsQuery.fetchNextPage()}
            />
          </div>
        </Panel>

        <div className="space-y-6">
          <SuppressionListCard />

          <Panel title="Dataset Posture" eyebrow="Scalability notes">
            <div className="space-y-3 text-sm text-ash/75 dark:text-mist/70">
              <p>
                The contacts grid now uses infinite React Query pages with a virtualized row window,
                so large workspaces do not mount every rendered cell at once.
              </p>
              <p>
                Filter state is centralized in Zustand, which keeps the page stable while mutation
                flows optimistically patch cached pages before background invalidation completes.
              </p>
              <p>
                {hasActiveFilters
                  ? 'A narrowed dataset is active. Export and bulk actions are scoped to the current filter state.'
                  : 'The default population is active. Scrolling will continue to append additional cached pages.'}
              </p>
            </div>
          </Panel>
        </div>
      </div>

      <ContactDetailsDrawer contactId={activeContactId} onClose={closeContactDrawer} />
    </div>
  );
}
