import clsx from 'clsx';

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  label,
  tone = 'copper',
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  tone?: 'copper' | 'sea' | 'moss';
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-black/10 dark:text-white/10"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={clsx({
            'text-copper': tone === 'copper',
            'text-sea': tone === 'sea',
            'text-moss': tone === 'moss',
          })}
          fill="none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-sm font-semibold">{clamped}%</span>
        {label ? <span className="text-[10px] uppercase tracking-[0.2em] text-ash/60">{label}</span> : null}
      </div>
    </div>
  );
}
