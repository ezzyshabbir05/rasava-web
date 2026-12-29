import { TrendingDownIcon, TrendingUpIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

export function TrendBadge({
  percent,
  invertPolarity = false,
  className,
}: {
  percent: number | null;
  /** When true (e.g., cancellations or leakage), going down is positive (green). */
  invertPolarity?: boolean;
  className?: string;
}) {
  if (percent === null || !Number.isFinite(percent)) return null;
  const rounded = Math.round(percent);
  if (rounded === 0) return null;

  const isUp = rounded > 0;
  const isGood = invertPolarity ? !isUp : isUp;
  const Icon = isUp ? TrendingUpIcon : TrendingDownIcon;

  return (
    <span
      data-slot="trend-badge"
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums',
        isGood
          ? 'bg-success/12 text-success-foreground'
          : 'bg-destructive/12 text-destructive',
        className,
      )}
    >
      <Icon className="size-3 stroke-[2.2]" aria-hidden />
      <span>{Math.abs(rounded)}%</span>
    </span>
  );
}
