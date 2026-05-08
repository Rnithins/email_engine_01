import clsx from 'clsx';

const statusClasses: Record<string, string> = {
  COMPLETED: 'bg-moss/20 text-moss',
  PARTIAL_SUCCESS: 'bg-copper/20 text-copper',
  FAILED: 'bg-red-500/20 text-red-500',
  PROCESSING: 'bg-sea/20 text-sea',
  PENDING: 'bg-ash/20 text-ash dark:text-mist',
  QUEUED: 'bg-ash/20 text-ash dark:text-mist',
  SCHEDULED: 'bg-copper/20 text-copper',
  PAUSED: 'bg-amber-500/20 text-amber-600 dark:text-amber-300',
  CANCELED: 'bg-red-500/20 text-red-500',
  SUBSCRIBED: 'bg-moss/20 text-moss',
  UNSUBSCRIBED: 'bg-ash/20 text-ash dark:text-mist',
  BOUNCED: 'bg-red-500/20 text-red-500',
  COMPLAINED: 'bg-red-500/20 text-red-500',
  DELETED: 'bg-black/10 text-ash dark:text-mist/70',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={clsx(
        'rounded-full px-3 py-1 text-xs font-semibold tracking-wide',
        statusClasses[status] ?? 'bg-ash/20 text-ash',
      )}
    >
      {status.replaceAll('_', ' ')}
    </span>
  );
}
