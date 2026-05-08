import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

export function StatCard({
  title,
  value,
  hint,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="rounded-[28px] border border-white/60 bg-white/76 p-5 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/6"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-ash/56 dark:text-mist/60">
            {title}
          </p>
          <p className="mt-4 font-display text-3xl font-semibold tracking-[-0.05em]">
            {value}
          </p>
        </div>
        <div className="rounded-[20px] bg-[linear-gradient(135deg,#0f172a,#35588f)] p-3 text-mist shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] dark:bg-[linear-gradient(135deg,#f1f6ff,#bed3ff)] dark:text-slate-950">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-ash/72 dark:text-mist/70">{hint}</p>
    </motion.div>
  );
}
