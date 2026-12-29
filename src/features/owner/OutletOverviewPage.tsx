import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  MonitorSmartphoneIcon,
  PackageIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShoppingCartIcon,
  StoreIcon,
  WalletIcon,
} from '@/components/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ComingUpList, type ComingUpItem } from '@/components/analytics/ComingUpList';
import { KpiStrip, type KpiMetric } from '@/components/analytics/KpiStrip';
import { NeedItem, OutletNeedsList } from '@/components/analytics/OutletNeedsList';
import { Bar, BarChart } from '@/components/kino/bar-chart';
import {
  ChartGrid,
  ChartLegend,
  ChartTooltip,
  ChartXAxis,
  ChartYAxis,
} from '@/components/kino/chart';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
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
import {
  buildSalesBuckets,
  currentISTTimeLabel,
  formatCompactRupees,
  formatRupeesWhole,
  getDateWindow,
  paiseToRupees,
  percentDelta,
  todayIST,
  type OverviewRangePreset,
} from '@/lib/date-ranges';
import { daysBetween, formatDate } from '@/lib/dates';
import {
  formatINR,
  formatISTDate,
  getErrorMessage,
  licenseStatusLabel,
  type RasavaApiClient,
} from '@/lib/index';
import type { WebRouteId } from '@/lib/navigation';
import type { ChartConfig, ChartDatum } from '@/lib/chart-math';
import type {
  CashShiftReportRow,
  LeakageReportResponse,
  OutletDto,
  PurchaseOrderSummaryDto,
  SalesSummaryResponse,
  StockValuationResponse,
  ZReportRow,
} from '@/lib/types';

const RANGE_OPTIONS: Array<{ value: OverviewRangePreset; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '4w', label: '4W' },
  { value: '12m', label: '12M' },
];

const INR_WHOLE: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
};

const INT_FMT: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
};

function formatStationStatus(status: string): string {
  switch (status.toUpperCase()) {
    case 'UNPAIRED':
    case 'UNLINKED':
      return 'not linked';
    case 'REVOKED':
      return 'revoked';
    case 'PENDING':
      return 'waiting to connect';
    default:
      return status.replaceAll('_', ' ').toLowerCase();
  }
}

function formatPoStatus(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function relativeDaysLabel(targetIso: string): string {
  const diff = daysBetween(todayIST(), targetIso.slice(0, 10));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1) return `In ${diff} days`;
  if (diff === -1) return 'Yesterday';
  return `${Math.abs(diff)}d ago`;
}

