import { AnimatedNumber } from '@/components/kino/animated-number';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { TrendBadge } from './TrendBadge';

export interface KpiMetric {
  id: string;
  label: string;
  /** Numeric value passed to Kino AnimatedNumber. */
  value: number;
  /** Intl.NumberFormatOptions for AnimatedNumber (e.g. INR currency, integer). */
  format?: Intl.NumberFormatOptions;
  /** Optional prefix like "+" for net change readouts. */
  prefix?: string;
  /** Optional delta percentage pill (e.g. 27 -> "↗ 27%"). */
  trendPercent?: number | null;
  /** When true, downward movement is styled green (cancellations, voids). */
  invertTrend?: boolean;
  /** Subtle comparison line beneath the number. */
  subtitle?: string;
  /** Optional colored legend swatch before the label (used in breakdown strip). */
  swatchColor?: string;
  /** Optional value text color override (e.g. destructive/success). */
  valueClassName?: string;
}

export function KpiStrip({
  metrics,
  loading = false,
  columns,
  className,
}: {
  metrics: KpiMetric[];
  loading?: boolean;
  columns?: 3 | 4 | 5;
  className?: string;
}) {
  const colCount = columns ?? (metrics.length === 5 ? 5 : metrics.length === 3 ? 3 : 4);
  const gridCols =
    colCount === 5
      ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
      : colCount === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-2 lg:grid-cols-4';

  return (
    <div
      data-slot="kpi-strip"
      className={cn(
        'grid',
        gridCols,
        // Hairline dividers on desktop matching Kino's crisp single-card KPI strip.
        'divide-y divide-line lg:divide-y-0 lg:divide-x',
        className,
      )}
    >
      {metrics.map((metric, idx) => (
        <div
          key={metric.id}
          className={cn(
            'flex min-w-0 flex-col gap-1.5 px-5 py-4 sm:px-6 sm:py-5',
            // Keep clean vertical rule between pairs on 2-column mobile/tablet viewports.
            idx % 2 === 1 && colCount !== 3 && 'border-l border-line lg:border-l-0',
          )}
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs font-medium">
              {metric.swatchColor ? (
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: metric.swatchColor }}
                />
              ) : null}
              <span className="truncate">{metric.label}</span>
            </span>
            {!loading && metric.trendPercent !== undefined ? (
              <TrendBadge percent={metric.trendPercent} invertPolarity={metric.invertTrend} />
            ) : null}
          </div>

          {loading ? (
            <Skeleton className="mt-1 h-8 w-28" />
          ) : (
            <div
              className={cn(
                'text-foreground flex items-baseline text-[1.65rem] leading-tight font-semibold tracking-tight tabular-nums sm:text-[1.75rem]',
                metric.valueClassName,
              )}
            >
              {metric.prefix ? <span>{metric.prefix}</span> : null}
              <AnimatedNumber
                value={metric.value}
                locale="en-IN"
                format={metric.format}
              />
            </div>
          )}

          {loading ? (
            <Skeleton className="h-3.5 w-32" />
          ) : metric.subtitle ? (
            <p className="text-muted-foreground truncate text-xs leading-snug tabular-nums">
              {metric.subtitle}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
