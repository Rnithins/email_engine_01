import { ReactNode } from 'react';
import { motion } from 'framer-motion';

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f5f7fb] px-4 py-5 text-ink dark:bg-[#070a11] dark:text-white sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-12%] top-[-10%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,_rgba(117,180,255,0.28),_transparent_62%)] blur-3xl" />
        <div className="absolute bottom-[-18%] right-[-6%] h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,_rgba(255,192,137,0.25),_transparent_62%)] blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.78),rgba(255,255,255,0.32))] dark:bg-[linear-gradient(135deg,rgba(8,12,19,0.94),rgba(8,12,19,0.72))]" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-2rem)] max-w-6xl items-stretch">
        <div className="grid w-full overflow-hidden rounded-[40px] border border-white/60 bg-white/65 shadow-panel backdrop-blur-2xl dark:border-white/10 dark:bg-white/6 lg:grid-cols-[1.1fr_minmax(0,0.9fr)]">
          <motion.section
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="relative hidden min-h-full flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.62),_transparent_40%),radial-gradient(circle_at_bottom_right,_rgba(38,99,235,0.16),_transparent_34%)] dark:bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.08),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(255,165,92,0.12),_transparent_32%)]" />

            <div className="relative">
              <p className="text-xs uppercase tracking-[0.34em] text-sea">{eyebrow}</p>
              <h1 className="mt-5 max-w-xl font-display text-5xl font-semibold leading-[1.02] text-ink dark:text-white">
                Platform Control Tower
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-ash/72 dark:text-white/68">
                Apple-inspired surfaces for contact ingestion, campaign delivery, and
                workspace operations. Minimal chrome, fast navigation, and a premium
                dashboard rhythm.
              </p>
            </div>

            <div className="relative grid gap-4 sm:grid-cols-2">
              <div className="rounded-[28px] border border-white/60 bg-white/72 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:border-white/10 dark:bg-white/6">
                <p className="text-xs uppercase tracking-[0.28em] text-ash/55 dark:text-white/52">
                  Live Imports
                </p>
                <p className="mt-3 text-3xl font-semibold">Millions</p>
                <p className="mt-2 text-sm text-ash/68 dark:text-white/60">
                  Stream large CSV/XLSX files with queue-backed progress and graceful
                  recovery.
                </p>
              </div>
              <div className="rounded-[28px] border border-white/60 bg-slate-950/92 p-5 text-white shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
                <p className="text-xs uppercase tracking-[0.28em] text-white/52">
                  Apple-Like Flow
                </p>
                <p className="mt-3 text-3xl font-semibold">Smooth</p>
                <p className="mt-2 text-sm text-white/68">
                  Glass navigation, generous spacing, dark mode, and subtle motion
                  baked into the app shell.
                </p>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut', delay: 0.08 }}
            className="flex min-w-0 items-center p-5 sm:p-8 lg:p-10 xl:p-14"
          >
            <div className="mx-auto w-full max-w-md">
              <p className="text-xs uppercase tracking-[0.3em] text-sea">{eyebrow}</p>
              <h2 className="mt-3 font-display text-4xl font-semibold tracking-[-0.03em] text-ink dark:text-white">
                {title}
              </h2>
              <p className="mt-4 text-sm leading-6 text-ash/70 dark:text-white/64">
                {description}
              </p>
              <div className="mt-8">{children}</div>
              {footer ? <div className="mt-8 text-sm text-ash/72 dark:text-white/64">{footer}</div> : null}
            </div>
          </motion.section>
        </div>
      </div>
    </div>
  );
}
