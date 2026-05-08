import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { segmentsApi, tagsApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';

function buildDefinition(status: string, domain: string, tagId: string) {
  const rules = [];

  if (status) {
    rules.push({ field: 'status', value: status });
  }

  if (domain) {
    rules.push({ field: 'emailDomain', value: domain });
  }

  if (tagId) {
    rules.push({ field: 'tagIds', value: [tagId] });
  }

  return {
    operator: 'AND',
    rules,
  };
}

export function SegmentsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [domain, setDomain] = useState('');
  const [tagId, setTagId] = useState('');
  const segmentsQuery = useQuery({
    queryKey: ['segments'],
    queryFn: async () => (await segmentsApi.list()).data,
  });
  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: async () => (await tagsApi.list()).data,
  });

  const previewMutation = useMutation({
    mutationFn: async () =>
      (
        await segmentsApi.preview({
          definition: buildDefinition(status, domain, tagId),
        })
      ).data,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; description?: string }) =>
      segmentsApi.create({
        ...payload,
        definition: buildDefinition(status, domain, tagId),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => segmentsApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createMutation.mutate({
      name: String(form.get('name') || ''),
      description: String(form.get('description') || '') || undefined,
    });
    event.currentTarget.reset();
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
      <Panel title="Segment Builder" eyebrow="AND/OR rules foundation">
        <form className="space-y-4" onSubmit={onSubmit}>
          <input
            name="name"
            required
            placeholder="Segment name"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <textarea
            name="description"
            placeholder="Description"
            className="min-h-24 w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          >
            <option value="">Any contact status</option>
            <option value="SUBSCRIBED">Subscribed</option>
            <option value="UNSUBSCRIBED">Unsubscribed</option>
            <option value="BOUNCED">Bounced</option>
            <option value="COMPLAINED">Complained</option>
          </select>
          <input
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder="Email domain, e.g. acme.com"
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          />
          <select
            value={tagId}
            onChange={(event) => setTagId(event.target.value)}
            className="w-full rounded-2xl border border-black/10 bg-transparent px-4 py-3"
          >
            <option value="">Any tag</option>
            {(tagsQuery.data ?? []).map((tag: { id: string; name: string }) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => previewMutation.mutate()}
              className="flex-1 rounded-2xl border border-black/10 px-4 py-3 text-sm"
            >
              Preview count
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-mist dark:bg-copper dark:text-ink"
            >
              Save segment
            </button>
          </div>
        </form>
        <div className="mt-4 rounded-2xl bg-black/5 p-4 text-sm dark:bg-white/5">
          Preview count: <strong>{previewMutation.data?.count ?? 0}</strong>
        </div>
      </Panel>

      <Panel title="Saved Segments" eyebrow="Reusable audience definitions">
        <div className="grid gap-3">
          {(segmentsQuery.data ?? []).map(
            (segment: {
              id: string;
              name: string;
              description?: string;
              type: string;
              lastComputedCount: number;
            }) => (
              <div
                key={segment.id}
                className="rounded-2xl border border-black/10 px-4 py-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium">{segment.name}</p>
                    <p className="mt-1 text-sm text-ash/70 dark:text-mist/70">
                      {segment.description || 'No description provided.'}
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <StatusPill status={segment.type} />
                      <span className="text-xs uppercase tracking-[0.2em] text-ash/60">
                        {segment.lastComputedCount} contacts
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(segment.id)}
                    className="rounded-full border border-red-500/30 px-3 py-1 text-xs text-red-500"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ),
          )}
        </div>
      </Panel>
    </div>
  );
}
