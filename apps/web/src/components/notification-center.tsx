import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useUiStore } from '../store/ui-store';

export function NotificationCenter() {
  const notifications = useUiStore((state) => state.notifications);
  const dismiss = useUiStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 space-y-3">
      <AnimatePresence>
        {notifications.map((notification) => (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="pointer-events-auto w-[320px] rounded-[24px] border border-white/70 bg-white/82 p-4 shadow-[0_24px_70px_rgba(15,23,42,0.14)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/75"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-display text-sm font-semibold tracking-[-0.02em]">
                  {notification.title}
                </p>
                <p className="mt-1 text-sm leading-6 text-ash/70 dark:text-mist/70">
                  {notification.description}
                </p>
              </div>
              <button type="button" onClick={() => dismiss(notification.id)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
