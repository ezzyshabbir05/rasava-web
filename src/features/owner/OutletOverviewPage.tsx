import { useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Clock,
  CreditCard,
  IndianRupee,
  MonitorSmartphone,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Label,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatINR,
  formatISTDateTime,
  licenseStatusLabel,
  type CashShiftReportRow,
  type ItemMixRow,
  type LicenseSummary,
  type MasterStationDto,
  type OutletDto,
  type OutletReadiness,
  type RasavaApiClient,
  type SalesSummaryResponse,
  type TenderBreakdownRow,
} from '../../lib/index.ts';

type RangePreset = 'today' | '7d' | '30d' | 'month';
type TrendMetric = 'revenue' | 'bills';
type MixTab = 'channels' | 'payments';

interface PeakHourCell {
  day_of_week: number;
  hour_ist: number;
  bill_count: number;
  gross_sales_minor: number;
}

interface PeakHoursResponse {
  from_date: string;
  to_date: string;
  max_gross_sales_minor: number;
  cells: PeakHourCell[];
}

interface TrendPoint {
  key: string;
  axisLabel: string;
  fullLabel: string;
  revenueRupees: number;
  taxRupees: number;
  bills: number;
}

interface MixSlice {
  name: string;
  count: number;
  countLabel: string;
  amountMinor: number;
  tipMinor: number;
  sharePct: number;
  color: string;
  iconColor: 'blue' | 'green' | 'orange' | 'purple' | 'teal' | 'gray';
}

export interface OutletOverviewPageProps {
  api: RasavaApiClient;
  outlet: OutletDto;
  license: LicenseSummary;
  station: MasterStationDto | null;
  readiness: OutletReadiness | null;
  onOpenReports: () => void;
  onOpenMasterStation: () => void;
  onOpenMenu: () => void;
  onOpenBilling: () => void;
  onOpenStaff: () => void;
  onOpenFloorplan: () => void;
  onStartOutletSetup: () => void;
}

const CHART_PALETTE: Array<{
  css: string;
  iconColor: 'blue' | 'green' | 'orange' | 'purple' | 'teal' | 'gray';
}> = [
  { css: 'var(--color-data-categorical-blue, #0171E3)', iconColor: 'blue' },
  { css: 'var(--color-data-categorical-green, #0B991F)', iconColor: 'green' },
  { css: 'var(--color-data-categorical-orange, #EB6E00)', iconColor: 'orange' },
  { css: 'var(--color-data-categorical-purple, #6B1EFD)', iconColor: 'purple' },
  { css: 'var(--color-data-categorical-teal, #08A3A3)', iconColor: 'teal' },
  { css: 'var(--color-data-neutral, #8494A3)', iconColor: 'gray' },
];

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;

function istDateOffset(daysAgo: number): string {
  return new Date(Date.now() + IST_OFFSET_MS - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.max(1, Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS) + 1);
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function formatRangeHeading(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const toFmt = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(ty, tm - 1, td)));
  if (from === to) return toFmt;
  const fromFmt = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(fy !== ty ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(fy, fm - 1, fd)));
  return `${fromFmt} – ${toFmt}`;
}

function formatCompactINR(rupees: number): string {
  if (rupees === 0) return '₹0';
  const abs = Math.abs(rupees);
  const sign = rupees < 0 ? '-' : '';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(abs >= 1_000_000 ? 0 : 1)}L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

function formatHourIST(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

function formatHourWindow(hour: number): string {
  return `${formatHourIST(hour)} – ${formatHourIST(hour + 1)}`;
}

function formatQty(thousandths: number): string {
  const val = thousandths / 1000;
  return val.toFixed(thousandths % 1000 === 0 ? 0 : 2);
}

function formatChannelLabel(code: string): string {
  return code
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

function formatTenderLabel(code: string): string {
  const upper = code.toUpperCase();
  if (upper === 'UPI' || upper === 'NEFT' || upper === 'IMPS' || upper === 'RTGS') return upper;
  return formatChannelLabel(code);
}

function computeDelta(current: number, previous: number): { pct: number; isPositive: boolean; label: string } | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.abs(pct) >= 10 ? pct.toFixed(0) : pct.toFixed(1);
  return {
    pct,
    isPositive: pct >= 0,
    label: `${pct > 0 ? '+' : ''}${rounded}%`,
  };
}

function presetComparisonLabel(preset: RangePreset): string {
  switch (preset) {
    case 'today':
      return 'vs yesterday';
    case '7d':
      return 'vs prior 7d';
    case '30d':
      return 'vs prior 30d';
    case 'month':
      return 'vs prior period';
  }
}

function resolveRanges(preset: RangePreset) {
  const today = istDateOffset(0);
  const from =
    preset === 'today'
      ? today
      : preset === '7d'
        ? istDateOffset(6)
        : preset === '30d'
          ? istDateOffset(29)
          : `${today.slice(0, 7)}-01`;
  const spanDays = diffDaysInclusive(from, today);
  const prevTo = addDaysToIso(from, -1);
  const prevFrom = addDaysToIso(prevTo, -(spanDays - 1));
  return { from, to: today, prevFrom, prevTo, spanDays };
}

function KpiMetricCard({
  label,
  value,
  icon,
  delta,
  compareLabel,
  caption,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  delta: ReturnType<typeof computeDelta>;
  compareLabel: string;
  caption: string;
}) {
  return (
    <Card padding={5} height="100%">
      <VStack gap={3} height="100%" justify="between">
        <HStack justify="between" vAlign="center" gap={2} width="100%">
          <Text type="label" color="secondary">
            {label}
          </Text>
          <Icon icon={icon} size="sm" color="secondary" />
        </HStack>
        <VStack gap={1.5}>
          <Heading level={2}>
            <Text display="inline" hasTabularNumbers>
              {value}
            </Text>
          </Heading>
          <HStack gap={1.5} vAlign="center" wrap="wrap">
            {delta ? (
              <HStack gap={1} vAlign="center">
                <Icon
                  icon={delta.isPositive ? TrendingUp : TrendingDown}
                  size="xsm"
                  color={delta.isPositive ? 'success' : 'error'}
                />
                <Text size="xsm" weight="semibold" hasTabularNumbers>
                  {delta.label}
                </Text>
                <Text size="xsm" color="secondary">
                  {compareLabel}
                </Text>
              </HStack>
            ) : (
              <Text size="xsm" color="secondary" maxLines={1}>
                {caption}
              </Text>
            )}
          </HStack>
          {delta && (
            <Text size="xsm" color="secondary" maxLines={1}>
              {caption}
            </Text>
          )}
        </VStack>
      </VStack>
    </Card>
  );
}

function SalesChartTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean;
  payload?: Array<{ payload: TrendPoint }>;
  metric: TrendMetric;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <Card padding={3} elevation="med">
      <VStack gap={1.5}>
        <Text size="xsm" weight="semibold">
          {pt.fullLabel}
        </Text>
        <HStack justify="between" gap={4} vAlign="center">
          <Text size="xsm" color="secondary">
            {metric === 'revenue' ? 'Gross sales' : 'Bills'}
          </Text>
          <Text size="xsm" weight="semibold" hasTabularNumbers>
            {metric === 'revenue' ? formatINR(Math.round(pt.revenueRupees * 100)) : String(pt.bills)}
          </Text>
        </HStack>
        <HStack justify="between" gap={4} vAlign="center">
          <Text size="xsm" color="secondary">
            {metric === 'revenue' ? 'Bills' : 'Gross sales'}
          </Text>
          <Text size="xsm" hasTabularNumbers>
            {metric === 'revenue' ? String(pt.bills) : formatINR(Math.round(pt.revenueRupees * 100))}
          </Text>
        </HStack>
        <HStack justify="between" gap={4} vAlign="center">
          <Text size="xsm" color="secondary">
            GST / Tax
          </Text>
          <Text size="xsm" color="secondary" hasTabularNumbers>
            {formatINR(Math.round(pt.taxRupees * 100))}
          </Text>
        </HStack>
      </VStack>
    </Card>
  );
}

function MixTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: MixSlice }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0].payload;
  return (
    <Card padding={3} elevation="med">
      <VStack gap={1}>
        <Text size="xsm" weight="semibold">
          {slice.name}
        </Text>
        <Text size="xsm" hasTabularNumbers>
          {formatINR(slice.amountMinor)} ({slice.sharePct}%)
        </Text>
        <Text size="xsm" color="secondary">
          {slice.countLabel}
        </Text>
      </VStack>
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <VStack gap={6} width="100%">
      <Grid columns={{ minWidth: 210, max: 4, repeat: 'fit' }} gap={4}>
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} padding={5}>
            <VStack gap={3}>
              <Skeleton width="45%" height={14} index={i} />
              <Skeleton width="68%" height={30} index={i} />
              <Skeleton width="55%" height={12} index={i} />
            </VStack>
          </Card>
        ))}
      </Grid>

      <Grid columns={{ minWidth: 280, max: 3, repeat: 'fit' }} gap={4}>
        <Card padding={5}>
          <VStack gap={4}>
            <Skeleton width="35%" height={18} />
            <Skeleton width="100%" height={250} />
          </VStack>
        </Card>
        <Card padding={5}>
          <VStack gap={4}>
            <Skeleton width="40%" height={18} />
            <Skeleton width="100%" height={160} />
            <Skeleton width="100%" height={18} />
            <Skeleton width="100%" height={18} />
          </VStack>
        </Card>
      </Grid>

      <Card padding={5}>
        <VStack gap={3}>
          <Skeleton width="25%" height={18} />
          <Skeleton width="100%" height={36} />
          <Skeleton width="100%" height={36} />
          <Skeleton width="100%" height={36} />
        </VStack>
      </Card>
    </VStack>
  );
}

