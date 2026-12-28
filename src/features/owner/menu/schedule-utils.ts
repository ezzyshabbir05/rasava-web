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

export function isValidHHMM(s: string): boolean {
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
    const days = Array.isArray(w.days)
      ? w.days.filter((d) => d >= 1 && d <= 7)
      : ALL_SCHEDULE_DAYS;
    if (days.length === 0) {
      return { schedule: null, error: 'Select at least one day for each schedule window.' };
    }
    cleaned.push({ days: [...new Set(days)].sort((a, b) => a - b), start, end });
  }
  return { schedule: { windows: cleaned } };
}
