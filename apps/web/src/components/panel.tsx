import { ReactNode } from 'react';
import clsx from 'clsx';
import { GlassCard } from './ui/glass-card';

export function Panel({
  title,
  eyebrow,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <GlassCard
      className={clsx(
        'min-w-0 p-5 md:p-6',
        className,
      )}
    >
      <div className="mb-5">
        {eyebrow ? (
          <p className="text-xs uppercase tracking-[0.24em] text-sea">{eyebrow}</p>
        ) : null}
        <h3 className="mt-2 font-display text-xl font-semibold tracking-[-0.03em]">
          {title}
        </h3>
      </div>
      {children}
    </GlassCard>
  );
}