function SetupChecklistCard({
  readiness,
  license,
  onStartOutletSetup,
  onOpenBilling,
  onOpenStaff,
  onOpenMenu,
  onOpenFloorplan,
}: {
  readiness: OutletReadiness;
  license: LicenseSummary;
  onStartOutletSetup: () => void;
  onOpenBilling: () => void;
  onOpenStaff: () => void;
  onOpenMenu: () => void;
  onOpenFloorplan: () => void;
}) {
  const steps: Array<{
    done: boolean;
    optional?: boolean;
    label: string;
    detail: string;
    cta: string;
    onAction: () => void;
  }> = [
    {
      done: readiness.setup_completed,
      label: 'Complete Outlet Setup',
      detail: readiness.setup_completed
        ? `${readiness.enabled_channels_count} order channel(s) configured`
        : 'Confirm outlet format, compliance profile, billing mode, and channels.',
      cta: 'Setup',
      onAction: onStartOutletSetup,
    },
    {
      done: readiness.license_active,
      label: 'Activate Outlet License',
      detail: readiness.license_active
        ? `${license.plan_name || 'Active plan'} · ${license.days_remaining}d remaining`
        : 'Contact Rasava Admin to activate POS billing.',
      cta: 'Billing',
      onAction: onOpenBilling,
    },
    {
      done: readiness.active_staff_count > 0,
      label: 'Assign Staff Accounts',
      detail:
        readiness.active_staff_count > 0
          ? `${readiness.active_staff_count} active staff assigned`
          : 'Required so cashiers and managers can sign in to the POS terminal.',
      cta: 'Staff',
      onAction: onOpenStaff,
    },
    {
      done: readiness.active_menu_items_count > 0,
      optional: true,
      label: 'Build Outlet Menu',
      detail:
        readiness.active_menu_items_count > 0
          ? `${readiness.active_menu_items_count} active dish(es) available`
          : 'Optional before linking — can be managed anytime.',
      cta: 'Menu',
      onAction: onOpenMenu,
    },
    {
      done: readiness.active_tables_count > 0,
      optional: !readiness.tables_recommended,
      label: 'Configure Floor Areas & Tables',
      detail:
        readiness.active_tables_count > 0
          ? `${readiness.active_tables_count} table(s) configured`
          : readiness.tables_recommended
            ? 'Recommended for dine-in service.'
            : 'Optional for this outlet format.',
      cta: 'Floorplan',
      onAction: onOpenFloorplan,
    },
  ];

  const requiredSteps = steps.filter((s) => !s.optional);
  const completedRequired = requiredSteps.filter((s) => s.done).length;
  const pct = requiredSteps.length > 0 ? Math.round((completedRequired / requiredSteps.length) * 100) : 100;

  return (
    <Card padding={5}>
      <VStack gap={4} width="100%">
        <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
          <VStack gap={0.5}>
            <Heading level={4}>POS Setup Checklist</Heading>
            <Text size="sm" color="secondary">
              {readiness.ready_for_pairing
                ? 'All required steps are complete. Ready to link your Master Billing PC.'
                : 'Finish the required steps below to unlock Master Station pairing.'}
            </Text>
          </VStack>
          <Badge
            label={`${completedRequired}/${requiredSteps.length} required`}
            variant={readiness.ready_for_pairing ? 'success' : 'info'}
          />
        </HStack>

        <ProgressBar
          label="Required setup progress"
          isLabelHidden
          value={pct}
          variant={readiness.ready_for_pairing ? 'success' : 'accent'}
        />

        <List density="compact" hasDividers>
          {steps.map((step) => (
            <ListItem
              key={step.label}
              startContent={
                <Icon
                  icon={step.done ? CheckCircle2 : Circle}
                  size="sm"
                  color={step.done ? 'success' : 'secondary'}
                />
              }
              label={
                <HStack gap={1.5} vAlign="center">
                  <Text size="sm" weight={step.done ? 'medium' : 'semibold'}>
                    {step.label}
                  </Text>
                  {step.optional && (
                    <Text size="xsm" color="secondary">
                      Optional
                    </Text>
                  )}
                </HStack>
              }
              description={step.detail}
              endContent={
                <Button
                  label={step.done ? 'View' : `Open ${step.cta}`}
                  size="sm"
                  variant={step.done || step.optional ? 'ghost' : 'secondary'}
                  onClick={step.onAction}
                />
              }
            />
          ))}
        </List>
      </VStack>
    </Card>
  );
}

