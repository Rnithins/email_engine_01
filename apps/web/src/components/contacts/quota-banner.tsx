import { ProgressRing } from './progress-ring';

export function QuotaBanner({
  total,
  loaded,
  selected,
  activeFilters,
}: {
  total: number;
  loaded: number;
  selected: number;
  activeFilters: number;
}) {
  const loadedCoverage = total > 0 ? (loaded / total) * 100 : 0;

  return (
    <section className="min-w-0 rounded-[28px] border border-white/50 bg-[linear-gradient(135deg,_rgba(208,123,55,0.11),_rgba(58,116,141,0.08))] p-5 shadow-panel backdrop-blur dark:border-white/10 md:p-6">
      <div className="flex min-w-0 flex-col gap-6 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="min-w-0 max-w-3xl">
          <p className="text-xs uppercase tracking-[0.2em] text-copper">Capacity overview</p>
          <h2 className="mt-2 max-w-[18ch] font-display text-2xl font-semibold md:max-w-none">
            Contacts workspace is query-cached and ready for high-volume review
          </h2>
          <p className="mt-2 text-sm text-ash/75 dark:text-mist/70">
            The grid streams paginated contact pages, keeps filter state in Zustand, and only
            expands the visible row window while you scroll.
          </p>
        </div>

        <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <MetricCard
            label="Loaded"
            value={loaded}
            helper={`${Math.round(loadedCoverage)}% of current workspace`}
            tone="sea"
            percent={loadedCoverage}
          />
          <MetricCard
            label="Selected"
            value={selected}
            helper="Prepared for bulk mutation"
            tone="copper"
            percent={total > 0 ? (selected / total) * 100 : 0}
          />
          <MetricCard
            label="Filters"
            value={activeFilters}
            helper={activeFilters ? 'Custom dataset narrowed' : 'Showing default population'}
            tone="moss"
            percent={Math.min(activeFilters * 25, 100)}
          />
        </div>
      </div>
    </section>
  );
}

function MetricCard({
  label,
  value,
  helper,
  tone,
  percent,
}: {
  label: string;
  value: number;
  helper: string;
  tone: 'copper' | 'sea' | 'moss';
  percent: number;
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-[24px] border border-white/50 bg-white/70 px-4 py-4 dark:border-white/10 dark:bg-white/5">
      <ProgressRing value={percent} label={label} tone={tone} size={72} />
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-[0.2em] text-ash/60 dark:text-mist/60">{label}</p>
        <p className="font-display text-2xl font-semibold">{value.toLocaleString()}</p>
        <p className="text-sm text-ash/70 dark:text-mist/70">{helper}</p>
      </div>
    </div>
  );
}
