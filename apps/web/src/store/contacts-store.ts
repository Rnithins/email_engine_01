import type { ContactStatus } from '@platform/shared';
import { create } from 'zustand';

interface ContactsState {
  search: string;
  status: ContactStatus | '';
  tagId: string;
  includeDeleted: boolean;
  selectedIds: string[];
  activeContactId: string | null;
  setSearch: (value: string) => void;
  setStatus: (value: ContactStatus | '') => void;
  setTagId: (value: string) => void;
  setIncludeDeleted: (value: boolean) => void;
  toggleSelectedId: (contactId: string) => void;
  setSelectedIds: (contactIds: string[]) => void;
  clearSelection: () => void;
  openContactDrawer: (contactId: string) => void;
  closeContactDrawer: () => void;
  resetFilters: () => void;
}

const initialFilters: Pick<
  ContactsState,
  'search' | 'status' | 'tagId' | 'includeDeleted'
> = {
  search: '',
  status: '',
  tagId: '',
  includeDeleted: false,
};

export const useContactsStore = create<ContactsState>((set) => ({
  ...initialFilters,
  selectedIds: [],
  activeContactId: null,
  setSearch: (value) => set({ search: value }),
  setStatus: (value) => set({ status: value }),
  setTagId: (value) => set({ tagId: value }),
  setIncludeDeleted: (value) => set({ includeDeleted: value }),
  toggleSelectedId: (contactId) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(contactId)
        ? state.selectedIds.filter((id) => id !== contactId)
        : [...state.selectedIds, contactId],
    })),
  setSelectedIds: (contactIds) => set({ selectedIds: contactIds }),
  clearSelection: () => set({ selectedIds: [] }),
  openContactDrawer: (contactId) => set({ activeContactId: contactId }),
  closeContactDrawer: () => set({ activeContactId: null }),
  resetFilters: () =>
    set({
      ...initialFilters,
      selectedIds: [],
    }),
}));
