import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Plus, Trash2 } from 'lucide-react';
import type { MenuScheduleWindow } from '../../../lib/index.ts';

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
    const days = Array.isArray(w.days) && w.days.length > 0 ? w.days.filter((d) => d >= 1 && d <= 7) : ALL_SCHEDULE_DAYS;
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
  function toggleDay(idx: number, day: number) {
    onChange(
      windows.map((w, i) => {
        if (i !== idx) return w;
        const curr = Array.isArray(w.days) && w.days.length > 0 ? w.days : ALL_SCHEDULE_DAYS;
        const nextDays = curr.includes(day)
          ? curr.filter((d) => d !== day)
          : [...curr, day].sort((a, b) => a - b);
        return { ...w, days: nextDays };
      }),
    );
  }

  return (
    <VStack gap={2} width="100%">
      <HStack justify="between" vAlign="center" width="100%">
        <VStack gap={0}>
          <Text weight="semibold" size="sm">Serving Hours (Optional)</Text>
          <Text size="xsm" color="secondary">{subtitle}</Text>
        </VStack>
        <Button
          label="Add Window"
          size="sm"
          variant="secondary"
          icon={<Icon icon={Plus} size="sm" />}
          onClick={() =>
            onChange([...windows, { days: [...ALL_SCHEDULE_DAYS], start: defaultStart, end: defaultEnd }])
          }
        />
      </HStack>
      {windows.map((w, idx) => {
        const activeDays = Array.isArray(w.days) && w.days.length > 0 ? w.days : [];
        return (
          <VStack key={idx} gap={1.5} width="100%">
            <HStack gap={2} vAlign="end" width="100%">
              <TextInput
                label="Start"
                isLabelHidden={idx > 0}
                placeholder="07:00"
                value={w.start}
                onChange={(val) => onChange(windows.map((x, i) => (i === idx ? { ...x, start: val } : x)))}
              />
              <TextInput
                label="End"
                isLabelHidden={idx > 0}
                placeholder="11:30"
                value={w.end}
                onChange={(val) => onChange(windows.map((x, i) => (i === idx ? { ...x, end: val } : x)))}
              />
              <IconButton
                icon={<Icon icon={Trash2} size="sm" />}
                label="Remove window"
                variant="ghost"
                size="sm"
                onClick={() => onChange(windows.filter((_, i) => i !== idx))}
              />
            </HStack>
            <HStack gap={1} wrap="wrap" width="100%">
              {SCHEDULE_DAY_OPTIONS.map((d) => {
                const selected = activeDays.includes(d.value);
                return (
                  <Button
                    key={d.value}
                    label={d.label}
                    size="sm"
                    variant={selected ? 'primary' : 'secondary'}
                    onClick={() => toggleDay(idx, d.value)}
                  />
                );
              })}
            </HStack>
          </VStack>
        );
      })}
    </VStack>
  );
}
