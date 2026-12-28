import { AlertTriangleIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { KpiStrip } from '@/components/analytics/KpiStrip';
import { BarList } from '@/components/kino/bar-list';
import { ChartLegend, ChartTooltip } from '@/components/kino/chart';
import { DonutChart, DonutChartCentre } from '@/components/kino/donut-chart';
import { Heatmap, HeatmapChart, HeatmapLegend } from '@/components/kino/heatmap-chart';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/kino/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import {
  formatCompactRupees,
  paiseToRupees,
  tenderLabel,
} from '@/lib/date-ranges';
import { formatINR, formatISTDate, formatISTDateTime } from '@/lib/index';
import type {
  AccountingExportResponse,
  CashShiftReportRow,
  Gstr1ReportResponse,
  ItemMixRow,
  LeakageReportResponse,
  PeakHoursResponse,
  TaxReportResponse,
  TenderBreakdownRow,
  ZReportRow,
} from '@/lib/types';

const INR_WHOLE: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const HOURS_24 = Array.from({ length: 24 }, (_, h) => h);

function hourLabel(val: unknown): string {
  const h = Number(val);
  if (!Number.isFinite(h)) return String(val);
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

function dietaryBadgeVariant(dietary: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (dietary) {
    case 'VEG':
      return 'outline';
    case 'NON_VEG':
      return 'destructive';
    case 'EGG':
      return 'secondary';
    default:
      return 'outline';
  }
}

export function ItemMixTab({
  items,
  loading,
}: {
  items: ItemMixRow[];
  loading: boolean;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.item_name.toLowerCase().includes(q) ||
        i.category_name.toLowerCase().includes(q),
    );
  }, [items, query]);

  const topBarData = useMemo<ChartDatum[]>(() => {
    return filtered.slice(0, 10).map((item) => ({
      name: item.item_name,
      sales: paiseToRupees(item.gross_minor),
    }));
  }, [filtered]);

  const barConfig: ChartConfig = {
    sales: { label: 'Gross sales', color: 'var(--chart-1)' },
  };

  return (
    <div className="flex flex-col gap-5">
      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
          <CardTitle className="text-[15px] font-semibold tracking-tight">Top selling items</CardTitle>
          <CardDescription className="text-xs">Ranked by gross revenue in this window</CardDescription>
        </CardHeader>
        <CardContent className="px-5 py-5 sm:px-6">
          <BarList
            data={topBarData}
            index="name"
            config={barConfig}
            label="Top selling menu items by gross sales"
            locale="en-IN"
            format={INR_WHOLE}
            share
            loading={loading}
            empty="No item sales recorded in this period."
          />
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <CardTitle className="text-[15px] font-semibold tracking-tight">Item breakdown</CardTitle>
            <CardDescription className="text-xs">
              {filtered.length} item{filtered.length === 1 ? '' : 's'}
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items or category…"
              className="h-8 pl-8 text-xs"
              aria-label="Search menu items"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2.5 p-5">
              {[0, 1, 2, 3, 4].map((k) => (
                <Skeleton key={k} className="h-8 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-muted-foreground px-6 py-10 text-center text-sm">
              No matching menu items for this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 sm:pl-6">Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Qty sold</TableHead>
                    <TableHead className="text-right">Voids</TableHead>
                    <TableHead className="pr-5 text-right sm:pr-6">Gross sales</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={`${item.category_name}-${item.item_name}`}>
                      <TableCell className="pl-5 font-medium sm:pl-6">{item.item_name}</TableCell>
                      <TableCell className="text-muted-foreground">{item.category_name}</TableCell>
                      <TableCell>
                        <Badge variant={dietaryBadgeVariant(item.dietary_type)} className="text-[10px]">
                          {item.dietary_type.replaceAll('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {(item.quantity_thousandths / 1000).toLocaleString('en-IN', {
                          maximumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${item.void_count > 0 ? 'text-destructive font-medium' : 'text-muted-foreground'}`}
                      >
                        {item.void_count}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                        {formatINR(item.gross_minor)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function TaxesGstr1Tab({
  taxReport,
  gstr1,
  loading,
}: {
  taxReport: TaxReportResponse | null;
  gstr1: Gstr1ReportResponse | null;
  loading: boolean;
}) {
  const slabData = useMemo<ChartDatum[]>(() => {
    return (taxReport?.slabs ?? []).map((slab, idx) => ({
      id: `slab_${idx}`,
      label: `${slab.label} (${(slab.rate_bps / 100).toFixed(1)}%)`,
      tax: paiseToRupees(slab.tax_minor),
    }));
  }, [taxReport]);

  const slabConfig = useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {};
    const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-5)', 'var(--chart-4)'];
    slabData.forEach((row, idx) => {
      cfg[String(row.id)] = { label: String(row.label), color: palette[idx % palette.length] };
    });
    return cfg;
  }, [slabData]);

  return (
    <div className="flex flex-col gap-5">
      {gstr1 && gstr1.missing_hsn_items.length > 0 ? (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>
            {gstr1.missing_hsn_items.length} item{gstr1.missing_hsn_items.length === 1 ? '' : 's'} using fallback SAC 996331
          </AlertTitle>
          <AlertDescription>
            Review HSN/SAC codes before filing GSTR-1 with your CA:{' '}
            {gstr1.missing_hsn_items
              .slice(0, 5)
              .map((m) => m.item_name)
              .join(', ')}
            {gstr1.missing_hsn_items.length > 5 ? '…' : ''}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <KpiStrip
          loading={loading}
          columns={4}
          metrics={[
            {
              id: 'b2c',
              label: 'B2C sales',
              value: paiseToRupees(taxReport?.b2c_total_minor),
              format: INR_WHOLE,
              subtitle: `${taxReport?.b2c_bill_count ?? 0} retail bills`,
            },
            {
              id: 'b2b',
              label: 'B2B sales',
              value: paiseToRupees(taxReport?.b2b_total_minor),
              format: INR_WHOLE,
              subtitle: `${taxReport?.b2b_bill_count ?? 0} GSTIN bills`,
            },
            {
              id: 'gst-total',
              label: 'Total GST',
              value: paiseToRupees(taxReport?.total_tax_minor),
              format: INR_WHOLE,
              subtitle: `${taxReport?.slabs.length ?? 0} active tax slabs`,
            },
            {
              id: 'credit-notes',
              label: 'Credit notes',
              value: gstr1?.docs.credit_notes_issued ?? 0,
              format: { maximumFractionDigits: 0 },
              subtitle: `${gstr1?.docs.cancelled ?? 0} cancelled docs`,
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="gap-0 py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">GST by slab</CardTitle>
            <CardDescription className="text-xs">Distribution of tax collected</CardDescription>
          </CardHeader>
          <CardContent className="px-5 py-5 sm:px-6">
            <DonutChart
              data={slabData}
              index="id"
              dataKey="tax"
              config={slabConfig}
              label="GST tax collected by slab"
              locale="en-IN"
              format={INR_WHOLE}
              valueLabel="Total GST"
              loading={loading}
              empty="No tax slabs recorded."
              className="h-60"
            >
              <DonutChartCentre />
              <ChartLegend position="bottom" />
              <ChartTooltip />
            </DonutChart>
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">Tax slab summary</CardTitle>
            <CardDescription className="text-xs">
              Place of supply: {gstr1?.place_of_supply ?? '—'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 sm:pl-6">Slab</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Taxable value</TableHead>
                    <TableHead className="pr-5 text-right sm:pr-6">Tax</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(taxReport?.slabs ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground py-8 text-center text-sm">
                        No GST entries in this period.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (taxReport?.slabs ?? []).map((slab) => (
                      <TableRow key={`${slab.label}-${slab.rate_bps}`}>
                        <TableCell className="pl-5 font-medium sm:pl-6">{slab.label}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {(slab.rate_bps / 100).toFixed(2)}%
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(slab.taxable_minor)}
                        </TableCell>
                        <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                          {formatINR(slab.tax_minor)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {gstr1 ? (
        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <Tabs defaultValue="hsn">
            <CardHeader className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <CardTitle className="text-[15px] font-semibold tracking-tight">GSTR-1 schedules</CardTitle>
                <CardDescription className="text-xs">
                  Docs {gstr1.docs.invoice_from ?? '—'} to {gstr1.docs.invoice_to ?? '—'} ({gstr1.docs.total_issued} issued)
                </CardDescription>
              </div>
              <TabsList>
                <TabsTab value="hsn">HSN ({gstr1.hsn.length})</TabsTab>
                <TabsTab value="b2cs">B2CS ({gstr1.b2cs.length})</TabsTab>
                <TabsTab value="b2b">B2B ({gstr1.b2b.length})</TabsTab>
                <TabsTab value="cdn">CDNR ({gstr1.cdnr.length + gstr1.cdnur.length})</TabsTab>
              </TabsList>
            </CardHeader>

            <CardContent className="p-0">
              <TabsPanel value="hsn" className="m-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">HSN / SAC</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead className="text-right">Taxable</TableHead>
                        <TableHead className="text-right">GST</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gstr1.hsn.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-muted-foreground py-8 text-center text-sm">
                            No HSN rows for this period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        gstr1.hsn.map((row) => (
                          <TableRow key={`${row.hsn_sac}-${row.rate_pct}`}>
                            <TableCell className="pl-5 font-mono text-xs font-medium sm:pl-6">
                              {row.hsn_sac}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{row.rate_pct}%</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {(row.quantity_thousandths / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.taxable_minor)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.tax_minor)}</TableCell>
                            <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                              {formatINR(row.total_value_minor)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsPanel>

              <TabsPanel value="b2cs" className="m-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">Place of supply</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                        <TableHead className="text-right">Taxable</TableHead>
                        <TableHead className="text-right">CGST</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">SGST</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gstr1.b2cs.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-muted-foreground py-8 text-center text-sm">
                            No B2CS supplies recorded.
                          </TableCell>
                        </TableRow>
                      ) : (
                        gstr1.b2cs.map((row) => (
                          <TableRow key={`${row.place_of_supply}-${row.rate_pct}`}>
                            <TableCell className="pl-5 font-medium sm:pl-6">{row.place_of_supply}</TableCell>
                            <TableCell className="text-right tabular-nums">{row.rate_pct}%</TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.taxable_minor)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.cgst_minor)}</TableCell>
                            <TableCell className="pr-5 text-right tabular-nums sm:pr-6">{formatINR(row.sgst_minor)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsPanel>

              <TabsPanel value="b2b" className="m-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">Invoice</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Buyer GSTIN</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                        <TableHead className="text-right">Taxable</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gstr1.b2b.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-muted-foreground py-8 text-center text-sm">
                            No B2B invoices with GSTIN in this period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        gstr1.b2b.map((row) => (
                          <TableRow key={row.invoice_number}>
                            <TableCell className="pl-5 font-mono text-xs font-medium sm:pl-6">
                              {row.invoice_number}
                            </TableCell>
                            <TableCell className="text-muted-foreground tabular-nums">{row.invoice_date}</TableCell>
                            <TableCell className="font-mono text-xs">{row.buyer_gstin}</TableCell>
                            <TableCell className="text-right tabular-nums">{row.rate_pct}%</TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.taxable_minor)}</TableCell>
                            <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                              {formatINR(row.invoice_value_minor)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsPanel>

              <TabsPanel value="cdn" className="m-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-5 sm:pl-6">Credit note</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Original invoice</TableHead>
                        <TableHead className="text-right">Tax</TableHead>
                        <TableHead className="pr-5 text-right sm:pr-6">Note value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...gstr1.cdnr, ...gstr1.cdnur].length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-muted-foreground py-8 text-center text-sm">
                            No credit notes issued in this period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        [...gstr1.cdnr, ...gstr1.cdnur].map((row) => (
                          <TableRow key={row.note_number}>
                            <TableCell className="pl-5 font-mono text-xs font-medium sm:pl-6">
                              {row.note_number}
                            </TableCell>
                            <TableCell className="text-muted-foreground tabular-nums">{row.note_date}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {row.original_invoice_number ?? '—'}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatINR(row.tax_minor)}</TableCell>
                            <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                              {formatINR(row.note_value_minor)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsPanel>
            </CardContent>
          </Tabs>
        </Card>
      ) : null}
    </div>
  );
}

export function TendersShiftsTab({
  tenders,
  shifts,
  zReports,
  loading,
}: {
  tenders: TenderBreakdownRow[];
  shifts: CashShiftReportRow[];
  zReports: ZReportRow[];
  loading: boolean;
}) {
  const tenderBarData = useMemo<ChartDatum[]>(() => {
    const grouped = new Map<string, number>();
    for (const row of tenders) {
      const label = tenderLabel(row.tender_type);
      grouped.set(label, (grouped.get(label) ?? 0) + row.amount_minor);
    }
    return Array.from(grouped.entries()).map(([name, minor]) => ({
      name,
      amount: paiseToRupees(minor),
    }));
  }, [tenders]);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="gap-0 py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">Payment tenders</CardTitle>
            <CardDescription className="text-xs">Share of collections by mode</CardDescription>
          </CardHeader>
          <CardContent className="px-5 py-5 sm:px-6">
            <BarList
              data={tenderBarData}
              index="name"
              config={{ amount: { label: 'Collected', color: 'var(--chart-1)' } }}
              label="Payments collected by tender type"
              locale="en-IN"
              format={INR_WHOLE}
              share
              loading={loading}
              empty="No payments collected in this window."
            />
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">Transaction breakdown</CardTitle>
            <CardDescription className="text-xs">Settlements, refunds, and tips</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 sm:pl-6">Mode</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Txns</TableHead>
                    <TableHead className="text-right">Tips</TableHead>
                    <TableHead className="pr-5 text-right sm:pr-6">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-muted-foreground py-8 text-center text-sm">
                        No transactions in this period.
                      </TableCell>
                    </TableRow>
                  ) : (
                    tenders.map((t) => (
                      <TableRow key={`${t.tender_type}-${t.payment_type}`}>
                        <TableCell className="pl-5 font-medium sm:pl-6">{tenderLabel(t.tender_type)}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{t.payment_type}</TableCell>
                        <TableCell className="text-right tabular-nums">{t.tx_count}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatINR(t.tip_minor)}</TableCell>
                        <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                          {formatINR(t.amount_minor)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
          <CardTitle className="text-[15px] font-semibold tracking-tight">Cash shifts</CardTitle>
          <CardDescription className="text-xs">Opening float, expected vs counted cash</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Opened</TableHead>
                  <TableHead>Cashier</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Expected</TableHead>
                  <TableHead className="text-right">Counted</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">Variance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shifts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground py-8 text-center text-sm">
                      No cash shifts logged in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  shifts.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="pl-5 text-xs tabular-nums sm:pl-6">
                        {formatISTDateTime(s.opened_at)}
                      </TableCell>
                      <TableCell className="font-medium">{s.opened_by_name}</TableCell>
                      <TableCell>
                        <Badge variant={s.status === 'OPEN' ? 'default' : 'secondary'} className="text-[10px]">
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatINR(s.opening_cash_minor)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.expected_cash_minor != null ? formatINR(s.expected_cash_minor) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.counted_cash_minor != null ? formatINR(s.counted_cash_minor) : '—'}
                      </TableCell>
                      <TableCell
                        className={`pr-5 text-right font-medium tabular-nums sm:pr-6 ${
                          (s.variance_minor ?? 0) < 0
                            ? 'text-destructive'
                            : (s.variance_minor ?? 0) > 0
                              ? 'text-success-foreground'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {s.variance_minor != null ? formatINR(s.variance_minor) : '—'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
          <CardTitle className="text-[15px] font-semibold tracking-tight">Day-End Z-Reports</CardTitle>
          <CardDescription className="text-xs">Closed business days and invoice sequences</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 sm:pl-6">Business date</TableHead>
                  <TableHead>Closed by</TableHead>
                  <TableHead>Invoice range</TableHead>
                  <TableHead className="text-right">Bills</TableHead>
                  <TableHead className="text-right">Tax</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                  <TableHead className="pr-5 text-right sm:pr-6">Grand total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zReports.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground py-8 text-center text-sm">
                      No Z-reports generated in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  zReports.map((z) => (
                    <TableRow key={z.id}>
                      <TableCell className="pl-5 font-medium tabular-nums sm:pl-6">
                        {formatISTDate(z.business_date)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{z.closed_by_name}</TableCell>
                      <TableCell className="text-muted-foreground font-mono text-xs">
                        {z.bill_seq_min && z.bill_seq_max ? `${z.bill_seq_min} – ${z.bill_seq_max}` : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{z.bill_count}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatINR(z.tax_total_minor)}</TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${
                          z.variance_minor < 0
                            ? 'text-destructive font-medium'
                            : z.variance_minor > 0
                              ? 'text-success-foreground font-medium'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {formatINR(z.variance_minor)}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                        {formatINR(z.grand_total_sum_minor)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function PeakHoursTab({
  peakHours,
  loading,
}: {
  peakHours: PeakHoursResponse | null;
  loading: boolean;
}) {
  const matrixData = useMemo<ChartDatum[]>(() => {
    const map = new Map<string, number>();
    for (const cell of peakHours?.cells ?? []) {
      map.set(`${cell.day_of_week}:${cell.hour_ist}`, paiseToRupees(cell.gross_sales_minor));
    }
    const rows: ChartDatum[] = [];
    for (let dow = 0; dow < 7; dow++) {
      for (let hr = 0; hr < 24; hr++) {
        rows.push({
          day: dow,
          hour: hr,
          sales: map.get(`${dow}:${hr}`) ?? 0,
        });
      }
    }
    return rows;
  }, [peakHours]);

  const peakSummary = useMemo(() => {
    if (!peakHours?.cells.length) return null;
    const sorted = [...peakHours.cells].sort((a, b) => b.gross_sales_minor - a.gross_sales_minor);
    const best = sorted[0];
    if (!best || best.gross_sales_minor <= 0) return null;
    return `${DAY_NAMES[best.day_of_week]} at ${hourLabel(best.hour_ist)} (${formatINR(best.gross_sales_minor)} · ${best.bill_count} bills)`;
  }, [peakHours]);

  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
        <CardTitle className="text-[15px] font-semibold tracking-tight">
          Peak hour sales heatmap
        </CardTitle>
        <CardDescription className="text-xs">
          {peakSummary ? `Busiest slot: ${peakSummary}` : 'Hourly gross sales across days of the week (IST)'}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto px-5 py-5 sm:px-6">
        <div className="min-w-[680px]">
          <HeatmapChart
            data={matrixData}
            x="hour"
            y="day"
            value="sales"
            xValues={HOURS_24}
            yValues={[1, 2, 3, 4, 5, 6, 0]}
            xFormat={hourLabel}
            yFormat={(v) => DAY_NAMES[Number(v)] ?? String(v)}
            config={{ sales: { label: 'Gross sales', color: 'var(--chart-1)' } }}
            label="Gross sales by day of week and hour in IST"
            locale="en-IN"
            format={INR_WHOLE}
            loading={loading}
            className="h-64"
          >
            <HeatmapLegend position="top" />
            <Heatmap />
            <ChartTooltip />
          </HeatmapChart>
          {peakHours && peakHours.max_gross_sales_minor > 0 ? (
            <p className="text-muted-foreground mt-3 text-xs tabular-nums">
              Peak cell: {formatCompactRupees(paiseToRupees(peakHours.max_gross_sales_minor))} gross sales
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function LeakageBooksTab({
  leakage,
  accounting,
  loading,
}: {
  leakage: LeakageReportResponse | null;
  accounting: AccountingExportResponse | null;
  loading: boolean;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        <KpiStrip
          loading={loading}
          columns={4}
          metrics={[
            {
              id: 'lk-disc',
              label: 'Discounts given',
              value: paiseToRupees(leakage?.discount_total_minor),
              format: INR_WHOLE,
              subtitle: 'Bill & item discounts',
            },
            {
              id: 'lk-cancel',
              label: 'Cancelled bills',
              value: paiseToRupees(leakage?.cancelled_bills_minor),
              format: INR_WHOLE,
              subtitle: `${leakage?.total_reprints ?? 0} bill reprints`,
            },
            {
              id: 'lk-refund',
              label: 'Refund credit notes',
              value: paiseToRupees(leakage?.refund_credit_notes_minor),
              format: INR_WHOLE,
              subtitle: 'Issued in period',
            },
            {
              id: 'lk-comp',
              label: 'Complimentary value',
              value: paiseToRupees(leakage?.complimentary_value_minor),
              format: INR_WHOLE,
              subtitle: `${leakage?.voided_items_count ?? 0} voided KOT items`,
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">Activity by staff</CardTitle>
            <CardDescription className="text-xs">Voids, comps, discounts, reprints</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 sm:pl-6">Staff</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead className="pr-5 text-right sm:pr-6">Events</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(leakage?.by_actor ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-muted-foreground py-8 text-center text-sm">
                        No sensitive actions logged.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (leakage?.by_actor ?? []).map((row, idx) => (
                      <TableRow key={`${row.actor_name}-${row.action}-${idx}`}>
                        <TableCell className="pl-5 font-medium sm:pl-6">{row.actor_name}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {row.action.replaceAll('_', ' ')}
                        </TableCell>
                        <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                          {row.event_count}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="border-b border-line px-5 py-4 sm:px-6">
            <CardTitle className="text-[15px] font-semibold tracking-tight">
              Tally &amp; Zoho daily journals
            </CardTitle>
            <CardDescription className="text-xs">
              Click Export CSV above to download this accounting voucher feed
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 sm:pl-6">Date</TableHead>
                    <TableHead>Voucher</TableHead>
                    <TableHead>Ledger</TableHead>
                    <TableHead className="text-right">CGST</TableHead>
                    <TableHead className="text-right">SGST</TableHead>
                    <TableHead className="pr-5 text-right sm:pr-6">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(accounting?.rows ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-muted-foreground py-8 text-center text-sm">
                        No sales or purchase journal entries yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (accounting?.rows ?? []).map((row, idx) => (
                      <TableRow key={`${row.date}-${row.voucher_type}-${row.ledger_name}-${idx}`}>
                        <TableCell className="pl-5 tabular-nums sm:pl-6">
                          {formatISTDate(row.date)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={row.voucher_type === 'Sales' ? 'outline' : 'secondary'}
                            className="text-[10px]"
                          >
                            {row.voucher_type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground truncate max-w-44">
                          {row.ledger_name}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatINR(row.cgst_minor)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatINR(row.sgst_minor)}</TableCell>
                        <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                          {formatINR(row.total_minor)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
