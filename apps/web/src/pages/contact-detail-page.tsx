import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { contactsApi } from '../api/client';
import { Panel } from '../components/panel';
import { StatusPill } from '../components/status-pill';

export function ContactDetailPage() {
  const { id = '' } = useParams();
  const contactQuery = useQuery({
    queryKey: ['contact', id],
    queryFn: async () => (await contactsApi.get(id)).data,
    enabled: Boolean(id),
  });

  const contact = contactQuery.data;

  return (
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
      <Panel title="Contact Profile" eyebrow="Lifecycle summary">
        {contact ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Email</p>
              <p className="mt-1 font-medium">{contact.email}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Name</p>
                <p className="mt-1">
                  {[contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Status</p>
                <div className="mt-1">
                  <StatusPill status={contact.status} />
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Company</p>
                <p className="mt-1">{contact.company ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Phone</p>
                <p className="mt-1">{contact.phone ?? '—'}</p>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-ash/60">Tags</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(contact.tags ?? []).length ? (
                  contact.tags.map((tag: { id: string; name: string; color?: string }) => (
                    <span
                      key={tag.id}
                      className="rounded-full border border-black/10 px-3 py-1 text-xs"
                    >
                      {tag.name}
                    </span>
                  ))
                ) : (
                  <span className="text-ash/70 dark:text-mist/70">No tags assigned.</span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ash/70 dark:text-mist/70">Loading contact…</p>
        )}
      </Panel>

      <Panel title="Activity Feed" eyebrow="Recent events">
        <div className="space-y-3">
          {(contact?.activities ?? []).length ? (
            contact.activities.map((activity: { id: string; message: string; createdAt: string }) => (
              <div key={activity.id} className="rounded-2xl border border-black/10 px-4 py-3">
                <p className="text-sm font-medium">{activity.message}</p>
                <p className="mt-1 text-xs text-ash/70 dark:text-mist/70">
                  {new Date(activity.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-ash/70 dark:text-mist/70">No activity recorded yet.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
