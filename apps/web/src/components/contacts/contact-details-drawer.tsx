import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { contactsQueryKeys, contactsService } from '../../services/contacts.api';
import { StatusPill } from '../status-pill';

export function ContactDetailsDrawer({
  contactId,
  onClose,
}: {
  contactId: string | null;
  onClose: () => void;
}) {
  const contactQuery = useQuery({
    queryKey: contactsQueryKeys.detail(contactId ?? 'empty'),
    queryFn: () => contactsService.getById(contactId ?? ''),
    enabled: Boolean(contactId),
    staleTime: 30_000,
  });

  const contact = contactQuery.data;
  const metadataEntries = Object.entries(contact?.metadata ?? {}).slice(0, 8);

  return (
    <AnimatePresence>
      {contactId ? (
        <motion.div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.aside
            className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-white/10 bg-[#f6f3ee] p-6 shadow-2xl dark:bg-[#13151a]"
            initial={{ x: 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-copper">Contact overview</p>
                <h3 className="mt-2 font-display text-2xl font-semibold">
                  {contact
                    ? `${contact.firstName ?? ''} ${contact.lastName ?? ''}`.trim() || contact.email
                    : 'Loading contact'}
                </h3>
                {contact ? (
                  <p className="mt-2 text-sm text-ash/70 dark:text-mist/70">{contact.email}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-black/10 px-3 py-2 text-sm dark:border-white/10"
              >
                Close
              </button>
            </div>

            {contactQuery.isLoading ? (
              <div className="mt-6 rounded-2xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-ash/70 dark:border-white/10 dark:text-mist/70">
                Loading contact profile...
              </div>
            ) : contact ? (
              <div className="mt-6 space-y-6">
                <section className="grid gap-4 rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5 sm:grid-cols-2">
                  <InfoBlock label="Status">
                    <StatusPill status={contact.status} />
                  </InfoBlock>
                  <InfoBlock label="Company">{contact.company || '--'}</InfoBlock>
                  <InfoBlock label="Phone">{contact.phone || '--'}</InfoBlock>
                  <InfoBlock label="External ID">{contact.externalId || '--'}</InfoBlock>
                  <InfoBlock label="Created">{new Date(contact.createdAt).toLocaleString()}</InfoBlock>
                  <InfoBlock label="Last update">{new Date(contact.updatedAt).toLocaleString()}</InfoBlock>
                </section>

                <section className="rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Tags</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {contact.tags.length ? (
                      contact.tags.map((tag) => (
                        <span
                          key={tag.id}
                          className="rounded-full border border-black/10 px-3 py-1 text-xs font-medium dark:border-white/10"
                        >
                          {tag.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-ash/70 dark:text-mist/70">No tags assigned.</span>
                    )}
                  </div>
                </section>

                <section className="rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Custom fields</p>
                  <div className="mt-3 grid gap-3">
                    {contact.customFieldValues.length ? (
                      contact.customFieldValues.map((fieldValue) => (
                        <div
                          key={`${fieldValue.contactId}:${fieldValue.customFieldId}`}
                          className="rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10"
                        >
                          <p className="font-medium">{fieldValue.customField.name}</p>
                          <p className="mt-1 text-sm text-ash/70 dark:text-mist/70">
                            {stringifyValue(fieldValue.value)}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-ash/70 dark:text-mist/70">
                        No custom fields are currently attached to this contact.
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs uppercase tracking-[0.2em] text-copper">Metadata</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {metadataEntries.length ? (
                      metadataEntries.map(([key, value]) => (
                        <div
                          key={key}
                          className="rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10"
                        >
                          <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{key}</p>
                          <p className="mt-1 text-sm">{stringifyValue(value)}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-ash/70 dark:text-mist/70">No metadata was stored for this contact.</p>
                    )}
                  </div>
                </section>

                <section className="rounded-[24px] border border-black/10 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-copper">Activity timeline</p>
                    <Link to={`/contacts/${contact.id}`} className="text-sm font-medium text-sea hover:underline">
                      Open full profile
                    </Link>
                  </div>
                  <div className="mt-3 space-y-3">
                    {contact.activities.length ? (
                      contact.activities.map((activity) => (
                        <div
                          key={activity.id}
                          className="rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-medium">{activity.message}</p>
                            <span className="text-xs text-ash/60 dark:text-mist/60">
                              {new Date(activity.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">
                            {activity.type.replaceAll('_', ' ')}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-ash/70 dark:text-mist/70">
                        No timeline activity has been recorded yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-black/10 px-4 py-10 text-center text-sm text-ash/70 dark:border-white/10 dark:text-mist/70">
                Contact details are unavailable.
              </div>
            )}
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function InfoBlock({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{label}</p>
      <div className="mt-2 text-sm">{children}</div>
    </div>
  );
}

function stringifyValue(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return '--';
  }

  if (typeof value === 'string') {
    return value;
  }

  return JSON.stringify(value);
}