export function OutletOverviewPage({
  api,
  outlet,
  license,
  station,
  readiness,
  onOpenReports,
  onOpenMasterStation,
  onOpenMenu,
  onOpenBilling,
  onOpenStaff,
  onOpenFloorplan,
  onStartOutletSetup,
}: OutletOverviewPageProps) {
  const isWide = useMediaQuery('(min-width: 1024px)', true);

  const [preset, setPreset] = useState<RangePreset>('7d');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('revenue');
  const [mixTab, setMixTab] = useState<MixTab>('channels');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<SalesSummaryResponse | null>(null);
  const [prevSummary, setPrevSummary] = useState<SalesSummaryResponse | null>(null);
  const [items, setItems] = useState<ItemMixRow[]>([]);
  const [tenders, setTenders] = useState<TenderBreakdownRow[]>([]);
  const [shifts, setShifts] = useState<CashShiftReportRow[]>([]);
  const [peakHours, setPeakHours] = useState<PeakHoursResponse | null>(null);

  const range = useMemo(() => resolveRanges(preset), [preset]);
  const compareLabel = useMemo(() => presetComparisonLabel(preset), [preset]);

  const load = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const qs = `?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`;
      const prevQs = `?from=${encodeURIComponent(range.prevFrom)}&to=${encodeURIComponent(range.prevTo)}`;
      const base = `/api/v1/outlets/${outlet.id}/reports`;

      try {
        const [sRes, prevRes, itRes, tdRes, shRes, pkRes] = await Promise.allSettled([
          api.request<SalesSummaryResponse>(`${base}/summary${qs}`),
          api.request<SalesSummaryResponse>(`${base}/summary${prevQs}`),
          api.request<ItemMixRow[]>(`${base}/items${qs}`),
          api.request<TenderBreakdownRow[]>(`${base}/tenders${qs}`),
          api.request<CashShiftReportRow[]>(`${base}/shifts${qs}&limit=10`),
          api.request<PeakHoursResponse>(`${base}/peak-hours${qs}`),
        ]);

        if (sRes.status === 'rejected') {
          throw sRes.reason instanceof Error ? sRes.reason : new Error('Unable to load sales overview.');
        }

        setSummary(sRes.value);
        setPrevSummary(prevRes.status === 'fulfilled' ? prevRes.value : null);
        setItems(itRes.status === 'fulfilled' ? itRes.value : []);
        setTenders(tdRes.status === 'fulfilled' ? tdRes.value : []);
        setShifts(shRes.status === 'fulfilled' ? shRes.value : []);
        setPeakHours(pkRes.status === 'fulfilled' ? pkRes.value : null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load outlet overview.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [api, outlet.id, range.from, range.to, range.prevFrom, range.prevTo],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const stationStatus = station?.status ?? outlet.master_station_status;
  const stationLinked = stationStatus === 'ACTIVE';

  // Build time-series trend points (hourly IST for Today, calendar-filled daily for multi-day)
  const trendData = useMemo<TrendPoint[]>(() => {
    if (!summary) return [];
    if (preset === 'today') {
      const hourMap = new Map<number, { bills: number; gross: number }>();
      for (const cell of peakHours?.cells ?? []) {
        const prev = hourMap.get(cell.hour_ist) ?? { bills: 0, gross: 0 };
        hourMap.set(cell.hour_ist, {
          bills: prev.bills + cell.bill_count,
          gross: prev.gross + cell.gross_sales_minor,
        });
      }
      if (hourMap.size === 0) return [];
      const hours = [...hourMap.keys()];
      const minH = Math.max(0, Math.min(...hours));
      const maxH = Math.min(23, Math.max(...hours));
      const pts: TrendPoint[] = [];
      for (let h = minH; h <= maxH; h += 1) {
        const slot = hourMap.get(h) ?? { bills: 0, gross: 0 };
        pts.push({
          key: String(h),
          axisLabel: formatHourIST(h),
          fullLabel: `${formatShortDate(range.from)} · ${formatHourWindow(h)}`,
          revenueRupees: slot.gross / 100,
          taxRupees: 0,
          bills: slot.bills,
        });
      }
      return pts;
    }

    const dailyMap = new Map(summary.daily.map((d) => [d.date, d]));
    const pts: TrendPoint[] = [];
    for (let i = 0; i < range.spanDays; i += 1) {
      const dateIso = addDaysToIso(range.from, i);
      const hit = dailyMap.get(dateIso);
      pts.push({
        key: dateIso,
        axisLabel: formatShortDate(dateIso),
        fullLabel: formatRangeHeading(dateIso, dateIso),
        revenueRupees: (hit?.gross_sales_minor ?? 0) / 100,
        taxRupees: (hit?.tax_minor ?? 0) / 100,
        bills: hit?.bill_count ?? 0,
      });
    }
    return pts;
  }, [preset, summary, peakHours, range.from, range.spanDays]);

  const peakInsight = useMemo(() => {
    if (preset === 'today') {
      const best = [...(peakHours?.cells ?? [])].sort((a, b) => b.gross_sales_minor - a.gross_sales_minor)[0];
      if (!best || best.gross_sales_minor <= 0) return null;
      return {
        label: 'Peak hour',
        value: formatHourWindow(best.hour_ist),
        amount: best.gross_sales_minor,
      };
    }
    const bestDay = [...(summary?.daily ?? [])].sort((a, b) => b.gross_sales_minor - a.gross_sales_minor)[0];
    if (!bestDay || bestDay.gross_sales_minor <= 0) return null;
    return {
      label: 'Best day',
      value: formatShortDate(bestDay.date),
      amount: bestDay.gross_sales_minor,
    };
  }, [preset, peakHours, summary]);

  const channelSlices = useMemo<MixSlice[]>(() => {
    const rows = summary?.channels ?? [];
    const total = rows.reduce((sum, r) => sum + r.gross_sales_minor, 0);
    return rows.map((r, idx) => {
      const palette = CHART_PALETTE[idx % CHART_PALETTE.length];
      return {
        name: formatChannelLabel(r.channel_code),
        count: r.order_count,
        countLabel: `${r.order_count} bill${r.order_count === 1 ? '' : 's'}`,
        amountMinor: r.gross_sales_minor,
        tipMinor: 0,
        sharePct: total > 0 ? Math.round((r.gross_sales_minor / total) * 100) : 0,
        color: palette.css,
        iconColor: palette.iconColor,
      };
    });
  }, [summary]);

  const paymentSlices = useMemo<MixSlice[]>(() => {
    const rows = tenders
      .filter((t) => t.payment_type === 'PAYMENT' && t.amount_minor > 0)
      .sort((a, b) => b.amount_minor - a.amount_minor);
    const total = rows.reduce((sum, r) => sum + r.amount_minor, 0);
    return rows.map((r, idx) => {
      const palette = CHART_PALETTE[idx % CHART_PALETTE.length];
      return {
        name: formatTenderLabel(r.tender_type),
        count: r.tx_count,
        countLabel: `${r.tx_count} txn${r.tx_count === 1 ? '' : 's'}${r.tip_minor > 0 ? ` · ${formatINR(r.tip_minor)} tip` : ''}`,
        amountMinor: r.amount_minor,
        tipMinor: r.tip_minor,
        sharePct: total > 0 ? Math.round((r.amount_minor / total) * 100) : 0,
        color: palette.css,
        iconColor: palette.iconColor,
      };
    });
  }, [tenders]);

  const refundTotalMinor = useMemo(
    () =>
      tenders
        .filter((t) => t.payment_type === 'REFUND' && t.amount_minor > 0)
        .reduce((sum, t) => sum + t.amount_minor, 0),
    [tenders],
  );

  const activeSlices = mixTab === 'channels' ? channelSlices : paymentSlices;
  const activeMixTotal = activeSlices.reduce((sum, s) => sum + s.amountMinor, 0);

  const topItems = useMemo(
    () => [...items].sort((a, b) => b.gross_minor - a.gross_minor).slice(0, 8),
    [items],
  );

  const topItemMaxGross = useMemo(
    () => Math.max(1, ...(topItems.map((i) => i.gross_minor))),
    [topItems],
  );

  const totalVoidedItems = useMemo(
    () => items.reduce((sum, i) => sum + i.void_count, 0),
    [items],
  );

  const latestShift = shifts[0] ?? null;

  const hasSales = Boolean(summary && (summary.bill_count > 0 || summary.daily.length > 0));
  const showSetupChecklist = Boolean(readiness && (!readiness.ready_for_pairing || !stationLinked));

  const exceptionItems = useMemo(() => {
    const list: Array<{ label: string; detail: string; value: string; dot: 'warning' | 'error' }> = [];
    if (!summary) return list;
    if (summary.cancelled_count > 0) {
      list.push({
        label: 'Cancelled bills',
        detail: 'Excluded from gross revenue',
        value: String(summary.cancelled_count),
        dot: 'warning',
      });
    }
    if (refundTotalMinor > 0) {
      list.push({
        label: 'Refunds issued',
        detail: 'Completed payment reversals',
        value: formatINR(refundTotalMinor),
        dot: 'error',
      });
    }
    if (totalVoidedItems > 0) {
      list.push({
        label: 'Voided KOT items',
        detail: 'Items voided after firing',
        value: String(totalVoidedItems),
        dot: 'warning',
      });
    }
    if (summary.total_variance_minor !== 0) {
      list.push({
        label: 'Cash variance',
        detail: 'Closed shift discrepancy',
        value: formatINR(summary.total_variance_minor),
        dot: summary.total_variance_minor < 0 ? 'error' : 'warning',
      });
    }
    return list;
  }, [summary, refundTotalMinor, totalVoidedItems]);

  const topItemColumns: TableColumn<ItemMixRow>[] = [
    {
      key: 'item_name',
      header: 'Item',
      width: proportional(1.8, { minWidth: 180 }),
      renderCell: (row) => (
        <VStack gap={0.5}>
          <HStack gap={1.5} vAlign="center">
            <StatusDot
              variant={
                row.dietary_type === 'VEG' ? 'success' : row.dietary_type === 'EGG' ? 'warning' : 'error'
              }
              label={row.dietary_type === 'NON_VEG' ? 'Non-veg' : row.dietary_type === 'EGG' ? 'Egg' : 'Veg'}
            />
            <Text weight="medium" maxLines={1}>
              {row.item_name}
            </Text>
          </HStack>
          {row.category_name && (
            <Text size="xsm" color="secondary" maxLines={1}>
              {row.category_name}
            </Text>
          )}
        </VStack>
      ),
    },
    {
      key: 'quantity_thousandths',
      header: 'Sold',
      width: pixel(76),
      align: 'end',
      renderCell: (row) => <Text hasTabularNumbers>{formatQty(row.quantity_thousandths)}</Text>,
    },
    {
      key: 'gross_minor',
      header: 'Revenue',
      width: pixel(120),
      align: 'end',
      renderCell: (row) => (
        <Text weight="semibold" hasTabularNumbers>
          {formatINR(row.gross_minor)}
        </Text>
      ),
    },
    {
      key: 'share',
      header: 'Mix',
      width: pixel(110),
      renderCell: (row) => {
        const pct = Math.max(2, Math.round((row.gross_minor / topItemMaxGross) * 100));
        return <ProgressBar label={`${row.item_name} share`} isLabelHidden value={pct} variant="accent" />;
      },
    },
    {
      key: 'void_count',
      header: 'Voids',
      width: pixel(70),
      align: 'end',
      renderCell: (row) =>
        row.void_count > 0 ? (
          <HStack gap={1} vAlign="center" justify="end">
            <StatusDot variant="warning" label={`${row.void_count} voided`} />
            <Text size="sm" hasTabularNumbers>
              {row.void_count}
            </Text>
          </HStack>
        ) : (
          <Text size="sm" color="secondary" hasTabularNumbers>
            0
          </Text>
        ),
    },
  ];

  const licenseNeedsAttention = ['GRACE_PERIOD', 'EXPIRED', 'SUSPENDED', 'PENDING_ACTIVATION'].includes(license.status);
  const licenseExpiringSoon = license.status === 'ACTIVE' && license.days_remaining <= 7;

  const renderOutletHealthCard = () => (
    <Card padding={5}>
      <VStack gap={4} width="100%">
        <HStack justify="between" vAlign="center" width="100%">
          <Heading level={4}>Outlet Health</Heading>
          <Text type="code" size="xsm" color="secondary">
            {outlet.outlet_code}
          </Text>
        </HStack>

        <List density="compact" hasDividers>
          <ListItem
            startContent={<Icon icon={MonitorSmartphone} size="sm" color="secondary" />}
            label="Billing Terminal"
            description={
              station?.last_seen_at
                ? `Last seen ${formatISTDateTime(station.last_seen_at)}`
                : station?.hostname || 'No device paired yet'
            }
            endContent={
              <HStack gap={1.5} vAlign="center">
                <StatusDot
                  variant={stationStatus === 'ACTIVE' ? 'success' : stationStatus === 'REVOKED' ? 'error' : 'neutral'}
                  label={stationStatus === 'ACTIVE' ? 'Live' : stationStatus === 'REVOKED' ? 'Revoked' : 'Unpaired'}
                />
                <Text size="sm" weight="medium">
                  {stationStatus === 'ACTIVE' ? 'Live' : stationStatus === 'REVOKED' ? 'Revoked' : 'Unpaired'}
                </Text>
              </HStack>
            }
          />
          <ListItem
            startContent={<Icon icon={ShieldCheck} size="sm" color="secondary" />}
            label="License Plan"
            description={license.plan_name || licenseStatusLabel(license.status)}
            endContent={
              licenseNeedsAttention || licenseExpiringSoon ? (
                <Badge
                  label={
                    license.status === 'ACTIVE'
                      ? `${license.days_remaining}d left`
                      : licenseStatusLabel(license.status)
                  }
                  variant={
                    license.status === 'EXPIRED' || license.status === 'SUSPENDED'
                      ? 'error'
                      : license.status === 'PENDING_ACTIVATION'
                        ? 'info'
                        : 'warning'
                  }
                />
              ) : (
                <Text size="sm" hasTabularNumbers color="secondary">
                  {license.days_remaining}d left
                </Text>
              )
            }
          />
          <ListItem
            startContent={<Icon icon={Wallet} size="sm" color="secondary" />}
            label="Cash Shift"
            description={
              latestShift
                ? `${latestShift.opened_by_name} · ${formatISTDateTime(latestShift.opened_at)}`
                : 'No shift recorded in range'
            }
            endContent={
              latestShift ? (
                <HStack gap={1.5} vAlign="center">
                  <StatusDot
                    variant={latestShift.status === 'OPEN' ? 'accent' : 'neutral'}
                    label={latestShift.status === 'OPEN' ? 'Open' : 'Closed'}
                  />
                  <Text size="sm">{latestShift.status === 'OPEN' ? 'Open' : 'Closed'}</Text>
                </HStack>
              ) : (
                <Text size="sm" color="secondary">
                  —
                </Text>
              )
            }
          />
          <ListItem
            startContent={<Icon icon={UtensilsCrossed} size="sm" color="secondary" />}
            label="Menu & Tables"
            description={`${readiness?.active_menu_items_count ?? 0} active dishes`}
            endContent={
              <Text size="sm" color="secondary" hasTabularNumbers>
                {readiness?.active_tables_count ?? 0} tables
              </Text>
            }
          />
          <ListItem
            startContent={<Icon icon={Users} size="sm" color="secondary" />}
            label="Active Staff"
            description="Assigned to this outlet"
            endContent={
              <Text size="sm" weight="medium" hasTabularNumbers>
                {readiness?.active_staff_count ?? 0}
              </Text>
            }
          />
        </List>

        <Divider />

        <HStack gap={2} wrap="wrap">
          <Button label="Menu" size="sm" variant="secondary" onClick={onOpenMenu} />
          <Button
            label={stationLinked ? 'Master PC' : 'Link PC'}
            size="sm"
            variant={stationLinked ? 'secondary' : 'primary'}
            onClick={onOpenMasterStation}
          />
          <Button label="Billing" size="sm" variant="ghost" onClick={onOpenBilling} />
        </HStack>
      </VStack>
    </Card>
  );

  const wrapAsymmetric = (primary: ReactNode, secondary: ReactNode) => {
    if (!isWide) {
      return (
        <Grid columns={1} gap={4}>
          {primary}
          {secondary}
        </Grid>
      );
    }
    return (
      <Grid columns={3} gap={4}>
        <GridSpan columns={2}>{primary}</GridSpan>
        <GridSpan columns={1}>{secondary}</GridSpan>
      </Grid>
    );
  };

  const chartStroke =
    trendMetric === 'revenue'
      ? 'var(--color-data-categorical-blue, #0171E3)'
      : 'var(--color-data-categorical-teal, #08A3A3)';

  return (
    <VStack gap={6} width="100%">
      {/* Command Bar */}
      <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <VStack gap={0.5}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight="semibold">{formatRangeHeading(range.from, range.to)}</Text>
            <Text color="secondary">·</Text>
            <HStack gap={1.5} vAlign="center">
              <StatusDot
                variant={stationStatus === 'ACTIVE' ? 'success' : stationStatus === 'REVOKED' ? 'error' : 'neutral'}
                label={stationStatus === 'ACTIVE' ? 'Terminal live' : stationStatus === 'REVOKED' ? 'Terminal revoked' : 'Terminal unpaired'}
                isPulsing={stationStatus === 'ACTIVE'}
              />
              <Text size="sm" color="secondary">
                {stationStatus === 'ACTIVE'
                  ? station?.hostname
                    ? `${station.hostname} online`
                    : 'Billing PC live'
                  : stationStatus === 'REVOKED'
                    ? 'Terminal revoked'
                    : 'Billing PC unpaired'}
              </Text>
            </HStack>
          </HStack>
          <Text type="supporting" size="xsm" color="secondary">
            All figures in IST · {outlet.city}, {outlet.state_name}
          </Text>
        </VStack>

        <HStack gap={2} vAlign="center" wrap="wrap">
          <SegmentedControl
            label="Overview date range"
            size="sm"
            value={preset}
            onChange={(v) => setPreset(v as RangePreset)}
          >
            <SegmentedControlItem label="Today" value="today" />
            <SegmentedControlItem label="7 Days" value="7d" />
            <SegmentedControlItem label="30 Days" value="30d" />
            <SegmentedControlItem label="This Month" value="month" />
          </SegmentedControl>
          <IconButton
            icon={<Icon icon={RefreshCw} size="sm" />}
            label="Refresh overview"
            tooltip="Refresh data"
            size="sm"
            variant="secondary"
            isLoading={refreshing}
            onClick={() => void load(true)}
          />
          <Button
            label="Full Reports"
            size="sm"
            variant="secondary"
            icon={<Icon icon={ArrowUpRight} size="sm" />}
            onClick={onOpenReports}
          />
        </HStack>
      </HStack>

      {error && (
        <Banner
          status="error"
          title="Could not load sales overview"
          description={error}
          endContent={
            <Button label="Retry" size="sm" variant="secondary" onClick={() => void load(true)} />
          }
        />
      )}

      {loading && !summary ? (
        <OverviewSkeleton />
      ) : !hasSales ? (
        <VStack gap={6} width="100%">
          {/* Quick readiness metrics even before first bill */}
          <Grid columns={{ minWidth: 200, max: 4, repeat: 'fit' }} gap={4}>
            <KpiMetricCard
              label="Billing Terminal"
              value={stationStatus === 'ACTIVE' ? 'Live' : stationStatus === 'REVOKED' ? 'Revoked' : 'Unpaired'}
              icon={MonitorSmartphone}
              delta={null}
              compareLabel=""
              caption={station?.hostname || 'Pair Master PC to sync bills'}
            />
            <KpiMetricCard
              label="License Status"
              value={licenseStatusLabel(license.status)}
              icon={ShieldCheck}
              delta={null}
              compareLabel=""
              caption={license.plan_name ? `${license.plan_name} · ${license.days_remaining}d left` : 'POS billing license'}
            />
            <KpiMetricCard
              label="Menu Catalog"
              value={String(readiness?.active_menu_items_count ?? 0)}
              icon={UtensilsCrossed}
              delta={null}
              compareLabel=""
              caption={`${readiness?.active_tables_count ?? 0} tables configured`}
            />
            <KpiMetricCard
              label="Active Staff"
              value={String(readiness?.active_staff_count ?? 0)}
              icon={Users}
              delta={null}
              compareLabel=""
              caption={`${readiness?.enabled_channels_count ?? 0} order channels enabled`}
            />
          </Grid>

          <Card padding={8}>
            <EmptyState
              title="No sales synced for this period"
              description={
                stationLinked
                  ? 'Settled bills from your Master Billing PC will automatically stream here along with trends, channel mix, and top-selling dishes.'
                  : 'Link your Master Billing PC to start tracking live sales, GST totals, payment tenders, and menu performance.'
              }
              icon={<Icon icon={BarChart3} size="lg" />}
              actions={
                stationLinked ? (
                  <HStack gap={2} wrap="wrap" justify="center">
                    {(readiness?.active_menu_items_count ?? 0) === 0 ? (
                      <Button label="Set up Menu" variant="primary" onClick={onOpenMenu} />
                    ) : (
                      <Button label="Open Reports" variant="primary" onClick={onOpenReports} />
                    )}
                    <Button label="Check Master PC" variant="secondary" onClick={onOpenMasterStation} />
                  </HStack>
                ) : (
                  <Button label="Link Billing PC" variant="primary" onClick={onOpenMasterStation} />
                )
              }
            />
          </Card>

          {showSetupChecklist && readiness && (
            <SetupChecklistCard
              readiness={readiness}
              license={license}
              onStartOutletSetup={onStartOutletSetup}
              onOpenBilling={onOpenBilling}
              onOpenStaff={onOpenStaff}
              onOpenMenu={onOpenMenu}
              onOpenFloorplan={onOpenFloorplan}
            />
          )}
        </VStack>
      ) : summary ? (
        <VStack gap={6} width="100%">
          {/* Band 1: 4-Card KPI Scorecard */}
          <Grid columns={{ minWidth: 210, max: 4, repeat: 'fit' }} gap={4}>
            <KpiMetricCard
              label="Gross Sales"
              value={formatINR(summary.gross_sales_minor)}
              icon={IndianRupee}
              delta={prevSummary ? computeDelta(summary.gross_sales_minor, prevSummary.gross_sales_minor) : null}
              compareLabel={compareLabel}
              caption={`Tax ${formatINR(summary.tax_total_minor)} · Charges ${formatINR(summary.charges_total_minor)}`}
            />
            <KpiMetricCard
              label="Net Sales (ex-GST)"
              value={formatINR(summary.net_sales_minor)}
              icon={BarChart3}
              delta={prevSummary ? computeDelta(summary.net_sales_minor, prevSummary.net_sales_minor) : null}
              compareLabel={compareLabel}
              caption={
                summary.discount_total_minor > 0
                  ? `Discounts ${formatINR(summary.discount_total_minor)}`
                  : 'No discounts applied'
              }
            />
            <KpiMetricCard
              label="Total Bills"
              value={String(summary.bill_count)}
              icon={Receipt}
              delta={prevSummary ? computeDelta(summary.bill_count, prevSummary.bill_count) : null}
              compareLabel={compareLabel}
              caption={
                summary.cancelled_count > 0
                  ? `${summary.cancelled_count} cancelled excluded`
                  : 'Zero cancellations'
              }
            />
            <KpiMetricCard
              label="Average Ticket"
              value={formatINR(summary.avg_bill_minor)}
              icon={CreditCard}
              delta={prevSummary ? computeDelta(summary.avg_bill_minor, prevSummary.avg_bill_minor) : null}
              compareLabel={compareLabel}
              caption={
                peakInsight
                  ? `${peakInsight.label}: ${peakInsight.value}`
                  : summary.total_variance_minor !== 0
                    ? `Cash variance ${formatINR(summary.total_variance_minor)}`
                    : 'Balanced cash shifts'
              }
            />
          </Grid>

          {/* Band 2: Sales Trend Chart (2 cols) + Revenue Mix Donut (1 col) */}
          {wrapAsymmetric(
            <Card padding={5} height="100%">
              <VStack gap={4} width="100%">
                <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                  <VStack gap={0.5}>
                    <Heading level={4}>
                      {preset === 'today' ? 'Hourly Sales (IST)' : 'Daily Sales Trend'}
                    </Heading>
                    <Text type="supporting" size="xsm" color="secondary">
                      {preset === 'today'
                        ? 'Revenue and order rhythm across service hours'
                        : `${range.spanDays}-day performance across settled bills`}
                    </Text>
                  </VStack>
                  <SegmentedControl
                    label="Chart metric"
                    size="sm"
                    value={trendMetric}
                    onChange={(v) => setTrendMetric(v as TrendMetric)}
                  >
                    <SegmentedControlItem label="Revenue" value="revenue" />
                    <SegmentedControlItem label="Bills" value="bills" />
                  </SegmentedControl>
                </HStack>

                {trendData.length === 0 ? (
                  <EmptyState
                    isCompact
                    title="No trend points yet"
                    description="Synced invoices will populate this chart automatically."
                    icon={<Icon icon={Clock} size="md" />}
                  />
                ) : (
                  <VStack width="100%" height={260}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="rasavaSalesFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={chartStroke} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={chartStroke} stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          stroke="var(--color-border, rgba(0,0,0,0.08))"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="axisLabel"
                          tick={{ fill: 'var(--color-text-secondary, #666)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={24}
                        />
                        <YAxis
                          width={56}
                          tick={{ fill: 'var(--color-text-secondary, #666)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                          tickFormatter={(v: number) =>
                            trendMetric === 'revenue' ? formatCompactINR(v) : String(v)
                          }
                        />
                        <Tooltip
                          content={<SalesChartTooltip metric={trendMetric} />}
                          cursor={{ stroke: 'var(--color-border-emphasized, #999)', strokeWidth: 1 }}
                        />
                        <Area
                          type="monotone"
                          dataKey={trendMetric === 'revenue' ? 'revenueRupees' : 'bills'}
                          stroke={chartStroke}
                          strokeWidth={2}
                          fill="url(#rasavaSalesFill)"
                          activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-background-surface, #fff)' }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </VStack>
                )}

                <Divider />

                <MetadataList orientation="horizontal">
                  <MetadataListItem label={peakInsight?.label ?? 'Peak'}>
                    <Text size="sm" weight="medium" hasTabularNumbers>
                      {peakInsight ? `${peakInsight.value} · ${formatINR(peakInsight.amount)}` : '—'}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Total GST">
                    <Text size="sm" weight="medium" hasTabularNumbers>
                      {formatINR(summary.tax_total_minor)}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Discounts">
                    <Text size="sm" weight="medium" hasTabularNumbers>
                      {formatINR(summary.discount_total_minor)}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Cash Variance">
                    <Text size="sm" weight="medium" hasTabularNumbers>
                      {formatINR(summary.total_variance_minor)}
                    </Text>
                  </MetadataListItem>
                </MetadataList>
              </VStack>
            </Card>,

            <Card padding={5} height="100%">
              <VStack gap={4} width="100%">
                <HStack justify="between" vAlign="center" gap={2} wrap="wrap" width="100%">
                  <Heading level={4}>Revenue Mix</Heading>
                  <SegmentedControl
                    label="Breakdown view"
                    size="sm"
                    value={mixTab}
                    onChange={(v) => setMixTab(v as MixTab)}
                  >
                    <SegmentedControlItem label="Channels" value="channels" />
                    <SegmentedControlItem label="Payments" value="payments" />
                  </SegmentedControl>
                </HStack>

                {activeSlices.length === 0 ? (
                  <EmptyState
                    isCompact
                    title={mixTab === 'channels' ? 'No channel data' : 'No payments yet'}
                    description="Settled transactions will appear here once synced."
                  />
                ) : (
                  <VStack gap={3} width="100%">
                    <VStack width="100%" height={180}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={activeSlices}
                            dataKey="amountMinor"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={56}
                            outerRadius={78}
                            paddingAngle={2}
                            strokeWidth={0}
                          >
                            {activeSlices.map((slice) => (
                              <Cell key={slice.name} fill={slice.color} />
                            ))}
                            <Label
                              value={formatCompactINR(activeMixTotal / 100)}
                              position="center"
                              fill="var(--color-text-primary, #111)"
                              fontSize={18}
                              fontWeight={600}
                            />
                          </Pie>
                          <Tooltip content={<MixTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </VStack>

                    <List density="compact" hasDividers>
                      {activeSlices.slice(0, 5).map((slice) => (
                        <ListItem
                          key={slice.name}
                          startContent={<Icon icon={Circle} size="xsm" color={slice.iconColor} />}
                          label={slice.name}
                          description={`${slice.countLabel} · ${slice.sharePct}%`}
                          endContent={
                            <Text size="sm" weight="semibold" hasTabularNumbers>
                              {formatINR(slice.amountMinor)}
                            </Text>
                          }
                        />
                      ))}
                    </List>
                  </VStack>
                )}
              </VStack>
            </Card>,
          )}

          {/* Band 3: Top Items Table (2 cols) + Outlet Health & Exceptions (1 col) */}
          {wrapAsymmetric(
            <Card padding={5} height="100%">
              <VStack gap={4} width="100%">
                <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <VStack gap={0.5}>
                    <Heading level={4}>Top Selling Items</Heading>
                    <Text type="supporting" size="xsm" color="secondary">
                      Ranked by revenue across {items.length} sold item{items.length === 1 ? '' : 's'}
                    </Text>
                  </VStack>
                  <Button label="View all items" size="sm" variant="ghost" onClick={onOpenReports} />
                </HStack>

                {topItems.length === 0 ? (
                  <EmptyState
                    isCompact
                    title="No item mix recorded"
                    description="Line-item sales appear once bills sync from your terminal."
                  />
                ) : (
                  <Table<ItemMixRow>
                    data={topItems}
                    columns={topItemColumns}
                    idKey="item_name"
                    density="compact"
                    dividers="rows"
                    hasHover
                  />
                )}
              </VStack>
            </Card>,

            <VStack gap={4} width="100%">
              {renderOutletHealthCard()}

              {exceptionItems.length > 0 && (
                <Card padding={5}>
                  <VStack gap={3} width="100%">
                    <HStack justify="between" vAlign="center" width="100%">
                      <HStack gap={1.5} vAlign="center">
                        <Icon icon={AlertTriangle} size="sm" color="warning" />
                        <Heading level={5}>Attention Needed</Heading>
                      </HStack>
                      <Button label="Inspect" size="sm" variant="ghost" onClick={onOpenReports} />
                    </HStack>
                    <List density="compact" hasDividers>
                      {exceptionItems.map((ex) => (
                        <ListItem
                          key={ex.label}
                          startContent={<StatusDot variant={ex.dot} label={ex.label} />}
                          label={ex.label}
                          description={ex.detail}
                          endContent={
                            <StackItem>
                              <Text size="sm" weight="semibold" hasTabularNumbers>
                                {ex.value}
                              </Text>
                            </StackItem>
                          }
                        />
                      ))}
                    </List>
                  </VStack>
                </Card>
              )}
            </VStack>,
          )}

          {/* Setup checklist only when not fully ready / paired */}
          {showSetupChecklist && readiness && (
            <SetupChecklistCard
              readiness={readiness}
              license={license}
              onStartOutletSetup={onStartOutletSetup}
              onOpenBilling={onOpenBilling}
              onOpenStaff={onOpenStaff}
              onOpenMenu={onOpenMenu}
              onOpenFloorplan={onOpenFloorplan}
            />
          )}
        </VStack>
      ) : null}
    </VStack>
  );
}
