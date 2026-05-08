import { ReactNode } from 'react';
import clsx from 'clsx';

export function GlassCard({
  children,
  className,
  intense = false,
}: {
  children: ReactNode;
  className?: string;
  intense?: boolean;
}) {
  return (
    <div
      className={clsx(
        'rounded-[30px] border border-white/60 bg-white/72 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/6',
        intense &&
          'bg-white/82 shadow-[0_28px_110px_rgba(15,23,42,0.16)] dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.04))]',
        className,
      )}
    >
      {children}
    </div>
  );
}
