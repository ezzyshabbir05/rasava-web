import { CalendarClockIcon, type LucideIcon } from '@/components/icons';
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

export interface ComingUpItem {
  id: string;
  dateLabel: string;
  relativeLabel: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  amount?: string;
  onClick?: () => void;
}

export function ComingUpList({
  items,
  loading = false,
  className,
}: {
  items: ComingUpItem[];
  loading?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn('gap-0 py-0 shadow-none', className)}>
      <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
        <CardTitle className="text-[15px] font-semibold tracking-tight">Coming up</CardTitle>
        <CardDescription className="text-xs">Schedule & recent closes</CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="space-y-4 px-5 py-4 sm:px-6">
            {[0, 1, 2].map((key) => (
              <div key={key} className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-10 sm:px-6">
            <Empty className="border-0 py-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClockIcon />
                </EmptyMedia>
                <EmptyTitle className="text-sm font-medium">Nothing scheduled</EmptyTitle>
                <EmptyDescription className="text-xs">
                  Upcoming renewals, purchase deliveries, and Z-reports will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ul className="divide-y divide-line" role="list">
            {items.map((item) => {
              const Icon = item.icon;
              const content = (
                <>
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-foreground font-medium">{item.dateLabel}</span>
                    <span className="text-muted-foreground tabular-nums">{item.relativeLabel}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-foreground truncate text-sm font-medium leading-snug">
                        {item.title}
                      </div>
                      <div className="text-muted-foreground truncate text-xs">
                        {item.subtitle}
                      </div>
                    </div>
                    {item.amount ? (
                      <div className="text-foreground shrink-0 text-sm font-medium tabular-nums">
                        {item.amount}
                      </div>
                    ) : null}
                  </div>
                </>
              );

              return (
                <li key={item.id}>
                  {item.onClick ? (
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="hover:bg-hover block w-full px-5 py-3.5 text-left transition-colors outline-none focus-visible:bg-hover sm:px-6"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="px-5 py-3.5 sm:px-6">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
