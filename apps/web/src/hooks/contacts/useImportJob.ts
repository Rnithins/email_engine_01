import { useEffect, useMemo } from 'react';
import { getSocket } from '../../lib/socket';
import { useAuthStore } from '../../store/auth-store';
import { useUiStore } from '../../store/ui-store';

export function useImportJob(jobIds: Array<string | null | undefined>) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const jobProgress = useUiStore((state) => state.jobProgress);

  const subscribedJobIds = useMemo(
    () => [...new Set(jobIds.filter((jobId): jobId is string => Boolean(jobId)))],
    [jobIds],
  );

  useEffect(() => {
    if (!accessToken || !subscribedJobIds.length) {
      return;
    }

    const socket = getSocket(accessToken);
    subscribedJobIds.forEach((jobId) => {
      socket.emit('subscribe.job', { jobId });
    });
  }, [accessToken, subscribedJobIds]);

  return subscribedJobIds.reduce<Record<string, { percentage: number; status: string }>>(
    (acc, jobId) => {
      const progress = jobProgress[jobId];
      if (progress) {
        acc[jobId] = progress;
      }
      return acc;
    },
    {},
  );
}