function formatDayHeading(iso: string): string {
  return formatDate(iso.slice(0, 10), 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function signedDeltaLabel(cur: number, prev: number, isCurrency: boolean): string {
  if (prev === 0 && cur === 0) return 'No change';
  const diff = cur - prev;
  const abs = Math.abs(diff);
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  const fmt = isCurrency ? formatRupeesWhole : (v: number) => Math.round(v).toLocaleString('en-IN');
  if (diff === 0) return `No change from ${fmt(prev)}`;
  return `${sign}${fmt(abs)} from ${fmt(prev)}`;
}

export function OutletOverviewPage({
  api,
  outlet,
  onNavigate,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
  onNavigate: (route: WebRouteId) => void;
}) {
  const [range, setRange] = useState<OverviewRangePreset>('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string>(() => currentISTTimeLabel());
  const [reloadTick, setReloadTick] = useState(0);

  const [currentSummary, setCurrentSummary] = useState<SalesSummaryResponse | null>(null);
  const [previousSummary, setPreviousSummary] = useState<SalesSummaryResponse | null>(null);
  const [stockVal, setStockVal] = useState<StockValuationResponse | null>(null);
  const [shifts, setShifts] = useState<CashShiftReportRow[]>([]);
  const [leakage, setLeakage] = useState<LeakageReportResponse | null>(null);
  const [zReports, setZReports] = useState<ZReportRow[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderSummaryDto[]>([]);

  const windowSpec = useMemo(() => getDateWindow(range), [range]);

  const loadData = useCallback(
    async (signal: AbortSignal) => {
      if (!outlet) return;
      setLoading(true);
      setError(null);

      try {
        const oid = outlet.id;
        const curQ = `from=${windowSpec.from}&to=${windowSpec.to}`;
        const prevQ = `from=${windowSpec.prevFrom}&to=${windowSpec.prevTo}`;
        const zQ = `from=${getDateWindow('30d').from}&to=${todayIST()}&limit=6`;

        const [curRes, prevRes, stockRes, shiftsRes, leakRes, zRes, poRes] =
          await Promise.allSettled([
            api.request<SalesSummaryResponse>(`/api/v1/outlets/${oid}/reports/summary?${curQ}`, { signal }),
            api.request<SalesSummaryResponse>(`/api/v1/outlets/${oid}/reports/summary?${prevQ}`, { signal }),
            api.request<StockValuationResponse>(`/api/v1/outlets/${oid}/reports/stock-valuation`, { signal }),
            api.request<CashShiftReportRow[]>(`/api/v1/outlets/${oid}/reports/shifts?${curQ}&limit=20`, { signal }),
            api.request<LeakageReportResponse>(`/api/v1/outlets/${oid}/reports/leakage?${curQ}`, { signal }),
            api.request<ZReportRow[]>(`/api/v1/outlets/${oid}/reports/z-reports?${zQ}`, { signal }),
            api.request<PurchaseOrderSummaryDto[]>(`/api/v1/outlets/${oid}/procurement/purchase-orders`, { signal }),
          ]);

        if (signal.aborted) return;

        if (curRes.status === 'rejected') {
          setError(getErrorMessage(curRes.reason, 'Could not load sales overview.'));
          setCurrentSummary(null);
        } else {
          setCurrentSummary(curRes.value);
        }

        setPreviousSummary(prevRes.status === 'fulfilled' ? prevRes.value : null);
        setStockVal(stockRes.status === 'fulfilled' ? stockRes.value : null);
        setShifts(shiftsRes.status === 'fulfilled' ? shiftsRes.value : []);
        setLeakage(leakRes.status === 'fulfilled' ? leakRes.value : null);
        setZReports(zRes.status === 'fulfilled' ? zRes.value : []);
        setPurchaseOrders(poRes.status === 'fulfilled' && Array.isArray(poRes.value) ? poRes.value : []);
        setUpdatedAt(currentISTTimeLabel());
      } catch (err) {
        if (!signal.aborted) {
          setError(getErrorMessage(err, 'Unable to load outlet overview.'));
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [api, outlet, windowSpec],
  );

  useEffect(() => {
    setCurrentSummary(null);
    setPreviousSummary(null);
    setStockVal(null);
    setShifts([]);
    setLeakage(null);
    setZReports([]);
    setPurchaseOrders([]);
    setError(null);
  }, [outlet?.id]);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, reloadTick]);

  // Buckets for both current & previous periods (aligned index-by-index).
  const currentBuckets = useMemo(
    () =>
      buildSalesBuckets(
        windowSpec.from,
        windowSpec.to,
        currentSummary?.daily ?? [],
        windowSpec.granularity,
      ),
    [windowSpec, currentSummary],
  );

  const previousBuckets = useMemo(
    () =>
      buildSalesBuckets(
        windowSpec.prevFrom,
        windowSpec.prevTo,
        previousSummary?.daily ?? [],
        windowSpec.granularity,
      ),
    [windowSpec, previousSummary],
  );

  const comparisonData = useMemo<ChartDatum[]>(() => {
    return currentBuckets.map((bucket, idx) => ({
      bucket: bucket.key,
      label: bucket.label,
      longLabel: bucket.longLabel,
      previous: paiseToRupees(previousBuckets[idx]?.grossMinor ?? 0),
      current: paiseToRupees(bucket.grossMinor),
      previousLabel: previousBuckets[idx]?.longLabel ?? '',
    }));
  }, [currentBuckets, previousBuckets]);

  const comparisonConfig = useMemo<ChartConfig>(
    () => ({
      previous: { label: windowSpec.prevLabel, color: 'var(--chart-4)' },
      current: { label: windowSpec.curLabel, color: 'var(--chart-1)' },
    }),
    [windowSpec.prevLabel, windowSpec.curLabel],
  );

  const hasChannelSeries = useMemo(
    () => currentBuckets.some((b) => b.hasChannelSplit),
    [currentBuckets],
  );

  const movementData = useMemo<ChartDatum[]>(() => {
    return currentBuckets.map((bucket) =>
      hasChannelSeries
        ? {
            bucket: bucket.key,
            label: bucket.label,
            longLabel: bucket.longLabel,
            dine_in: paiseToRupees(bucket.dineInMinor),
            takeaway: paiseToRupees(bucket.takeawayMinor),
            delivery: paiseToRupees(bucket.deliveryMinor),
          }
        : {
            bucket: bucket.key,
            label: bucket.label,
            longLabel: bucket.longLabel,
            net: paiseToRupees(bucket.netMinor),
            tax: paiseToRupees(bucket.taxMinor),
          },
    );
  }, [currentBuckets, hasChannelSeries]);

  const movementConfig = useMemo<ChartConfig>((): ChartConfig => {
    if (hasChannelSeries) {
      return {
        dine_in: { label: 'Dine-in', color: 'var(--chart-1)' },
        takeaway: { label: 'Takeaway', color: 'var(--chart-2)' },
        delivery: { label: 'Delivery', color: 'var(--chart-3)' },
      };
    }
    return {
      net: { label: 'Net sales', color: 'var(--chart-1)' },
      tax: { label: 'GST collected', color: 'var(--chart-2)' },
    };
  }, [hasChannelSeries]);

  // Subtle insight note right-aligned inside hero chart legend row.
  const chartInsight = useMemo(() => {
    if (!currentSummary || currentSummary.gross_sales_minor <= 0) return null;
    const peak = currentBuckets.reduce(
      (best, cur) => (cur.grossMinor > best.grossMinor ? cur : best),
      currentBuckets[0]!,
    );
    if (!peak || peak.grossMinor <= 0) return null;
    const share = Math.round((peak.grossMinor / currentSummary.gross_sales_minor) * 100);
    return `Peak ${windowSpec.granularity === 'month' ? 'month' : 'day'} (${peak.label}) accounts for ${share}% of revenue.`;
  }, [currentSummary, currentBuckets, windowSpec.granularity]);

  // Top 4 KPIs (inside hero card)
  const heroMetrics = useMemo<KpiMetric[]>(() => {
    const curGross = paiseToRupees(currentSummary?.gross_sales_minor);
    const prevGross = paiseToRupees(previousSummary?.gross_sales_minor);
    const curNet = paiseToRupees(currentSummary?.net_sales_minor);
    const prevNet = paiseToRupees(previousSummary?.net_sales_minor);
    const curBills = currentSummary?.bill_count ?? 0;
    const prevBills = previousSummary?.bill_count ?? 0;
    const curCancelled = currentSummary?.cancelled_count ?? 0;
    const prevCancelled = previousSummary?.cancelled_count ?? 0;
    const avgBill = paiseToRupees(currentSummary?.avg_bill_minor);

    return [
      {
        id: 'gross-sales',
        label: 'Gross sales',
        value: curGross,
        format: INR_WHOLE,
        trendPercent: previousSummary ? percentDelta(curGross, prevGross) : null,
        subtitle: previousSummary
          ? signedDeltaLabel(curGross, prevGross, true)
          : `${curBills.toLocaleString('en-IN')} settled bills`,
      },
      {
        id: 'net-sales',
        label: 'Net sales',
        value: curNet,
        format: INR_WHOLE,
        trendPercent: previousSummary ? percentDelta(curNet, prevNet) : null,
        subtitle: previousSummary
          ? signedDeltaLabel(curNet, prevNet, true)
          : 'Excluding GST',
      },
      {
        id: 'total-bills',
        label: 'Bills settled',
        value: curBills,
        format: INT_FMT,
        subtitle: previousSummary
          ? `${signedDeltaLabel(curBills, prevBills, false)} · avg ${formatRupeesWhole(avgBill)}`
          : `Avg bill ${formatRupeesWhole(avgBill)}`,
      },
      {
        id: 'cancelled-bills',
        label: 'Cancellations',
        value: curCancelled,
        format: INT_FMT,
        invertTrend: true,
        trendPercent: previousSummary ? percentDelta(curCancelled, prevCancelled) : null,
        subtitle: previousSummary
          ? signedDeltaLabel(curCancelled, prevCancelled, false)
          : `${curCancelled === 0 ? 'None in this period' : 'Voided invoices'}`,
      },
    ];
  }, [currentSummary, previousSummary]);

  // Bottom 5-column breakdown metrics
  const breakdownMetrics = useMemo<KpiMetric[]>(() => {
    const net = paiseToRupees(currentSummary?.net_sales_minor);
    const tax = paiseToRupees(currentSummary?.tax_total_minor);
    const disc = paiseToRupees(currentSummary?.discount_total_minor);
    const charges = paiseToRupees(currentSummary?.charges_total_minor);
    const variance = paiseToRupees(currentSummary?.total_variance_minor);
    const gross = currentSummary?.gross_sales_minor ?? 0;

    return [
      {
        id: 'bd-net',
        label: 'Net sales',
        value: net,
        format: INR_WHOLE,
        swatchColor: 'var(--chart-1)',
        subtitle:
          gross > 0
            ? `${Math.round(((currentSummary?.net_sales_minor ?? 0) / gross) * 100)}% of gross sales`
            : 'After GST',
      },
      {
        id: 'bd-tax',
        label: 'GST collected',
        value: tax,
        format: INR_WHOLE,
        swatchColor: 'var(--chart-2)',
        subtitle:
          gross > 0
            ? `${Math.round(((currentSummary?.tax_total_minor ?? 0) / gross) * 100)}% effective share`
            : 'CGST + SGST',
      },
      {
        id: 'bd-discount',
        label: 'Discounts',
        value: disc,
        format: INR_WHOLE,
        swatchColor: 'var(--chart-3)',
        subtitle: disc > 0 ? 'Applied on bills' : 'No discounts',
      },
      {
        id: 'bd-charges',
        label: 'Service & packing',
        value: charges,
        format: INR_WHOLE,
        swatchColor: 'var(--chart-5)',
        subtitle: charges > 0 ? 'Additional charges' : 'None collected',
      },
      {
        id: 'bd-variance',
        label: 'Cash variance',
        value: variance,
        format: INR_WHOLE,
        swatchColor: 'var(--chart-4)',
        valueClassName:
          variance < 0
            ? 'text-destructive'
            : variance > 0
              ? 'text-success-foreground'
              : undefined,
        subtitle:
          variance === 0
            ? 'Drawer balanced'
            : variance < 0
              ? 'Cash short'
              : 'Cash over',
      },
    ];
  }, [currentSummary]);

  // Actionable "Needs you" items from real backend endpoints
  const needsItems = useMemo<NeedItem[]>(() => {
    if (!outlet) return [];
    const list: NeedItem[] = [];

    const lic = outlet.license;
    if (lic.status === 'GRACE_PERIOD' || lic.status === 'EXPIRED' || lic.status === 'SUSPENDED') {
      list.push({
        id: 'license-urgent',
        icon: ShieldAlertIcon,
        tone: 'danger',
        title:
          lic.status === 'GRACE_PERIOD'
            ? 'Subscription in grace period'
            : lic.status === 'SUSPENDED'
              ? 'Subscription suspended'
              : 'Subscription expired',
        description: lic.suspended_reason || `Renew ${outlet.trade_name} to keep POS billing running.`,
        metric: `${Math.max(0, lic.days_remaining)}d`,
        metricCaption: lic.status === 'GRACE_PERIOD' ? 'grace left' : 'remaining',
        actionLabel: 'View billing',
        onAction: () => onNavigate('owner-license'),
      });
    } else if (lic.status === 'ACTIVE' && lic.days_remaining <= 14) {
      list.push({
        id: 'license-soon',
        icon: ShieldAlertIcon,
        tone: 'warning',
        title: 'Subscription expiring soon',
        description: `${lic.plan_name ?? 'Current plan'} expires on ${formatISTDate(lic.valid_until)}.`,
        metric: `${lic.days_remaining}d`,
        metricCaption: 'left',
        actionLabel: 'Renew plan',
        onAction: () => onNavigate('owner-license'),
      });
    }

    if (outlet.master_station_status !== 'ACTIVE') {
      list.push({
        id: 'station-unpaired',
        icon: MonitorSmartphoneIcon,
        tone: 'warning',
        title: 'Billing PC not linked',
        description: `Your billing PC is ${formatStationStatus(outlet.master_station_status)}. Pair it from Devices to sync orders.`,
        actionLabel: 'Link device',
        onAction: () => onNavigate('owner-devices'),
      });
    }

    if (outlet.readiness && !outlet.readiness.ready_for_pairing) {
      const missing = outlet.readiness.missing_requirements ?? [];
      const openMenu = outlet.readiness.active_menu_items_count === 0;
      list.push({
        id: 'readiness',
        icon: StoreIcon,
        tone: 'info',
        title: 'Finish outlet setup',
        description:
          missing.length > 0
            ? missing.slice(0, 2).join(' · ')
            : 'Complete menu, staff, and outlet profile before going live.',
        metric: `${missing.length}`,
        metricCaption: missing.length === 1 ? 'step left' : 'steps left',
        actionLabel: openMenu ? 'Open menu' : 'Open settings',
        onAction: () => onNavigate(openMenu ? 'owner-menu' : 'owner-settings'),
      });
    }

    if (stockVal && stockVal.low_stock_count > 0) {
      list.push({
        id: 'low-stock',
        icon: PackageIcon,
        tone: 'warning',
        title: `${stockVal.low_stock_count} raw material${stockVal.low_stock_count === 1 ? '' : 's'} low on stock`,
        description: `At or below reorder level · total stock worth ${formatINR(stockVal.total_valuation_minor)}.`,
        metric: `${stockVal.low_stock_count}`,
        metricCaption: 'to reorder',
        actionLabel: 'Check stock',
        onAction: () => onNavigate('owner-inventory'),
      });
    }

    const openShifts = shifts.filter((s) => s.status === 'OPEN').length;
    if (openShifts > 0) {
      list.push({
        id: 'open-shifts',
        icon: WalletIcon,
        tone: 'neutral',
        title: `${openShifts} open cash shift${openShifts === 1 ? '' : 's'}`,
        description: 'Review active drawer balances and close shifts at day end.',
        metric: `${openShifts}`,
        metricCaption: 'active',
        actionLabel: 'View shifts',
        onAction: () => onNavigate('owner-reports'),
      });
    }

    if (
      leakage &&
      (leakage.voided_items_count > 0 ||
        leakage.complimentary_value_minor > 0 ||
        leakage.refund_credit_notes_minor > 0)
    ) {
      const leakTotal = leakage.cancelled_bills_minor + leakage.refund_credit_notes_minor + leakage.complimentary_value_minor;
      list.push({
        id: 'leakage',
        icon: AlertTriangleIcon,
        tone: 'neutral',
        title: 'Voids, comps & refunds logged',
        description: `${leakage.voided_items_count} voided items · ${leakage.total_reprints} reprints in this window.`,
        metric: leakTotal > 0 ? formatINR(leakTotal) : `${leakage.voided_items_count}`,
        metricCaption: leakTotal > 0 ? 'value' : 'voids',
        actionLabel: 'Review audit',
        onAction: () => onNavigate('owner-reports'),
      });
    }

    return list;
  }, [outlet, stockVal, shifts, leakage, onNavigate]);

  // "Coming up" timeline (license date + open POs + recent Z-Reports)
  const comingUpItems = useMemo<ComingUpItem[]>(() => {
    if (!outlet) return [];
    const list: ComingUpItem[] = [];

    if (outlet.license.valid_until) {
      list.push({
        id: 'lic-renewal',
        dateLabel: formatDayHeading(outlet.license.valid_until),
        relativeLabel: relativeDaysLabel(outlet.license.valid_until),
        icon: ClipboardCheckIcon,
        title: `${outlet.license.plan_name ?? 'Subscription'} renewal`,
        subtitle: `${outlet.trade_name} · ${licenseStatusLabel(outlet.license.status)}`,
        amount: outlet.license.price_minor ? formatINR(outlet.license.price_minor) : undefined,
        onClick: () => onNavigate('owner-license'),
      });
    }

    const pendingPos = purchaseOrders
      .filter((po) => po.status && po.status !== 'RECEIVED' && po.status !== 'CANCELLED')
      .slice(0, 2);

    for (const po of pendingPos) {
      const dateStr = po.expected_date || po.created_at || todayIST();
      const poStatusLabel = formatPoStatus(po.status);
      list.push({
        id: `po-${po.id}`,
        dateLabel: formatDayHeading(dateStr),
        relativeLabel: po.expected_date ? relativeDaysLabel(po.expected_date) : poStatusLabel,
        icon: ShoppingCartIcon,
        title: po.po_number || 'Purchase order',
        subtitle: po.supplier_name ? `${po.supplier_name} · ${poStatusLabel}` : `Status: ${poStatusLabel}`,
        amount: po.total_minor ? formatINR(po.total_minor) : undefined,
        onClick: () => onNavigate('owner-procurement'),
      });
    }

    const remainingSlots = Math.max(1, 4 - list.length);
    for (const z of zReports.slice(0, remainingSlots)) {
      list.push({
        id: `z-${z.id}`,
        dateLabel: formatDayHeading(z.business_date),
        relativeLabel: relativeDaysLabel(z.business_date),
        icon: FileTextIcon,
        title: `Z-Report closed (${z.bill_count} bills)`,
        subtitle: `By ${z.closed_by_name}${z.variance_minor !== 0 ? ` · var ${formatINR(z.variance_minor)}` : ''}`,
        amount: formatINR(z.grand_total_sum_minor),
        onClick: () => onNavigate('owner-reports'),
      });
    }

    return list;
  }, [outlet, purchaseOrders, zReports, onNavigate]);

  if (!outlet) {
    return (
      <Card className="shadow-none">
        <CardContent className="py-12">
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <StoreIcon />
              </EmptyMedia>
              <EmptyTitle>No outlet selected</EmptyTitle>
              <EmptyDescription>
                Select or add an outlet from the sidebar to see live sales, stock alerts, and daily performance.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  const hasSalesData = (currentSummary?.gross_sales_minor ?? 0) > 0 || (previousSummary?.gross_sales_minor ?? 0) > 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Control row matching Kino Overview screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-foreground text-[15px] font-semibold tracking-tight leading-snug">
            {windowSpec.heading}
          </h2>
          <p className="text-muted-foreground text-xs">{windowSpec.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground hidden text-xs tabular-nums sm:inline">
            Updated {updatedAt}
          </span>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-label="Overview date range"
            value={range}
            onValueChange={(next) => {
              if (next) setRange(next as OverviewRangePreset);
            }}
          >
            {RANGE_OPTIONS.map((opt) => (
              <ToggleGroupItem key={opt.value} value={opt.value}>
                {opt.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Couldn&apos;t load sales summary</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadTick((n) => n + 1)}
              className="gap-1.5"
            >
              <RefreshCwIcon className="size-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Hero unified card: 4-col KPI strip + grouped comparison bar chart */}
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <KpiStrip metrics={heroMetrics} loading={loading && !currentSummary} columns={4} />

        <div className="border-t border-line px-5 pt-4 pb-5 sm:px-6">
          <BarChart
            data={comparisonData}
            index="bucket"
            config={comparisonConfig}
            label={`Gross sales comparison for ${windowSpec.heading}`}
            locale="en-IN"
            format={INR_WHOLE}
            stack="none"
            ordered
            loading={loading && !currentSummary}
            categoryFormat={(val) => {
              const row = comparisonData.find((d) => d.bucket === String(val));
              return row ? String(row.longLabel) : String(val);
            }}
            empty={
              hasSalesData
                ? undefined
                : 'No bills recorded in this period yet. Live sales will chart here automatically.'
            }
            className="h-64 sm:h-72"
          >
            <ChartLegend>
              {chartInsight ? (
                <span className="text-muted-foreground ml-auto hidden text-xs md:inline">
                  {chartInsight}
                </span>
              ) : null}
            </ChartLegend>
            <ChartGrid />
            <ChartYAxis format={(v) => formatCompactRupees(Number(v))} />
            <ChartXAxis
              categoryFormat={(val) => {
                const row = comparisonData.find((d) => d.bucket === String(val));
                return row ? String(row.label) : String(val);
              }}
            />
            <Bar dataKey="previous" />
            <Bar dataKey="current" />
            <ChartTooltip />
          </BarChart>
        </div>
      </Card>

      {/* Middle 2-column row: Needs you (~65%) + Coming up (~35%) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <OutletNeedsList items={needsItems} loading={loading && !currentSummary} />
        <ComingUpList items={comingUpItems} loading={loading && !currentSummary} />
      </div>

      {/* Bottom card: Revenue breakdown (mirroring Kino MRR movements) */}
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-2">
            <CardTitle className="text-[15px] font-semibold tracking-tight">
              Revenue breakdown
            </CardTitle>
            <CardDescription className="text-xs">{windowSpec.curLabel}</CardDescription>
          </div>
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground h-8 gap-1 px-2 text-xs font-medium"
              onClick={() => onNavigate('owner-reports')}
            >
              View reports
              <ArrowRightIcon className="size-3.5" aria-hidden />
            </Button>
          </CardAction>
        </CardHeader>

        <KpiStrip
          metrics={breakdownMetrics}
          loading={loading && !currentSummary}
          columns={5}
          className="border-b border-line"
        />

        <CardContent className="px-5 pt-4 pb-5 sm:px-6">
          <BarChart
            data={movementData}
            index="bucket"
            config={movementConfig}
            label="Daily revenue breakdown"
            locale="en-IN"
            format={INR_WHOLE}
            stack="stacked"
            ordered
            loading={loading && !currentSummary}
            categoryFormat={(val) => {
              const row = movementData.find((d) => d.bucket === String(val));
              return row ? String(row.longLabel) : String(val);
            }}
            empty="No settled bills to break down in this window."
            className="h-56 sm:h-64"
          >
            <ChartGrid />
            <ChartYAxis format={(v) => formatCompactRupees(Number(v))} />
            <ChartXAxis
              categoryFormat={(val) => {
                const row = movementData.find((d) => d.bucket === String(val));
                return row ? String(row.label) : String(val);
              }}
            />
            {hasChannelSeries ? (
              <>
                <Bar dataKey="dine_in" />
                <Bar dataKey="takeaway" />
                <Bar dataKey="delivery" />
              </>
            ) : (
              <>
                <Bar dataKey="net" />
                <Bar dataKey="tax" />
              </>
            )}
            <ChartTooltip />
          </BarChart>
        </CardContent>
      </Card>
    </div>
  );
}
