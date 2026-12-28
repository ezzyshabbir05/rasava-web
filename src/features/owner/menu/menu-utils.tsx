import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { MenuScheduleWindow } from '@/lib/index';

export type AutoRestorePreset = '2h' | '4h' | 'tomorrow6am' | 'manual';

export function presetToIso(preset: AutoRestorePreset): string | null {
  if (preset === 'manual') return null;
  const now = new Date();
  if (preset === '2h') return new Date(now.getTime() + 2 * 3600_000).toISOString();
  if (preset === '4h') return new Date(now.getTime() + 4 * 3600_000).toISOString();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  ist.setUTCDate(ist.getUTCDate() + 1);
  ist.setUTCHours(6, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600_000).toISOString();
}

export function formatRestoreHint(iso: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return `Back ${dt.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

export function formatDietaryLabel(diet: string): string {
  if (diet === 'NON_VEG') return 'Non-Veg';
  if (diet === 'EGG') return 'Egg';
  return 'Veg';
}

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

/** ISO weekday numbering matching backend `validate_schedule_json`: 1 (Mon) through 7 (Sun). */
export const SCHEDULE_DAY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

export const ALL_SCHEDULE_DAYS = [1, 2, 3, 4, 5, 6, 7];

function isValidHHMM(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s.trim());
}

export function normalizeScheduleForSave(
  windows: MenuScheduleWindow[],
): { schedule: { windows: Array<{ days: number[]; start: string; end: string }> } | null; error?: string } {
  const nonEmpty = windows.filter((w) => w.start.trim() || w.end.trim());
  if (nonEmpty.length === 0) return { schedule: null };
  const cleaned: Array<{ days: number[]; start: string; end: string }> = [];
  for (const w of nonEmpty) {
    const start = w.start.trim();
    const end = w.end.trim();
    if (!isValidHHMM(start) || !isValidHHMM(end)) {
      return { schedule: null, error: 'Schedule times must be HH:MM (24-hour format, e.g. 07:00).' };
    }
    if (start === end) {
      return { schedule: null, error: 'Schedule start and end times cannot be identical.' };
    }
    const days =
      Array.isArray(w.days) && w.days.length > 0
        ? w.days.filter((d) => d >= 1 && d <= 7)
        : ALL_SCHEDULE_DAYS;
    if (days.length === 0) {
      return { schedule: null, error: 'Select at least one day for each schedule window.' };
    }
    cleaned.push({ days: [...new Set(days)].sort((a, b) => a - b), start, end });
  }
  return { schedule: { windows: cleaned } };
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
