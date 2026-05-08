import { useEffect } from 'react';
import { getSocket } from '../lib/socket';
import { useAuthStore } from '../store/auth-store';
import { useUiStore } from '../store/ui-store';

export function useRealtime() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const updateJobProgress = useUiStore((state) => state.updateJobProgress);
  const updateEmailProgress = useUiStore((state) => state.updateEmailProgress);
  const setUploadProgress = useUiStore((state) => state.setUploadProgress);
  const notify = useUiStore((state) => state.notify);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const socket = getSocket(accessToken);

    socket.on('upload.progress', (payload: { percentage: number }) => {
      setUploadProgress(payload.percentage);
    });

    socket.on('upload.completed', () => {
      setUploadProgress(100);
      notify('Upload completed', 'The file is now queued for background processing.');
    });

    socket.on(
      'job.progress',
      (payload: { jobId: string; percentage: number; status: string }) => {
        updateJobProgress(payload.jobId, {
          percentage: payload.percentage,
          status: payload.status,
        });
      },
    );

    socket.on(
      'job.completed',
      (payload: { jobId: string; status: string; failedRows: number }) => {
        updateJobProgress(payload.jobId, {
          percentage: 100,
          status: payload.status,
        });
        notify(
          'Job completed',
          payload.failedRows
            ? `Processing finished with ${payload.failedRows} rejected rows.`
            : 'Processing finished successfully.',
        );
      },
    );

    socket.on(
      'email.progress',
      (payload: { emailJobId: string; percentage: number; status: string }) => {
        updateEmailProgress(payload.emailJobId, {
          percentage: payload.percentage,
          status: payload.status,
        });
      },
    );

    return () => {
      socket.off('upload.progress');
      socket.off('upload.completed');
      socket.off('job.progress');
      socket.off('job.completed');
      socket.off('email.progress');
    };
  }, [accessToken, notify, setUploadProgress, updateEmailProgress, updateJobProgress]);
}
