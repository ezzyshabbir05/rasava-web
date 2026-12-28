import { addDays, addMonths, daysBetween, formatDate, today } from '@/lib/dates';
import type { DailySalesPoint } from '@/lib/types';

export type OverviewRangePreset = '7d' | '4w' | '12m';
export type ReportsRangePreset = '7d' | '30d' | '3m' | '6m' | '12m';
export type AnyRangePreset = OverviewRangePreset | ReportsRangePreset;
export type BucketGranularity = 'day' | 'week' | 'month';

export interface DateWindow {
  preset: AnyRangePreset;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  heading: string;
  subtitle: string;
  curLabel: string;
  prevLabel: string;
  granularity: BucketGranularity;
}

const IST_TZ = 'Asia/Kolkata';

export function todayIST(): string {
  return today(IST_TZ);
}

export function currentISTTimeLabel(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date())
    .toUpperCase();
}

function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

function formatRangeShort(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const sameMonth = sameYear && from.slice(5, 7) === to.slice(5, 7);
  if (sameMonth) {
    const monthDay = formatDate(from, 'en-IN', { month: 'short', day: 'numeric' });
    const dayEnd = Number(to.slice(8, 10));
    return `${monthDay} – ${dayEnd}`;
  }
  if (sameYear) {
    return `${formatDate(from, 'en-IN', { month: 'short', day: 'numeric' })} – ${formatDate(to, 'en-IN', { month: 'short', day: 'numeric' })}`;
  }
  return `${formatDate(from, 'en-IN', { month: 'short', day: 'numeric', year: 'numeric' })} – ${formatDate(to, 'en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function formatMonthSpan(from: string, to: string): string {
  const fromYear = from.slice(0, 4);
  const toYear = to.slice(0, 4);
  const fromM = formatDate(from, 'en-IN', { month: 'short' });
  const toM = formatDate(to, 'en-IN', { month: 'short' });
  const curMonthFull = formatDate(to, 'en-IN', { month: 'long' });
  if (fromYear === toYear) {
    return `${fromM} – ${toM} ${toYear}, ${curMonthFull} so far`;
  }
  return `${fromM} ${fromYear} – ${toM} ${toYear}, ${curMonthFull} so far`;
}

export function getDateWindow(preset: AnyRangePreset, anchorDate: string = todayIST()): DateWindow {
  switch (preset) {
    case '7d': {
      const from = addDays(anchorDate, -6);
      const prevTo = addDays(from, -1);
      const prevFrom = addDays(prevTo, -6);
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 7 days',
        subtitle: `${formatRangeShort(from, anchorDate)}, against previous 7 days`,
        curLabel: formatRangeShort(from, anchorDate),
        prevLabel: formatRangeShort(prevFrom, prevTo),
        granularity: 'day',
      };
    }
    case '4w': {
      const from = addDays(anchorDate, -27);
      const prevTo = addDays(from, -1);
      const prevFrom = addDays(prevTo, -27);
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 4 weeks',
        subtitle: `${formatRangeShort(from, anchorDate)}, against previous 4 weeks`,
        curLabel: formatRangeShort(from, anchorDate),
        prevLabel: formatRangeShort(prevFrom, prevTo),
        granularity: 'day',
      };
    }
    case '30d': {
      const from = addDays(anchorDate, -29);
      const prevTo = addDays(from, -1);
      const prevFrom = addDays(prevTo, -29);
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 30 days',
        subtitle: `${formatRangeShort(from, anchorDate)}, against previous 30 days`,
        curLabel: formatRangeShort(from, anchorDate),
        prevLabel: formatRangeShort(prevFrom, prevTo),
        granularity: 'day',
      };
    }
    case '3m': {
      const from = monthStart(addMonths(anchorDate, -2));
      const prevTo = addDays(from, -1);
      const prevFrom = monthStart(addMonths(from, -3));
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 3 months',
        subtitle: formatMonthSpan(from, anchorDate),
        curLabel: `${formatDate(from, 'en-IN', { month: 'short' })} – ${formatDate(anchorDate, 'en-IN', { month: 'short' })}`,
        prevLabel: `${formatDate(prevFrom, 'en-IN', { month: 'short' })} – ${formatDate(prevTo, 'en-IN', { month: 'short' })}`,
        granularity: 'week',
      };
    }
    case '6m': {
      const from = monthStart(addMonths(anchorDate, -5));
      const prevTo = addDays(from, -1);
      const prevFrom = monthStart(addMonths(from, -6));
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 6 months',
        subtitle: formatMonthSpan(from, anchorDate),
        curLabel: `${formatDate(from, 'en-IN', { month: 'short' })} – ${formatDate(anchorDate, 'en-IN', { month: 'short' })}`,
        prevLabel: `${formatDate(prevFrom, 'en-IN', { month: 'short' })} – ${formatDate(prevTo, 'en-IN', { month: 'short' })}`,
        granularity: 'month',
      };
    }
    case '12m': {
      const from = monthStart(addMonths(anchorDate, -11));
      // Backend caps report windows at 366 days, so compare to a trailing equal-length window safely clamped.
      const prevTo = addDays(from, -1);
      const span = Math.min(365, daysBetween(from, anchorDate));
      const prevFrom = addDays(prevTo, -span);
      return {
        preset,
        from,
        to: anchorDate,
        prevFrom,
        prevTo,
        heading: 'Last 12 months',
        subtitle: formatMonthSpan(from, anchorDate),
        curLabel: `${formatDate(from, 'en-IN', { month: 'short', year: '2-digit' })} – ${formatDate(anchorDate, 'en-IN', { month: 'short', year: '2-digit' })}`,
        prevLabel: `${formatDate(prevFrom, 'en-IN', { month: 'short', year: '2-digit' })} – ${formatDate(prevTo, 'en-IN', { month: 'short', year: '2-digit' })}`,
        granularity: 'month',
      };
    }
  }
}

export interface SalesBucket {
  key: string;
  label: string;
  longLabel: string;
  isPartial: boolean;
  billCount: number;
  grossMinor: number;
  netMinor: number;
  taxMinor: number;
  dineInMinor: number;
  takeawayMinor: number;
  deliveryMinor: number;
  hasChannelSplit: boolean;
}

type ExtendedDailyPoint = DailySalesPoint & {
  dine_in_minor?: number;
  takeaway_minor?: number;
  delivery_minor?: number;
};

/**
 * Generates every day/week/month bucket inside `[from, to]` and merges sparse
 * backend `daily[]` points into zero-filled, evenly spaced columns.
 */
export function buildSalesBuckets(
  from: string,
  to: string,
  points: ExtendedDailyPoint[],
  granularity: BucketGranularity,
  todayKey: string = todayIST(),
): SalesBucket[] {
  const byDay = new Map<string, ExtendedDailyPoint>();
  for (const p of points) {
    byDay.set(p.date, p);
  }

  const buckets = new Map<string, SalesBucket>();
  const order: string[] = [];

  const totalDays = Math.max(0, daysBetween(from, to));
  for (let i = 0; i <= totalDays; i++) {
    const day = addDays(from, i);
    let key: string;
    let label: string;
    let longLabel: string;
    let isPartial: boolean;

    if (granularity === 'month') {
      key = day.slice(0, 7);
      label = formatDate(`${key}-01`, 'en-IN', { month: 'short' });
      longLabel = formatDate(`${key}-01`, 'en-IN', { month: 'long', year: 'numeric' });
      isPartial = key === todayKey.slice(0, 7);
    } else if (granularity === 'week') {
      const weekIndex = Math.floor(i / 7);
      const weekStart = addDays(from, weekIndex * 7);
      const weekEnd = addDays(weekStart, 6) <= to ? addDays(weekStart, 6) : to;
      key = weekStart;
      label = formatDate(weekStart, 'en-IN', { day: 'numeric', month: 'short' });
      longLabel = formatRangeShort(weekStart, weekEnd);
      isPartial = weekStart <= todayKey && todayKey <= weekEnd;
    } else {
      key = day;
      label = formatDate(day, 'en-IN', { day: 'numeric', month: 'short' });
      longLabel = formatDate(day, 'en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
      isPartial = day === todayKey;
    }

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        label,
        longLabel,
        isPartial,
        billCount: 0,
        grossMinor: 0,
        netMinor: 0,
        taxMinor: 0,
        dineInMinor: 0,
        takeawayMinor: 0,
        deliveryMinor: 0,
        hasChannelSplit: false,
      };
      buckets.set(key, bucket);
      order.push(key);
    }

    const pt = byDay.get(day);
    if (pt) {
      const net = Math.max(0, pt.gross_sales_minor - pt.tax_minor);
      bucket.billCount += pt.bill_count;
      bucket.grossMinor += pt.gross_sales_minor;
      bucket.netMinor += net;
      bucket.taxMinor += pt.tax_minor;
      if (
        pt.dine_in_minor !== undefined ||
        pt.takeaway_minor !== undefined ||
        pt.delivery_minor !== undefined
      ) {
        bucket.hasChannelSplit = true;
        bucket.dineInMinor += pt.dine_in_minor ?? 0;
        bucket.takeawayMinor += pt.takeaway_minor ?? 0;
        bucket.deliveryMinor += pt.delivery_minor ?? 0;
      }
    }
  }

  return order.map((k) => buckets.get(k)!);
}

export function percentDelta(current: number, previous: number): number | null {
  if (previous === 0) {
    if (current === 0) return 0;
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function formatCompactRupees(rupees: number): string {
  const abs = Math.abs(rupees);
  const sign = rupees < 0 ? '-' : '';
  if (abs >= 100_00_000) return `${sign}₹${(abs / 100_00_000).toFixed(abs % 100_00_000 === 0 ? 0 : 1)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(abs % 1_00_000 === 0 ? 0 : 1)}L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(abs >= 10_000 || abs % 1_000 === 0 ? 0 : 1)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatRupeesWhole(rupees: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function paiseToRupees(paise: number | null | undefined): number {
  return (paise ?? 0) / 100;
}

export function channelLabel(code: string): string {
  switch (code.toUpperCase()) {
    case 'DINE_IN':
      return 'Dine-in';
    case 'TAKEAWAY':
      return 'Takeaway';
    case 'DELIVERY':
      return 'Delivery';
    case 'QSR':
    case 'COUNTER':
      return 'Counter';
    case 'ONLINE':
      return 'Online';
    default:
      return code
        .replaceAll('_', ' ')
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
}

export function tenderLabel(code: string): string {
  switch (code.toUpperCase()) {
    case 'CASH':
      return 'Cash';
    case 'UPI':
      return 'UPI';
    case 'CARD':
      return 'Card';
    case 'CREDIT':
    case 'DUE':
      return 'Credit / Due';
    case 'WALLET':
      return 'Wallet';
    case 'OTHER':
      return 'Other';
    default:
      return code
        .replaceAll('_', ' ')
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
}
