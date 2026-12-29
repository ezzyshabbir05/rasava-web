import { PlusIcon, Trash2Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { MenuScheduleWindow } from '@/lib/index';
import {
  ALL_SCHEDULE_DAYS,
  SCHEDULE_DAY_OPTIONS,
  formatDietaryLabel,
} from './schedule-utils';

export {
  ALL_SCHEDULE_DAYS,
  SCHEDULE_DAY_OPTIONS,
  formatDietaryLabel,
  formatRestoreHint,
  isValidHHMM,
  normalizeScheduleForSave,
  presetToIso,
  type AutoRestorePreset,
} from './schedule-utils';

export function DietaryMark({ type }: { type: 'VEG' | 'NON_VEG' | 'EGG' }) {
  const color =
    type === 'VEG'
      ? { border: 'border-emerald-600 dark:border-emerald-500', dot: 'bg-emerald-600 dark:bg-emerald-500' }
      : type === 'EGG'
        ? { border: 'border-amber-600 dark:border-amber-500', dot: 'bg-amber-600 dark:bg-amber-500' }
        : { border: 'border-red-600 dark:border-red-500', dot: 'bg-red-600 dark:bg-red-500' };

  return (
    <span
      title={formatDietaryLabel(type)}
      aria-label={formatDietaryLabel(type)}
      className={`inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border ${color.border}`}
    >
      <span className={`size-1.5 rounded-full ${color.dot}`} />
    </span>
  );
}

export function ScheduleWindowsEditor({
  windows,
  onChange,
  subtitle = 'Leave empty to show all day (HH:MM 24h).',
  defaultStart = '07:00',
  defaultEnd = '11:30',
}: {
  windows: MenuScheduleWindow[];
  onChange: (next: MenuScheduleWindow[]) => void;
  subtitle?: string;
  defaultStart?: string;
  defaultEnd?: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Serving Hours (Optional)</p>
          <p className="text-muted-foreground text-xs">{subtitle}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([...windows, { days: [...ALL_SCHEDULE_DAYS], start: defaultStart, end: defaultEnd }])
          }
        >
          <PlusIcon />
          Add Window
        </Button>
      </div>

      {windows.map((w, idx) => {
        const activeDays = (Array.isArray(w.days) ? w.days : []).map(String);
        return (
          <div key={idx} className="bg-muted/30 space-y-2.5 rounded-lg border p-3">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor={`sched-start-${idx}`} className="text-xs">
                  Start (HH:MM)
                </Label>
                <Input
                  id={`sched-start-${idx}`}
                  placeholder="07:00"
                  value={w.start}
                  onChange={(e) =>
                    onChange(windows.map((x, i) => (i === idx ? { ...x, start: e.target.value } : x)))
                  }
                />
              </div>
              <div className="flex-1 space-y-1">
                <Label htmlFor={`sched-end-${idx}`} className="text-xs">
                  End (HH:MM)
                </Label>
                <Input
                  id={`sched-end-${idx}`}
                  placeholder="11:30"
                  value={w.end}
                  onChange={(e) =>
                    onChange(windows.map((x, i) => (i === idx ? { ...x, end: e.target.value } : x)))
                  }
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove schedule window"
                onClick={() => onChange(windows.filter((_, i) => i !== idx))}
              >
                <Trash2Icon className="text-muted-foreground size-4" />
              </Button>
            </div>

            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              value={activeDays}
              onValueChange={(nextDays) => {
                const nums = nextDays.map(Number).sort((a, b) => a - b);
                onChange(windows.map((x, i) => (i === idx ? { ...x, days: nums } : x)));
              }}
              className="flex-wrap"
            >
              {SCHEDULE_DAY_OPTIONS.map((d) => (
                <ToggleGroupItem key={d.value} value={String(d.value)}>
                  {d.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        );
      })}
    </div>
  );
}
