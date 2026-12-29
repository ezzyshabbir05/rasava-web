import { CheckCircle2Icon, ChevronRightIcon, type LucideIcon } from '@/components/icons';
import { IconTile } from '@/components/kino/icon-tile';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type NeedItemTone = 'danger' | 'warning' | 'neutral' | 'info';

export interface NeedItem {
  id: string;
  icon: LucideIcon;
  tone: NeedItemTone;
  title: string;
  description: string;
  metric?: string;
  metricCaption?: string;
  actionLabel: string;
  actionIcon?: LucideIcon;
  onAction: () => void;
}

function iconTileProps(tone: NeedItemTone): {
  tone?: 'destructive' | 'warning' | 'neutral';
  color?: string;
} {
  switch (tone) {
    case 'danger':
      return { tone: 'destructive' };
    case 'warning':
      return { tone: 'warning' };
    case 'info':
      return { color: 'var(--chart-1)' };
    case 'neutral':
    default:
      return { tone: 'neutral' };
  }
}

export function OutletNeedsList({
  items,
  loading = false,
  className,
}: {
  items: NeedItem[];
  loading?: boolean;
  className?: string;
}) {
  const countLabel = loading
    ? 'Checking outlet status…'
    : items.length === 0
      ? 'Nothing waiting'
      : items.length === 1
        ? '1 thing'
        : `${items.length} things`;

  return (
    <Card className={cn('gap-0 py-0 shadow-none', className)}>
      <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
        <CardTitle className="text-[15px] font-semibold tracking-tight">Needs you</CardTitle>
        <CardDescription className="text-xs">{countLabel}</CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="divide-y divide-line">
            {[0, 1, 2].map((key) => (
              <div key={key} className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3.5 w-64 max-w-full" />
                </div>
                <Skeleton className="hidden h-8 w-24 shrink-0 sm:block" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-10 sm:px-6">
            <Empty className="border-0 py-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle2Icon className="text-success" />
                </EmptyMedia>
                <EmptyTitle className="text-sm font-medium">All caught up</EmptyTitle>
                <EmptyDescription className="text-xs">
                  Setup, license, stock, and cash shifts look healthy right now.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ul className="divide-y divide-line" role="list">
            {items.map((item) => {
              const Icon = item.icon;
              const ActionIcon = item.actionIcon;
              return (
                <li
                  key={item.id}
                  className="hover:bg-hover flex flex-wrap items-center gap-3.5 px-5 py-3.5 transition-colors sm:flex-nowrap sm:px-6 sm:py-4"
                >
                  <IconTile {...iconTileProps(item.tone)} size="sm" className="shrink-0">
                    <Icon className="size-4" />
                  </IconTile>

                  <button
                    type="button"
                    onClick={item.onAction}
                    className="group flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left outline-none focus-visible:underline"
                  >
                    <span className="text-foreground inline-flex max-w-full items-center gap-1 text-sm font-medium leading-snug">
                      <span className="truncate">{item.title}</span>
                      <ChevronRightIcon
                        className="text-muted-foreground size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                    <span className="text-muted-foreground line-clamp-1 text-xs">
                      {item.description}
                    </span>
                  </button>

                  <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4">
                    {item.metric ? (
                      <div className="text-right">
                        <div className="text-foreground text-sm font-medium tabular-nums">
                          {item.metric}
                        </div>
                        {item.metricCaption ? (
                          <div className="text-muted-foreground text-[11px] leading-tight">
                            {item.metricCaption}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={item.onAction}
                      className="h-8 gap-1.5 whitespace-nowrap text-xs font-medium"
                    >
                      {ActionIcon ? <ActionIcon className="size-3.5" aria-hidden /> : null}
                      <span>{item.actionLabel}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
