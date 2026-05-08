import type { ContactsListResponse, TagSummary } from '@platform/shared';
import type { InfiniteData } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { contactsService, contactsQueryKeys } from '../../services/contacts.api';
import { useContactsStore } from '../../store/contacts-store';
import { useUiStore } from '../../store/ui-store';

function updateContactPages(
  data: InfiniteData<ContactsListResponse> | undefined,
  updater: (item: ContactsListResponse['items'][number]) => ContactsListResponse['items'][number],
) {
  if (!data) {
    return data;
  }

  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map(updater),
    })),
  };
}

function downloadCsvFile(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function useBulkActions({
  selectedTagId,
  availableTags,
}: {
  selectedTagId: string;
  availableTags: TagSummary[];
}) {
  const queryClient = useQueryClient();
  const notify = useUiStore((state) => state.notify);
  const search = useContactsStore((state) => state.search);
  const status = useContactsStore((state) => state.status);
  const tagId = useContactsStore((state) => state.tagId);
  const includeDeleted = useContactsStore((state) => state.includeDeleted);
  const selectedIds = useContactsStore((state) => state.selectedIds);
  const clearSelection = useContactsStore((state) => state.clearSelection);

  const selectedTag = availableTags.find((tag) => tag.id === selectedTagId);

  const assignTagsMutation = useMutation({
    mutationFn: async () => {
      if (!selectedIds.length || !selectedTagId) {
        throw new Error('Select at least one contact and one tag');
      }

      await contactsService.assignTags({
        contactIds: selectedIds,
        tagIds: [selectedTagId],
      });
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: contactsQueryKeys.lists() });

      const snapshots = queryClient.getQueriesData<InfiniteData<ContactsListResponse>>({
        queryKey: contactsQueryKeys.lists(),
      });

      if (selectedTag) {
        snapshots.forEach(([queryKey]) => {
          queryClient.setQueryData<InfiniteData<ContactsListResponse>>(
            queryKey,
            (current) =>
              updateContactPages(current, (contact) =>
                selectedIds.includes(contact.id) &&
                !contact.tags?.some((tag) => tag.id === selectedTag.id)
                  ? {
                      ...contact,
                      tags: [...(contact.tags ?? []), selectedTag],
                    }
                  : contact,
              ),
          );
        });
      }

      return { snapshots };
    },
    onError: (error, _variables, context) => {
      context?.snapshots.forEach(([queryKey, snapshot]) => {
        queryClient.setQueryData(queryKey, snapshot);
      });
      notify(
        'Tagging failed',
        error instanceof Error ? error.message : 'Request could not be completed.',
      );
    },
    onSuccess: async () => {
      notify('Tags assigned', 'Selected contacts were tagged successfully.');
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: contactsQueryKeys.lists() });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => contactsService.bulkDelete({ contactIds: selectedIds }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: contactsQueryKeys.lists() });
      const snapshots = queryClient.getQueriesData<InfiniteData<ContactsListResponse>>({
        queryKey: contactsQueryKeys.lists(),
      });

      snapshots.forEach(([queryKey]) => {
        queryClient.setQueryData<InfiniteData<ContactsListResponse>>(
          queryKey,
          (current) =>
            updateContactPages(current, (contact) =>
              selectedIds.includes(contact.id)
                ? {
                    ...contact,
                    status: 'DELETED',
                    deletedAt: new Date().toISOString(),
                  }
                : contact,
            ),
        );
      });

      return { snapshots };
    },
    onError: (_error, _variables, context) => {
      context?.snapshots.forEach(([queryKey, snapshot]) => {
        queryClient.setQueryData(queryKey, snapshot);
      });
      notify('Delete failed', 'Selected contacts could not be deleted.');
    },
    onSuccess: async () => {
      notify('Contacts deleted', 'Selected contacts were soft deleted.');
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: contactsQueryKeys.lists() });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async () => contactsService.bulkRestore({ contactIds: selectedIds }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: contactsQueryKeys.lists() });
      const snapshots = queryClient.getQueriesData<InfiniteData<ContactsListResponse>>({
        queryKey: contactsQueryKeys.lists(),
      });

      snapshots.forEach(([queryKey]) => {
        queryClient.setQueryData<InfiniteData<ContactsListResponse>>(
          queryKey,
          (current) =>
            updateContactPages(current, (contact) =>
              selectedIds.includes(contact.id)
                ? {
                    ...contact,
                    status: 'SUBSCRIBED',
                    deletedAt: null,
                  }
                : contact,
            ),
        );
      });

      return { snapshots };
    },
    onError: (_error, _variables, context) => {
      context?.snapshots.forEach(([queryKey, snapshot]) => {
        queryClient.setQueryData(queryKey, snapshot);
      });
      notify('Restore failed', 'Selected contacts could not be restored.');
    },
    onSuccess: async () => {
      notify('Contacts restored', 'Selected contacts were restored.');
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: contactsQueryKeys.lists() });
    },
  });

  const exportMutation = useMutation({
    mutationFn: async () =>
      contactsService.exportCsv({
        search: search || undefined,
        status: status || undefined,
        tagIds: tagId || undefined,
        includeDeleted,
      }),
    onSuccess: (content) => {
      downloadCsvFile(`contacts-export-${Date.now()}.csv`, content);
      notify('Export ready', 'Contacts CSV download has started.');
    },
    onError: () => {
      notify('Export failed', 'Contacts CSV could not be generated.');
    },
  });

  return {
    assignTagsMutation,
    deleteMutation,
    restoreMutation,
    exportMutation,
  };
}
