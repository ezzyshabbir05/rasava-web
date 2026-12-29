import {
  AlertCircleIcon,
  DownloadIcon,
  RefreshCwIcon,
  StoreIcon,
} from '@/components/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KpiStrip, type KpiMetric } from '@/components/analytics/KpiStrip';
import { Bar, BarChart } from '@/components/kino/bar-chart';
import { BarList } from '@/components/kino/bar-list';
import {
  ChartGrid,
  ChartLegend,
  ChartTooltip,
  ChartXAxis,
  ChartYAxis,
} from '@/components/kino/chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ChartConfig, ChartDatum } from '@/lib/chart-math';
import { downloadCsv } from '@/lib/csv-export';
import {
  buildSalesBuckets,
  channelLabel,
  formatCompactRupees,
  formatRupeesWhole,
  getDateWindow,
  paiseToRupees,
  percentDelta,
  tenderLabel,
  type ReportsRangePreset,
} from '@/lib/date-ranges';
import { formatINR, getErrorMessage, type RasavaApiClient } from '@/lib/index';
import type {
  AccountingExportResponse,
  CashShiftReportRow,
  Gstr1ReportResponse,
  HoReportsSummaryResponse,
  ItemMixRow,
  LeakageReportResponse,
  OutletDto,
  PeakHoursResponse,
  SalesSummaryResponse,
  TaxReportResponse,
  TenderBreakdownRow,
  ZReportRow,
} from '@/lib/types';
import {
  ItemMixTab,
  LeakageBooksTab,
  PeakHoursTab,
  TaxesGstr1Tab,
  TendersShiftsTab,
} from './reports/ReportDetailTabs';

type ReportTabId = 'sales' | 'items' | 'taxes' | 'tenders' | 'peak' | 'books';
type ScopeMode = 'outlet' | 'all';

const RANGE_OPTIONS: Array<{ value: ReportsRangePreset; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '12m', label: '12M' },
];

const INR_WHOLE: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
};

function signedMoney(paise: number): string {
  if (paise === 0) return formatINR(0);
  const abs = formatINR(Math.abs(paise));
  return paise > 0 ? `+${abs}` : `−${abs}`;
}

