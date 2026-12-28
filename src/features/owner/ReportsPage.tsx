import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { BarChart3, Download } from 'lucide-react';
import { KpiCard } from '../../components/ui/KpiCard.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import { ComplianceReportsTab } from './ComplianceReportsTabs.tsx';
import {
  formatINR,
  formatISTDateTime,
  type CashShiftReportRow,
  type ChannelBreakdownRow,
  type ItemMixRow,
  type RasavaApiClient,
  type SalesSummaryResponse,
  type TaxReportResponse,
  type TaxSlabRow,
  type TenderBreakdownRow,
  type ZReportRow,
} from '../../lib/index.ts';

type RangePreset = 'today' | '7d' | 'month';
type ReportTab = 'overview' | 'items' | 'taxes' | 'tenders' | 'shifts' | 'zreports' | 'gstr1' | 'leakage' | 'peak' | 'cogs' | 'exports';

function istDateOffset(daysAgo: number): string {
  const istMs = Date.now() + 330 * 60 * 1000 - daysAgo * 86_400_000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function monthStartIST(): string {
  const today = istDateOffset(0);
  return `${today.slice(0, 7)}-01`;
}

function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsPage({ api, outletId }: { api: RasavaApiClient; outletId: string }) {
  const [preset, setPreset] = useState<RangePreset>('7d');
  const [tab, setTab] = useState<ReportTab>('overview');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const [summary, setSummary] = useState<SalesSummaryResponse | null>(null);
  const [items, setItems] = useState<ItemMixRow[]>([]);
  const [taxes, setTaxes] = useState<TaxReportResponse | null>(null);
  const [tenders, setTenders] = useState<TenderBreakdownRow[]>([]);
  const [shifts, setShifts] = useState<CashShiftReportRow[]>([]);
  const [zReports, setZReports] = useState<ZReportRow[]>([]);

  const { from, to } = useMemo(() => {
    const today = istDateOffset(0);
    if (preset === 'today') return { from: today, to: today };
    if (preset === 'month') return { from: monthStartIST(), to: today };
    return { from: istDateOffset(6), to: today };
  }, [preset]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const [s, it, tx, td, sh, zr] = await Promise.all([
        api.request<SalesSummaryResponse>(`/api/v1/outlets/${outletId}/reports/summary${qs}`),
        api.request<ItemMixRow[]>(`/api/v1/outlets/${outletId}/reports/items${qs}`),
        api.request<TaxReportResponse>(`/api/v1/outlets/${outletId}/reports/taxes${qs}`),
        api.request<TenderBreakdownRow[]>(`/api/v1/outlets/${outletId}/reports/tenders${qs}`),
        api.request<CashShiftReportRow[]>(`/api/v1/outlets/${outletId}/reports/shifts${qs}`),
        api.request<ZReportRow[]>(`/api/v1/outlets/${outletId}/reports/z-reports${qs}`),
      ]);
      setSummary(s);
      setItems(it);
      setTaxes(tx);
      setTenders(td);
      setShifts(sh);
      setZReports(zr);
      setPage(1);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load sales reports.');
    } finally {
      setLoading(false);
    }
  }, [api, outletId, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxDailyGross = useMemo(
    () => Math.max(1, ...(summary?.daily.map((d) => d.gross_sales_minor) ?? [1])),
    [summary],
  );

  const itemCols: TableColumn<ItemMixRow>[] = [
    { key: 'item_name', header: 'Item', width: proportional(1.6, { minWidth: 160 }), renderCell: (r) => <Text weight="medium">{r.item_name}</Text> },
    { key: 'category_name', header: 'Category', width: proportional(1.1, { minWidth: 120 }), renderCell: (r) => <Text size="sm" color="secondary">{r.category_name || '—'}</Text> },
    {
      key: 'dietary_type',
      header: 'Type',
      width: pixel(105),
      renderCell: (r) => (
        <HStack gap={1.5} vAlign="center">
          <StatusDot
            variant={r.dietary_type === 'VEG' ? 'success' : r.dietary_type === 'EGG' ? 'warning' : 'error'}
            label={r.dietary_type}
          />
          <Text size="sm">{r.dietary_type === 'NON_VEG' ? 'Non-Veg' : r.dietary_type === 'EGG' ? 'Egg' : 'Veg'}</Text>
        </HStack>
      ),
    },
    { key: 'quantity_thousandths', header: 'Qty Sold', width: pixel(95), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{(r.quantity_thousandths / 1000).toFixed(r.quantity_thousandths % 1000 === 0 ? 0 : 2)}</Text> },
    { key: 'gross_minor', header: 'Sales', width: pixel(120), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(r.gross_minor)}</Text> },
    { key: 'void_count', header: 'Voids', width: pixel(75), align: 'end', renderCell: (r) => <Text color={r.void_count > 0 ? 'secondary' : undefined} hasTabularNumbers>{r.void_count}</Text> },
  ];

  const channelCols: TableColumn<ChannelBreakdownRow>[] = [
    { key: 'channel_code', header: 'Channel', width: proportional(1, { minWidth: 130 }), renderCell: (c) => <Text weight="medium">{c.channel_code.replaceAll('_', ' ')}</Text> },
    { key: 'order_count', header: 'Bills', width: pixel(90), align: 'end', renderCell: (c) => <Text hasTabularNumbers>{c.order_count}</Text> },
    { key: 'gross_sales_minor', header: 'Sales', width: pixel(140), align: 'end', renderCell: (c) => <Text weight="semibold" hasTabularNumbers>{formatINR(c.gross_sales_minor)}</Text> },
  ];

  const taxCols: TableColumn<TaxSlabRow>[] = [
    { key: 'label', header: 'Tax Component', width: proportional(1.5, { minWidth: 150 }), renderCell: (r) => <Text weight="medium">{r.label}</Text> },
    { key: 'rate_bps', header: 'Rate', width: pixel(95), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{(r.rate_bps / 100).toFixed(2)}%</Text> },
    { key: 'taxable_minor', header: 'Taxable Value', width: pixel(140), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.taxable_minor)}</Text> },
    { key: 'tax_minor', header: 'Tax Amount', width: pixel(140), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(r.tax_minor)}</Text> },
  ];

  const tenderCols: TableColumn<TenderBreakdownRow>[] = [
    { key: 'tender_type', header: 'Payment Method', width: proportional(1.4, { minWidth: 140 }), renderCell: (r) => <Text weight="medium">{r.tender_type}</Text> },
    {
      key: 'payment_type',
      header: 'Type',
      width: pixel(110),
      renderCell: (r) =>
        r.payment_type === 'REFUND' ? (
          <HStack gap={1.5} vAlign="center">
            <StatusDot variant="error" label="Refund" />
            <Text size="sm">Refund</Text>
          </HStack>
        ) : (
          <Text size="sm" color="secondary">Payment</Text>
        ),
    },
    { key: 'tx_count', header: 'Transactions', width: pixel(110), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.tx_count}</Text> },
    { key: 'amount_minor', header: 'Amount', width: pixel(135), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(r.amount_minor)}</Text> },
    { key: 'tip_minor', header: 'Tips', width: pixel(110), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.tip_minor)}</Text> },
  ];

  const shiftCols: TableColumn<CashShiftReportRow>[] = [
    { key: 'opened_at', header: 'Opened (IST)', width: pixel(160), renderCell: (r) => <Text size="sm">{formatISTDateTime(r.opened_at)}</Text> },
    { key: 'opened_by_name', header: 'Staff', width: proportional(1, { minWidth: 120 }), renderCell: (r) => <Text size="sm">{r.opened_by_name}</Text> },
    {
      key: 'status',
      header: 'Status',
      width: pixel(95),
      renderCell: (r) =>
        r.status === 'OPEN' ? (
          <HStack gap={1.5} vAlign="center">
            <StatusDot variant="accent" label="Open" />
            <Text size="sm">Open</Text>
          </HStack>
        ) : (
          <Text size="sm" color="secondary">Closed</Text>
        ),
    },
    { key: 'opening_cash_minor', header: 'Float', width: pixel(105), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.opening_cash_minor)}</Text> },
    { key: 'expected_cash_minor', header: 'Expected', width: pixel(110), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.expected_cash_minor != null ? formatINR(r.expected_cash_minor) : '—'}</Text> },
    { key: 'counted_cash_minor', header: 'Counted', width: pixel(110), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.counted_cash_minor != null ? formatINR(r.counted_cash_minor) : '—'}</Text> },
    {
      key: 'variance_minor',
      header: 'Variance',
      width: pixel(115),
      align: 'end',
      renderCell: (r) => {
        if (r.variance_minor == null) return <Text color="secondary">—</Text>;
        if (r.variance_minor === 0) return <Text hasTabularNumbers size="sm" color="secondary">{formatINR(0)}</Text>;
        return (
          <HStack gap={1.5} vAlign="center" justify="end">
            <StatusDot variant={r.variance_minor < 0 ? 'error' : 'warning'} label="Variance" />
            <Text hasTabularNumbers size="sm">{formatINR(r.variance_minor)}</Text>
          </HStack>
        );
      },
    },
  ];

  const zCols: TableColumn<ZReportRow>[] = [
    { key: 'business_date', header: 'Business Date', width: pixel(120), renderCell: (r) => <Text weight="medium">{r.business_date}</Text> },
    { key: 'bill_count', header: 'Bills', width: pixel(75), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.bill_count}</Text> },
    { key: 'bill_seq_min', header: 'Invoice Range', width: proportional(1.4, { minWidth: 160 }), renderCell: (r) => <Text type="code" size="sm">{r.bill_seq_min ? `${r.bill_seq_min} → ${r.bill_seq_max ?? r.bill_seq_min}` : '—'}</Text> },
    { key: 'grand_total_sum_minor', header: 'Sales', width: pixel(120), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(r.grand_total_sum_minor)}</Text> },
    { key: 'tax_total_minor', header: 'Tax', width: pixel(105), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.tax_total_minor)}</Text> },
    {
      key: 'variance_minor',
      header: 'Variance',
      width: pixel(115),
      align: 'end',
      renderCell: (r) =>
        r.variance_minor === 0 ? (
          <Text hasTabularNumbers size="sm" color="secondary">{formatINR(0)}</Text>
        ) : (
          <HStack gap={1.5} vAlign="center" justify="end">
            <StatusDot variant="error" label="Variance" />
            <Text hasTabularNumbers size="sm">{formatINR(r.variance_minor)}</Text>
          </HStack>
        ),
    },
    { key: 'closed_by_name', header: 'Closed By', width: proportional(1, { minWidth: 110 }), renderCell: (r) => <Text size="sm">{r.closed_by_name || '—'}</Text> },
  ];

  const safeItemsPage = Math.min(page, Math.max(1, Math.ceil(items.length / PAGE_SIZE)));
  const pagedItems = useMemo(() => paginateData(items, safeItemsPage, PAGE_SIZE), [items, safeItemsPage]);

  function handleExport() {
    if (tab === 'items' && items.length > 0) {
      exportCsv(
        `item-mix-${from}-${to}.csv`,
        ['Item', 'Category', 'Dietary', 'Qty', 'Gross Sales (INR)', 'Voids'],
        items.map((i) => [i.item_name, i.category_name, i.dietary_type, i.quantity_thousandths / 1000, (i.gross_minor / 100).toFixed(2), i.void_count]),
      );
    } else if (summary) {
      exportCsv(
        `daily-sales-${from}-${to}.csv`,
        ['Date', 'Bills', 'Gross Sales (INR)', 'Tax (INR)'],
        summary.daily.map((d) => [d.date, d.bill_count, (d.gross_sales_minor / 100).toFixed(2), (d.tax_minor / 100).toFixed(2)]),
      );
    }
  }

  return (
    <VStack gap={5}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <SegmentedControl
          label="Report date range"
          size="sm"
          value={preset}
          onChange={(v) => setPreset(v as RangePreset)}
        >
          <SegmentedControlItem label="Today" value="today" />
          <SegmentedControlItem label="Last 7 Days" value="7d" />
          <SegmentedControlItem label="This Month" value="month" />
        </SegmentedControl>
        <HStack gap={2}>
          <Button
            label="Export CSV"
            size="sm"
            variant="secondary"
            icon={<Icon icon={Download} size="sm" />}
            isDisabled={!summary || (tab === 'items' ? items.length === 0 : summary.daily.length === 0)}
            onClick={handleExport}
          />
        </HStack>
      </HStack>

      {err && <Banner status="error" title="Report Error" description={err} />}

      {loading && !summary ? (
        <Center padding={8}>
          <Spinner size="lg" />
        </Center>
      ) : summary ? (
        <>
          <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
            <KpiCard label="Gross Sales" value={formatINR(summary.gross_sales_minor)} caption={`${from} to ${to}`} />
            <KpiCard label="Net Sales (Ex-Tax)" value={formatINR(summary.net_sales_minor)} caption={`Tax: ${formatINR(summary.tax_total_minor)}`} />
            <KpiCard label="Bills Issued" value={String(summary.bill_count)} caption={`Avg bill ${formatINR(summary.avg_bill_minor)}`} />
            <KpiCard label="Discounts Given" value={formatINR(summary.discount_total_minor)} caption={`Charges: ${formatINR(summary.charges_total_minor)}`} />
            <KpiCard label="Cancelled Bills" value={String(summary.cancelled_count)} caption="Excluded from sales" />
            <KpiCard
              label="Cash Variance"
              value={formatINR(summary.total_variance_minor)}
              caption={summary.total_variance_minor === 0 ? 'Balanced shifts' : 'Review closed shifts'}
            />
          </Grid>

          <TabList
            value={tab}
            hasDivider
            size="sm"
            onChange={(v) => {
              setTab(v as ReportTab);
              setPage(1);
            }}
          >
            <Tab label="Overview" value="overview" />
            <Tab label={`Item Mix (${items.length})`} value="items" />
            <Tab label="GST & Tax" value="taxes" />
            <Tab label="Payments" value="tenders" />
            <Tab label={`Cash Shifts (${shifts.length})`} value="shifts" />
            <Tab label={`Z-Reports (${zReports.length})`} value="zreports" />
            <Tab label="GSTR-1" value="gstr1" />
            <Tab label="Void & Loss" value="leakage" />
            <Tab label="Peak Hours" value="peak" />
            <Tab label="Food Cost & COGS" value="cogs" />
            <Tab label="Tally / Zoho" value="exports" />
          </TabList>

          {tab === 'overview' && (
            <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={4}>
              <Card padding={4}>
                <VStack gap={3}>
                  <Heading level={5}>Daily Sales Trend (IST)</Heading>
                  {summary.daily.length === 0 ? (
                    <EmptyState
                      title="No synced sales yet"
                      description="Settled bills will appear here once synced."
                      icon={<Icon icon={BarChart3} size="lg" />}
                    />
                  ) : (
                    <VStack gap={2} width="100%">
                      {summary.daily.map((d) => {
                        const pct = Math.max(4, Math.round((d.gross_sales_minor / maxDailyGross) * 100));
                        return (
                          <VStack key={d.date} gap={1} width="100%">
                            <HStack justify="between" vAlign="center" width="100%">
                              <Text size="sm" weight="medium">{d.date}</Text>
                              <Text size="sm" hasTabularNumbers>
                                {formatINR(d.gross_sales_minor)} · {d.bill_count} bill(s)
                              </Text>
                            </HStack>
                            <ProgressBar label={d.date} isLabelHidden value={pct} variant="accent" />
                          </VStack>
                        );
                      })}
                    </VStack>
                  )}
                </VStack>
              </Card>

              <Section variant="section" padding={0}>
                {summary.channels.length === 0 ? (
                  <EmptyState
                    title="No channel data"
                    description="Dine-In, Takeaway, and Delivery totals will appear here."
                  />
                ) : (
                  <Table<ChannelBreakdownRow> data={summary.channels} columns={channelCols} idKey="channel_code" hasHover />
                )}
              </Section>
            </Grid>
          )}

          {tab === 'items' && (
            items.length === 0 ? (
              <EmptyState title="No item sales in this range" description="Adjust the date range to see results." />
            ) : (
              <Section variant="section" padding={0}>
                <Table<ItemMixRow> data={pagedItems} columns={itemCols} idKey="item_name" hasHover />
                <TablePagination
                  page={safeItemsPage}
                  pageSize={PAGE_SIZE}
                  totalItems={items.length}
                  onPageChange={setPage}
                />
              </Section>
            )
          )}

          {tab === 'taxes' && taxes && (
            <VStack gap={4}>
              <Grid columns={{ minWidth: 200, max: 3, repeat: 'fit' }} gap={3}>
                <KpiCard label="B2C Invoices" value={formatINR(taxes.b2c_total_minor)} caption={`${taxes.b2c_bill_count} bill(s)`} />
                <KpiCard label="B2B Invoices" value={formatINR(taxes.b2b_total_minor)} caption={`${taxes.b2b_bill_count} bill(s)`} />
                <KpiCard label="Total Tax Collected" value={formatINR(taxes.total_tax_minor)} caption="CGST / SGST / IGST" />
              </Grid>
              <Section variant="section" padding={0}>
                {taxes.slabs.length === 0 ? (
                  <EmptyState title="No tax records" description="Tax breakdowns appear once bills are synced." />
                ) : (
                  <Table<TaxSlabRow> data={taxes.slabs} columns={taxCols} idKey="label" hasHover />
                )}
              </Section>
            </VStack>
          )}

          {tab === 'tenders' && (
            tenders.length === 0 ? (
              <EmptyState title="No payments in this range" description="Settled payments and refunds appear here." />
            ) : (
              <Section variant="section" padding={0}>
                <Table<TenderBreakdownRow> data={tenders} columns={tenderCols} idKey="tender_type" hasHover />
              </Section>
            )
          )}

          {tab === 'shifts' && (
            shifts.length === 0 ? (
              <EmptyState title="No cash shifts recorded" description="Shifts from your terminal appear here." />
            ) : (
              <Section variant="section" padding={0}>
                <Table<CashShiftReportRow> data={shifts} columns={shiftCols} idKey="id" hasHover />
              </Section>
            )
          )}

          {tab === 'zreports' && (
            zReports.length === 0 ? (
              <EmptyState title="No day-end reports yet" description="Close day-end on your terminal to view reports here." />
            ) : (
              <Section variant="section" padding={0}>
                <Table<ZReportRow> data={zReports} columns={zCols} idKey="id" hasHover />
              </Section>
            )
          )}

          {(tab === 'gstr1' || tab === 'leakage' || tab === 'peak' || tab === 'cogs' || tab === 'exports') && (
            <ComplianceReportsTab
              api={api}
              outletId={outletId}
              from={from}
              to={to}
              mode={tab}
            />
          )}
        </>
      ) : null}
    </VStack>
  );
}
