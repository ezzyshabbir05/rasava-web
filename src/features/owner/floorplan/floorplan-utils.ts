import type {
  DiningTableDto,
  FloorSectionDto,
  FloorSectionStatsDto,
  FloorplanSummaryDto,
  TablesBundleDto,
} from '@/lib/index';

export const AREA_NAME_PRESETS = [
  'Main Hall',
  'AC Dining',
  'Rooftop',
  'Garden',
  'Outdoor Patio',
  'Family Room',
  'VIP Lounge',
  'Bar Counter',
];

export const CAPACITY_PRESETS = [2, 4, 6, 8, 10, 12];

export const TABLE_CODE_REGEX = /^[A-Z0-9_-]{1,16}$/;
export const PREFIX_REGEX = /^[A-Z0-9_-]{0,8}$/;

export function suggestPrefixForArea(areaName: string): string {
  const words = areaName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'T';
  if (words[0] === 'MAIN' || words[0] === 'GROUND') return 'T';
  if (words.length === 1) return words[0]!.slice(0, Math.min(2, words[0]!.length));
  return (words[0]![0]! + words[1]![0]!).slice(0, 2);
}

export function validateSectionName(raw: string): string | null {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) return 'Enter at least 2 characters.';
  if (clean.length > 60) return 'Area name cannot exceed 60 characters.';
  return null;
}

export function validateTableCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  if (!code) return 'Table code is required.';
  if (code.length > 16) return 'Table code cannot exceed 16 characters.';
  if (!TABLE_CODE_REGEX.test(code)) {
    return 'Use only letters, numbers, hyphens (-), or underscores (_).';
  }
  return null;
}

export function validateOptionalSeatCapacity(raw: string): {
  value: number | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, error: null };
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
    return { value: null, error: 'Enter a whole number from 1 to 50, or leave blank.' };
  }
  return { value: parsed, error: null };
}

export function buildBulkPreview(
  prefixRaw: string,
  startNum: number,
  endNum: number,
  zeroPad: boolean,
  existingCodes: Set<string>,
): {
  error: string | null;
  codes: string[];
  newCodes: string[];
  conflicts: string[];
} {
  const prefix = prefixRaw.trim().toUpperCase();
  if (!PREFIX_REGEX.test(prefix)) {
    return {
      error: 'Prefix can contain up to 8 letters, numbers, hyphens, or underscores.',
      codes: [],
      newCodes: [],
      conflicts: [],
    };
  }
  if (
    !Number.isInteger(startNum) ||
    !Number.isInteger(endNum) ||
    startNum < 1 ||
    endNum > 999 ||
    endNum < startNum
  ) {
    return {
      error: 'Enter a valid range from 1 to 999 where End is at least Start.',
      codes: [],
      newCodes: [],
      conflicts: [],
    };
  }
  if (endNum - startNum >= 50) {
    return {
      error: 'Maximum 50 tables can be created in a single batch.',
      codes: [],
      newCodes: [],
      conflicts: [],
    };
  }

  const padWidth = zeroPad ? Math.max(2, String(endNum).length) : 0;
  const codes: string[] = [];
  const newCodes: string[] = [];
  const conflicts: string[] = [];

  for (let n = startNum; n <= endNum; n += 1) {
    const numStr = padWidth > 0 ? String(n).padStart(padWidth, '0') : String(n);
    const code = `${prefix}${numStr}`;
    if (code.length > 16) {
      return {
        error: `Generated code "${code}" exceeds 16 characters.`,
        codes: [],
        newCodes: [],
        conflicts: [],
      };
    }
    codes.push(code);
    if (existingCodes.has(code)) {
      conflicts.push(code);
    } else {
      newCodes.push(code);
    }
  }

  return { error: null, codes, newCodes, conflicts };
}

export function deriveSummary(data: TablesBundleDto): FloorplanSummaryDto {
  if (data.summary) return data.summary;
  const activeOrdersMap = data.table_active_orders ?? {};
  return {
    total_sections: data.sections.length,
    active_sections: data.sections.filter((s) => s.is_active).length,
    total_tables: data.tables.length,
    active_tables: data.tables.filter((t) => t.is_active).length,
    total_seats: data.tables.reduce((sum, t) => sum + (t.seat_capacity ?? 0), 0),
    active_seats: data.tables
      .filter((t) => t.is_active)
      .reduce((sum, t) => sum + (t.seat_capacity ?? 0), 0),
    service_charge_sections: data.sections.filter((s) => s.is_active && s.service_charge_enabled)
      .length,
    tables_with_active_orders: Object.values(activeOrdersMap).filter((n) => n > 0).length,
  };
}

export function getSectionStats(
  data: TablesBundleDto,
  section: FloorSectionDto,
): FloorSectionStatsDto {
  const fromApi = data.section_stats?.[section.id];
  if (fromApi) return fromApi;
  const tables = data.tables.filter((t) => t.section_id === section.id);
  const activeOrdersMap = data.table_active_orders ?? {};
  return {
    table_count: tables.length,
    active_table_count: tables.filter((t) => t.is_active).length,
    total_seats: tables.reduce((s, t) => s + (t.seat_capacity ?? 0), 0),
    active_seats: tables.filter((t) => t.is_active).reduce((s, t) => s + (t.seat_capacity ?? 0), 0),
    price_override_count: 0,
    active_order_count: tables.reduce((s, t) => s + (activeOrdersMap[t.id] ?? 0), 0),
  };
}

export function moveItemInList<T extends { id: string }>(
  list: T[],
  id: string,
  direction: 'up' | 'down',
): T[] | null {
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return null;
  const next = [...list];
  const [moved] = next.splice(idx, 1);
  if (!moved) return null;
  next.splice(targetIdx, 0, moved);
  return next;
}

export function nextSuggestedStartNumber(tables: DiningTableDto[], prefixRaw: string): number {
  const prefix = prefixRaw.trim().toUpperCase();
  let maxNum = 0;
  for (const t of tables) {
    if (!t.table_code.startsWith(prefix)) continue;
    const suffix = t.table_code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const val = Number.parseInt(suffix, 10);
      if (val > maxNum) maxNum = val;
    }
  }
  return maxNum + 1;
}