export function ReportsAnalyticsPage({
  api,
  outlet,
  outlets,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
  outlets: OutletDto[];
}) {
  const [range, setRange] = useState<ReportsRangePreset>('12m');
  const [activeTab, setActiveTab] = useState<ReportTabId>('sales');
  const [scope, setScope] = useState<ScopeMode>('outlet');
  const [reloadTick, setReloadTick] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<SalesSummaryResponse | null>(null);
  const [prevSummary, setPrevSummary] = useState<SalesSummaryResponse | null>(null);
  const [hoSummary, setHoSummary] = useState<HoReportsSummaryResponse | null>(null);
  const [prevHoSummary, setPrevHoSummary] = useState<HoReportsSummaryResponse | null>(null);

  const [items, setItems] = useState<ItemMixRow[]>([]);
  const [taxReport, setTaxReport] = useState<TaxReportResponse | null>(null);
  const [gstr1, setGstr1] = useState<Gstr1ReportResponse | null>(null);
  const [tenders, setTenders] = useState<TenderBreakdownRow[]>([]);
  const [shifts, setShifts] = useState<CashShiftReportRow[]>([]);
  const [zReports, setZReports] = useState<ZReportRow[]>([]);
  const [peakHours, setPeakHours] = useState<PeakHoursResponse | null>(null);
  const [leakage, setLeakage] = useState<LeakageReportResponse | null>(null);
  const [accounting, setAccounting] = useState<AccountingExportResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const windowSpec = useMemo(() => getDateWindow(range), [range]);
  const isMultiOutlet = outlets.length > 1;
  const effectiveScope: ScopeMode = isMultiOutlet ? scope : 'outlet';

  // Primary Sales Summary fetch (single outlet OR consolidated HO summary)
  const loadSummary = useCallback(
    async (signal: AbortSignal) => {
      if (effectiveScope === 'outlet' && !outlet) return;
      setLoading(true);
      setError(null);
      try {
        const curQ = `from=${windowSpec.from}&to=${windowSpec.to}`;
        const prevQ = `from=${windowSpec.prevFrom}&to=${windowSpec.prevTo}`;

        if (effectiveScope === 'all') {
          const [curRes, prevRes] = await Promise.allSettled([
            api.request<HoReportsSummaryResponse>(`/api/v1/ho/reports/summary?${curQ}`, { signal }),
            api.request<HoReportsSummaryResponse>(`/api/v1/ho/reports/summary?${prevQ}`, { signal }),
          ]);
          if (signal.aborted) return;
          if (curRes.status === 'rejected') {
            setError(getErrorMessage(curRes.reason, 'Unable to load consolidated brand report.'));
            setHoSummary(null);
          } else {
            setHoSummary(curRes.value);
          }
          setPrevHoSummary(prevRes.status === 'fulfilled' ? prevRes.value : null);
        } else if (outlet) {
          const [curRes, prevRes] = await Promise.allSettled([
            api.request<SalesSummaryResponse>(`/api/v1/outlets/${outlet.id}/reports/summary?${curQ}`, { signal }),
            api.request<SalesSummaryResponse>(`/api/v1/outlets/${outlet.id}/reports/summary?${prevQ}`, { signal }),
          ]);
          if (signal.aborted) return;
          if (curRes.status === 'rejected') {
            setError(getErrorMessage(curRes.reason, 'Unable to load sales report.'));
            setSummary(null);
          } else {
            setSummary(curRes.value);
          }
          setPrevSummary(prevRes.status === 'fulfilled' ? prevRes.value : null);
        }
      } catch (err) {
        if (!signal.aborted) {
          setError(getErrorMessage(err, 'Unable to load report data.'));
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [api, outlet, windowSpec, effectiveScope],
  );

  useEffect(() => {
    setSummary(null);
    setPrevSummary(null);
    setItems([]);
    setTaxReport(null);
    setGstr1(null);
    setTenders([]);
    setShifts([]);
    setZReports([]);
    setPeakHours(null);
    setLeakage(null);
    setAccounting(null);
    setError(null);
  }, [outlet?.id]);

  useEffect(() => {
    const controller = new AbortController();
    void loadSummary(controller.signal);
    return () => controller.abort();
  }, [loadSummary, reloadTick]);

  // Load detail tabs lazily on demand (only when an outlet is active and a non-Sales tab is picked)
  useEffect(() => {
    if (!outlet || activeTab === 'sales' || effectiveScope === 'all') return;
    const controller = new AbortController();
    const { signal } = controller;
    const q = `from=${windowSpec.from}&to=${windowSpec.to}`;
    const oid = outlet.id;

    setDetailLoading(true);
    (async () => {
      try {
        if (activeTab === 'items') {
          const res = await api.request<ItemMixRow[]>(`/api/v1/outlets/${oid}/reports/items?${q}&limit=200`, { signal });
          if (!signal.aborted) setItems(res);
        } else if (activeTab === 'taxes') {
          const [tRes, gRes] = await Promise.allSettled([
            api.request<TaxReportResponse>(`/api/v1/outlets/${oid}/reports/taxes?${q}`, { signal }),
            api.request<Gstr1ReportResponse>(`/api/v1/outlets/${oid}/reports/gstr1?${q}`, { signal }),
          ]);
          if (!signal.aborted) {
            if (tRes.status === 'fulfilled') setTaxReport(tRes.value);
            if (gRes.status === 'fulfilled') setGstr1(gRes.value);
            const failed = [tRes, gRes].find((r) => r.status === 'rejected');
            if (failed && failed.status === 'rejected') {
              setError(getErrorMessage(failed.reason, 'Could not load tax report details.'));
            }
          }
        } else if (activeTab === 'tenders') {
          const [tdRes, shRes, zRes] = await Promise.allSettled([
            api.request<TenderBreakdownRow[]>(`/api/v1/outlets/${oid}/reports/tenders?${q}`, { signal }),
            api.request<CashShiftReportRow[]>(`/api/v1/outlets/${oid}/reports/shifts?${q}&limit=100`, { signal }),
            api.request<ZReportRow[]>(`/api/v1/outlets/${oid}/reports/z-reports?${q}&limit=100`, { signal }),
          ]);
          if (!signal.aborted) {
            if (tdRes.status === 'fulfilled') setTenders(tdRes.value);
            if (shRes.status === 'fulfilled') setShifts(shRes.value);
            if (zRes.status === 'fulfilled') setZReports(zRes.value);
            const failed = [tdRes, shRes, zRes].find((r) => r.status === 'rejected');
            if (failed && failed.status === 'rejected') {
              setError(getErrorMessage(failed.reason, 'Could not load tender or shift report details.'));
            }
          }
        } else if (activeTab === 'peak') {
          const res = await api.request<PeakHoursResponse>(`/api/v1/outlets/${oid}/reports/peak-hours?${q}`, { signal });
          if (!signal.aborted) setPeakHours(res);
        } else if (activeTab === 'books') {
          const [lRes, aRes] = await Promise.allSettled([
            api.request<LeakageReportResponse>(`/api/v1/outlets/${oid}/reports/leakage?${q}`, { signal }),
            api.request<AccountingExportResponse>(`/api/v1/outlets/${oid}/reports/accounting-export?${q}`, { signal }),
          ]);
          if (!signal.aborted) {
            if (lRes.status === 'fulfilled') setLeakage(lRes.value);
            if (aRes.status === 'fulfilled') setAccounting(aRes.value);
            const failed = [lRes, aRes].find((r) => r.status === 'rejected');
            if (failed && failed.status === 'rejected') {
              setError(getErrorMessage(failed.reason, 'Could not load leakage or accounting details.'));
            }
          }
        }
      } catch (err) {
        if (!signal.aborted) {
          setError(getErrorMessage(err, 'Could not load report details.'));
        }
      } finally {
        if (!signal.aborted) setDetailLoading(false);
      }
    })();

    return () => controller.abort();
  }, [api, outlet, activeTab, windowSpec, effectiveScope, reloadTick]);

  // Normalized daily series for buckets (works for both single outlet and consolidated HO)
  const rawDaily = useMemo(() => {
    if (effectiveScope === 'all') {
      return (hoSummary?.daily ?? []).map((d) => ({
        date: d.date,
        bill_count: d.bill_count,
        gross_sales_minor: d.gross_sales_minor,
        tax_minor: 0,
      }));
    }
    return summary?.daily ?? [];
  }, [effectiveScope, hoSummary, summary]);

  const buckets = useMemo(
    () => buildSalesBuckets(windowSpec.from, windowSpec.to, rawDaily, windowSpec.granularity),
    [windowSpec, rawDaily],
  );

  const hasChannelSeries = useMemo(
    () => effectiveScope === 'outlet' && buckets.some((b) => b.hasChannelSplit),
    [effectiveScope, buckets],
  );

  const chartData = useMemo<ChartDatum[]>(() => {
    return buckets.map((b) =>
      hasChannelSeries
        ? {
            bucket: b.key,
            label: b.label,
            longLabel: b.longLabel,
            dine_in: paiseToRupees(b.dineInMinor),
            takeaway: paiseToRupees(b.takeawayMinor),
            delivery: paiseToRupees(b.deliveryMinor),
          }
        : effectiveScope === 'all'
          ? {
              bucket: b.key,
              label: b.label,
              longLabel: b.longLabel,
              gross: paiseToRupees(b.grossMinor),
            }
          : {
              bucket: b.key,
              label: b.label,
              longLabel: b.longLabel,
              net: paiseToRupees(b.netMinor),
              tax: paiseToRupees(b.taxMinor),
            },
    );
  }, [buckets, hasChannelSeries, effectiveScope]);

  const chartConfig = useMemo<ChartConfig>((): ChartConfig => {
    if (hasChannelSeries) {
      return {
        dine_in: { label: 'Dine-in', color: 'var(--chart-2)' },
        takeaway: { label: 'Takeaway', color: 'var(--chart-1)' },
        delivery: { label: 'Delivery', color: 'var(--chart-3)' },
      };
    }
    if (effectiveScope === 'all') {
      return {
        gross: { label: 'Brand gross sales', color: 'var(--chart-1)' },
      };
    }
    return {
      net: { label: 'Net sales', color: 'var(--chart-1)' },
      tax: { label: 'GST collected', color: 'var(--chart-3)' },
    };
  }, [hasChannelSeries, effectiveScope]);

  // Descending table rows with period-over-period change (mirroring Screenshot 2)
  const breakdownRows = useMemo(() => {
    return [...buckets]
      .map((row, idx) => {
        const prev = idx > 0 ? buckets[idx - 1] : null;
        const deltaMinor = prev ? row.grossMinor - prev.grossMinor : null;
        return { ...row, deltaMinor };
      })
      .reverse();
  }, [buckets]);

  // Top 4 KPI strip matching Screenshot 2
  const kpiMetrics = useMemo<KpiMetric[]>(() => {
    if (effectiveScope === 'all') {
      const curGross = paiseToRupees(hoSummary?.gross_sales_minor);
      const prevGross = paiseToRupees(prevHoSummary?.gross_sales_minor);
      return [
        {
          id: 'ho-gross',
          label: 'Brand gross sales',
          value: curGross,
          format: INR_WHOLE,
          trendPercent: prevHoSummary ? percentDelta(curGross, prevGross) : null,
          subtitle: prevHoSummary
            ? `From ${formatRupeesWhole(prevGross)}`
            : `${hoSummary?.outlets.length ?? 0} active outlets`,
        },
        {
          id: 'ho-net',
          label: 'Net sales',
          value: paiseToRupees(hoSummary?.net_sales_minor),
          format: INR_WHOLE,
          subtitle: `${hoSummary?.bill_count ?? 0} total bills`,
        },
        {
          id: 'ho-avg',
          label: 'Avg bill value',
          value: paiseToRupees(hoSummary?.avg_bill_minor),
          format: INR_WHOLE,
          subtitle: `${hoSummary?.cancelled_count ?? 0} cancelled`,
        },
        {
          id: 'ho-fc',
          label: 'Food cost %',
          value: hoSummary?.food_cost_pct ?? 0,
          format: { maximumFractionDigits: 1 },
          subtitle: `COGS ${formatINR(hoSummary?.cogs_minor ?? 0)}`,
        },
      ];
    }

    const curGross = paiseToRupees(summary?.gross_sales_minor);
    const prevGross = paiseToRupees(prevSummary?.gross_sales_minor);
    const curNet = paiseToRupees(summary?.net_sales_minor);
    const prevNet = paiseToRupees(prevSummary?.net_sales_minor);
    const curBills = summary?.bill_count ?? 0;
    const avgBill = paiseToRupees(summary?.avg_bill_minor);

    return [
      {
        id: 'rep-gross',
        label: 'Gross sales',
        value: curGross,
        format: INR_WHOLE,
        trendPercent: prevSummary ? percentDelta(curGross, prevGross) : null,
        subtitle: prevSummary
          ? `From ${formatRupeesWhole(prevGross)}`
          : 'Total billed including GST',
      },
      {
        id: 'rep-net',
        label: 'Net sales',
        value: curNet,
        format: INR_WHOLE,
        trendPercent: prevSummary ? percentDelta(curNet, prevNet) : null,
        subtitle: prevSummary
          ? `From ${formatRupeesWhole(prevNet)}`
          : 'Excluding GST',
      },
      {
        id: 'rep-avg',
        label: 'Avg bill value',
        value: avgBill,
        format: INR_WHOLE,
        subtitle: `${curBills.toLocaleString('en-IN')} settled bills`,
      },
      {
        id: 'rep-tax',
        label: 'GST collected',
        value: paiseToRupees(summary?.tax_total_minor),
        format: INR_WHOLE,
        subtitle: `Discounts ${formatINR(summary?.discount_total_minor ?? 0)}`,
      },
    ];
  }, [effectiveScope, summary, prevSummary, hoSummary, prevHoSummary]);

  const channelBarData = useMemo<ChartDatum[]>(() => {
    return (summary?.channels ?? []).map((c) => ({
      channel: channelLabel(c.channel_code),
      gross: paiseToRupees(c.gross_sales_minor),
    }));
  }, [summary]);

  // Real CSV export tailored to active tab
  function handleExportCsv() {
    const slug = `${effectiveScope === 'all' ? 'all-outlets' : outlet?.outlet_code ?? 'outlet'}-${windowSpec.from}-to-${windowSpec.to}`;

    if (activeTab === 'items') {
      downloadCsv(
        `item-mix-${slug}`,
        ['Item', 'Category', 'Dietary', 'Quantity', 'Voids', 'Gross INR'],
        items.map((i) => [
          i.item_name,
          i.category_name,
          i.dietary_type,
          (i.quantity_thousandths / 1000).toFixed(2),
          i.void_count,
          (i.gross_minor / 100).toFixed(2),
        ]),
      );
      return;
    }

    if (activeTab === 'taxes' && gstr1) {
      downloadCsv(
        `gstr1-hsn-${slug}`,
        ['HSN/SAC', 'Rate %', 'Quantity', 'Taxable INR', 'GST INR', 'Total INR'],
        gstr1.hsn.map((h) => [
          h.hsn_sac,
          h.rate_pct,
          (h.quantity_thousandths / 1000).toFixed(2),
          (h.taxable_minor / 100).toFixed(2),
          (h.tax_minor / 100).toFixed(2),
          (h.total_value_minor / 100).toFixed(2),
        ]),
      );
      return;
    }

    if (activeTab === 'tenders') {
      downloadCsv(
        `tenders-${slug}`,
        ['Mode', 'Payment Type', 'Transactions', 'Tips INR', 'Amount INR'],
        tenders.map((t) => [
          tenderLabel(t.tender_type),
          t.payment_type,
          t.tx_count,
          (t.tip_minor / 100).toFixed(2),
          (t.amount_minor / 100).toFixed(2),
        ]),
      );
      return;
    }

    if (activeTab === 'books' && accounting) {
      downloadCsv(
        `accounting-journal-${slug}`,
        ['Date', 'Voucher', 'Ledger', 'Subtotal INR', 'Discount INR', 'Charges INR', 'CGST INR', 'SGST INR', 'Round Off INR', 'Total INR'],
        accounting.rows.map((r) => [
          r.date,
          r.voucher_type,
          r.ledger_name,
          (r.subtotal_minor / 100).toFixed(2),
          (r.discount_minor / 100).toFixed(2),
          (r.charges_minor / 100).toFixed(2),
          (r.cgst_minor / 100).toFixed(2),
          (r.sgst_minor / 100).toFixed(2),
          (r.round_off_minor / 100).toFixed(2),
          (r.total_minor / 100).toFixed(2),
        ]),
      );
      return;
    }

    if (effectiveScope === 'all' && hoSummary) {
      downloadCsv(
        `brand-sales-${slug}`,
        ['Outlet Code', 'Outlet', 'City', 'Bills', 'Gross INR', 'Net INR', 'Tax INR', 'Discounts INR', 'COGS INR', 'Food Cost %'],
        hoSummary.outlets.map((o) => [
          o.outlet_code,
          o.trade_name,
          o.city,
          o.bill_count,
          (o.gross_sales_minor / 100).toFixed(2),
          (o.net_sales_minor / 100).toFixed(2),
          (o.tax_minor / 100).toFixed(2),
          (o.discount_minor / 100).toFixed(2),
          (o.cogs_minor / 100).toFixed(2),
          o.food_cost_pct.toFixed(1),
        ]),
      );
      return;
    }

    downloadCsv(
      `sales-report-${slug}`,
      ['Period', 'Bills', 'Net INR', 'GST INR', 'Gross INR', 'Change INR'],
      breakdownRows.map((r) => [
        r.longLabel,
        r.billCount,
        (r.netMinor / 100).toFixed(2),
        (r.taxMinor / 100).toFixed(2),
        (r.grossMinor / 100).toFixed(2),
        r.deltaMinor === null ? '' : (r.deltaMinor / 100).toFixed(2),
      ]),
    );
  }

  if (effectiveScope === 'outlet' && !outlet) {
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
                Select an outlet from the sidebar to explore sales, item mix, GST, and shift reports.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Control row matching Kino Reports screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-foreground text-[15px] font-semibold tracking-tight leading-snug">
            {windowSpec.heading}
          </h2>
          <p className="text-muted-foreground text-xs">{windowSpec.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isMultiOutlet ? (
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              aria-label="Report scope"
              value={effectiveScope}
              onValueChange={(next) => {
                if (!next) return;
                const nextScope = next as ScopeMode;
                setScope(nextScope);
                if (nextScope === 'all') setActiveTab('sales');
              }}
            >
              <ToggleGroupItem value="outlet">This outlet</ToggleGroupItem>
              <ToggleGroupItem value="all">All outlets</ToggleGroupItem>
            </ToggleGroup>
          ) : null}

          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-label="Report date range"
            value={range}
            onValueChange={(next) => {
              if (next) setRange(next as ReportsRangePreset);
            }}
          >
            {RANGE_OPTIONS.map((opt) => (
              <ToggleGroupItem key={opt.value} value={opt.value}>
                {opt.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={loading}
            className="h-9 gap-1.5 text-xs font-medium"
          >
            <DownloadIcon className="size-3.5" aria-hidden />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Couldn&apos;t load report</AlertTitle>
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

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTabId)}>
        {effectiveScope === 'outlet' ? (
          <TabsList className="mb-1 max-w-full overflow-x-auto">
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="items">Item mix</TabsTrigger>
            <TabsTrigger value="taxes">Taxes &amp; GSTR-1</TabsTrigger>
            <TabsTrigger value="tenders">Tenders &amp; shifts</TabsTrigger>
            <TabsTrigger value="peak">Peak hours</TabsTrigger>
            <TabsTrigger value="books">Leakage &amp; books</TabsTrigger>
          </TabsList>
        ) : null}

        <TabsContent value="sales" className="mt-4 flex flex-col gap-5">
          {/* 4-column metric card */}
          <Card className="gap-0 overflow-hidden py-0 shadow-none">
            <KpiStrip
              metrics={kpiMetrics}
              loading={loading && (effectiveScope === 'all' ? !hoSummary : !summary)}
              columns={4}
            />
          </Card>

          {/* Primary stacked bar chart card */}
          <Card className="gap-0 py-0 shadow-none">
            <CardHeader className="px-5 pt-5 pb-2 sm:px-6">
              <CardTitle className="text-[15px] font-semibold tracking-tight">
                {effectiveScope === 'all'
                  ? 'Brand sales over time'
                  : hasChannelSeries
                    ? 'Sales by channel'
                    : 'Sales by period'}
              </CardTitle>
              <CardDescription className="text-xs">
                {effectiveScope === 'all'
                  ? 'Consolidated gross revenue across all active outlets.'
                  : hasChannelSeries
                    ? 'What guests paid across dine-in, takeaway, and delivery.'
                    : 'Net revenue and GST collected across each period.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 pt-2 pb-5 sm:px-6">
              <BarChart
                data={chartData}
                index="bucket"
                config={chartConfig}
                label="Sales stacked by period"
                locale="en-IN"
                format={INR_WHOLE}
                stack="stacked"
                ordered
                loading={loading && (effectiveScope === 'all' ? !hoSummary : !summary)}
                categoryFormat={(val) => {
                  const row = chartData.find((d) => d.bucket === String(val));
                  return row ? String(row.longLabel) : String(val);
                }}
                empty="No bills recorded in this date window."
                className="h-72 sm:h-80"
              >
                <ChartLegend />
                <ChartGrid />
                <ChartYAxis format={(v) => formatCompactRupees(Number(v))} />
                <ChartXAxis
                  categoryFormat={(val) => {
                    const row = chartData.find((d) => d.bucket === String(val));
                    return row ? String(row.label) : String(val);
                  }}
                />
                {hasChannelSeries ? (
                  <>
                    <Bar dataKey="dine_in" />
                    <Bar dataKey="takeaway" />
                    <Bar dataKey="delivery" />
                  </>
                ) : effectiveScope === 'all' ? (
                  <Bar dataKey="gross" />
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

          {/* Full-width period breakdown table (Screenshot 2 layout) */}
          <Card className="gap-0 overflow-hidden py-0 shadow-none">
            <CardContent className="p-0">
              {loading && (effectiveScope === 'all' ? !hoSummary : !summary) ? (
                <div className="space-y-2.5 p-5 sm:p-6">
                  {[0, 1, 2, 3, 4, 5].map((k) => (
                    <Skeleton key={k} className="h-8 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">
                          {windowSpec.granularity === 'month'
                            ? 'Month'
                            : windowSpec.granularity === 'week'
                              ? 'Week'
                              : 'Date'}
                        </TableHead>
                        {hasChannelSeries ? (
                          <>
                            <TableHead className="text-right">Dine-in</TableHead>
                            <TableHead className="text-right">Takeaway</TableHead>
                            <TableHead className="text-right">Delivery</TableHead>
                          </>
                        ) : null}
                        <TableHead className="text-right">Bills</TableHead>
                        <TableHead className="text-right">Net sales</TableHead>
                        {effectiveScope === 'outlet' ? (
                          <TableHead className="text-right">GST</TableHead>
                        ) : null}
                        <TableHead className="text-right">Gross sales</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">Change</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {breakdownRows.map((row) => (
                        <TableRow key={row.key}>
                          <TableCell className="pl-5 font-medium whitespace-nowrap sm:pl-6">
                            <span>{row.longLabel}</span>
                            {row.isPartial ? (
                              <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                                so far
                              </span>
                            ) : null}
                          </TableCell>
                          {hasChannelSeries ? (
                            <>
                              <TableCell className="text-right tabular-nums">
                                {formatINR(row.dineInMinor)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatINR(row.takeawayMinor)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatINR(row.deliveryMinor)}
                              </TableCell>
                            </>
                          ) : null}
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {row.billCount.toLocaleString('en-IN')}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatINR(row.netMinor)}
                          </TableCell>
                          {effectiveScope === 'outlet' ? (
                            <TableCell className="text-right text-muted-foreground tabular-nums">
                              {formatINR(row.taxMinor)}
                            </TableCell>
                          ) : null}
                          <TableCell className="text-right font-medium tabular-nums">
                            {formatINR(row.grossMinor)}
                          </TableCell>
                          <TableCell
                            className={`pr-5 text-right tabular-nums sm:pr-6 ${
                              row.deltaMinor === null || row.deltaMinor === 0
                                ? 'text-muted-foreground'
                                : row.deltaMinor > 0
                                  ? 'text-success-foreground'
                                  : 'text-destructive'
                            }`}
                          >
                            {row.deltaMinor === null ? '—' : signedMoney(row.deltaMinor)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Aggregate channel breakdown (single outlet) or outlet rankings (all outlets) */}
          {effectiveScope === 'all' && hoSummary ? (
            <Card className="gap-0 overflow-hidden py-0 shadow-none">
              <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
                <CardTitle className="text-[15px] font-semibold tracking-tight">
                  Outlet rankings
                </CardTitle>
                <CardDescription className="text-xs">
                  Consolidated comparison across {hoSummary.outlets.length} outlets
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">Outlet</TableHead>
                        <TableHead>City</TableHead>
                        <TableHead className="text-right">Bills</TableHead>
                        <TableHead className="text-right">Avg bill</TableHead>
                        <TableHead className="text-right">Food cost</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">Gross sales</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {hoSummary.outlets.map((o) => (
                        <TableRow key={o.outlet_id}>
                          <TableCell className="pl-5 font-medium sm:pl-6">
                            {o.trade_name}
                            <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                              {o.outlet_code}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{o.city}</TableCell>
                          <TableCell className="text-right tabular-nums">{o.bill_count}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatINR(o.avg_bill_minor)}</TableCell>
                          <TableCell className="text-right tabular-nums">{o.food_cost_pct.toFixed(1)}%</TableCell>
                          <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                            {formatINR(o.gross_sales_minor)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : channelBarData.length > 0 ? (
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
                <CardTitle className="text-[15px] font-semibold tracking-tight">
                  Sales by order channel
                </CardTitle>
                <CardDescription className="text-xs">
                  Aggregate revenue across dine-in, takeaway, and delivery
                </CardDescription>
              </CardHeader>
              <CardContent className="px-5 py-5 sm:px-6">
                <BarList
                  data={channelBarData}
                  index="channel"
                  config={{ gross: { label: 'Gross sales', color: 'var(--chart-1)' } }}
                  label="Gross sales by order channel"
                  locale="en-IN"
                  format={INR_WHOLE}
                  share
                  loading={loading && !summary}
                />
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        {effectiveScope === 'outlet' ? (
          <>
            <TabsContent value="items" className="mt-4">
              <ItemMixTab items={items} loading={detailLoading} />
            </TabsContent>

            <TabsContent value="taxes" className="mt-4">
              <TaxesGstr1Tab taxReport={taxReport} gstr1={gstr1} loading={detailLoading} />
            </TabsContent>

            <TabsContent value="tenders" className="mt-4">
              <TendersShiftsTab
                tenders={tenders}
                shifts={shifts}
                zReports={zReports}
                loading={detailLoading}
              />
            </TabsContent>

            <TabsContent value="peak" className="mt-4">
              <PeakHoursTab peakHours={peakHours} loading={detailLoading} />
            </TabsContent>

            <TabsContent value="books" className="mt-4">
              <LeakageBooksTab
                leakage={leakage}
                accounting={accounting}
                loading={detailLoading}
              />
            </TabsContent>
          </>
        ) : null}
      </Tabs>
    </div>
  );
}
