import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent } from 'react';
import { tagsApi } from '../api/client';
import { Panel } from '../components/panel';

export function TagsPage() {
  const queryClient = useQueryClient();
  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: async () => (await tagsApi.list()).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['tags'] });
  const createMutation = useMutation({
    mutationFn: (payload: { name: string; color?: string }) => tagsApi.create(payload),
    onSuccess: refresh,
  });
  const removeMutation = useMutation({
    mutationFn: (id: string) => tagsApi.remove(id),
    onSuccess: refresh,
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createMutation.mutate({
      name: String(form.get('name') || ''),
      color: String(form.get('color') || '') || undefined,
    });
    event.currentTarget.reset();
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <Panel title="Create Tag" eyebrow="Taxonomy">
        <form className="space-y-4" onSubmit={onSubmit}>
          <input
            name="name"
            required
            placeholder="Tag name"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <input
            name="color"
            type="color"
            defaultValue="#d07b37"
            className="h-12 w-full rounded-2xl border border-black/10 bg-transparent px-2 py-2"
          />
          <button
            type="submit"
            className="w-full rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-mist dark:bg-copper dark:text-ink"
          >
            Save tag
          </button>
        </form>
      </Panel>

      <Panel title="Tag Library" eyebrow="Contact metadata">
        <div className="grid gap-3">
          {(tagsQuery.data ?? []).map(
            (tag: { id: string; name: string; color?: string; contactsCount?: number }) => (
              <div
                key={tag.id}
                className="flex items-center justify-between rounded-2xl border border-black/10 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: tag.color ?? '#d07b37' }}
                  />
                  <div>
                    <p className="font-medium">{tag.name}</p>
                    <p className="text-xs text-ash/70 dark:text-mist/70">
                      {tag.contactsCount ?? 0} contacts
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeMutation.mutate(tag.id)}
                  className="rounded-full border border-red-500/30 px-3 py-1 text-xs text-red-500"
                >
                  Delete
                </button>
              </div>
            ),
          )}
        </div>
      </Panel>
    </div>
  );
}
