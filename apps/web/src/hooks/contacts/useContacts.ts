import type { TagSummary } from '@platform/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { tagsApi } from '../../api/client';
import { useDebouncedValue } from '../use-debounced-value';
import { contactsService, contactsQueryKeys } from '../../services/contacts.api';
import { useContactsStore } from '../../store/contacts-store';

const PAGE_SIZE = 50;

export function useContacts() {
  const search = useContactsStore((state) => state.search);
  const status = useContactsStore((state) => state.status);
  const tagId = useContactsStore((state) => state.tagId);
  const includeDeleted = useContactsStore((state) => state.includeDeleted);
  const debouncedSearch = useDebouncedValue(search, 350);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: status || undefined,
      tagIds: tagId || undefined,
      includeDeleted,
      limit: PAGE_SIZE,
    }),
    [debouncedSearch, includeDeleted, status, tagId],
  );

  const contactsQuery = useInfiniteQuery({
    queryKey: contactsQueryKeys.list(filters),
    queryFn: ({ pageParam }) =>
      contactsService.list({
        ...filters,
        page: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const hasMore =
        lastPage.pagination.page * lastPage.pagination.limit < lastPage.pagination.total;
      return hasMore ? lastPage.pagination.page + 1 : undefined;
    },
    staleTime: 15_000,
    gcTime: 5 * 60_000,
  });

  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: async () => (await tagsApi.list()).data as TagSummary[],
    staleTime: 60_000,
  });

  const contacts = useMemo(
    () => contactsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [contactsQuery.data],
  );

  const total = contactsQuery.data?.pages[0]?.pagination.total ?? 0;
  const hasActiveFilters = Boolean(search || status || tagId || includeDeleted);

  return {
    contacts,
    total,
    loadedCount: contacts.length,
    hasActiveFilters,
    filters,
    tags: tagsQuery.data ?? [],
    tagsQuery,
    contactsQuery,
  };
}
