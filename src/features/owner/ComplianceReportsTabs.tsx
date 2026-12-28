import { useCallback, useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Spinner } from '@astryxdesign/core/Spinner';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { Download } from 'lucide-react';
import { KpiCard } from '../../components/ui/KpiCard.tsx';
import { formatINR, type RasavaApiClient } from '../../lib/index.ts';

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ComplianceReportsTab({
  api,
  outletId,
  from,
  to,
  mode,
}: {
  api: RasavaApiClient;
  outletId: string;
  from: string;
  to: string;
  mode: 'gstr1' | 'leakage' | 'peak' | 'cogs' | 'exports';
}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const endpoint =
      mode === 'gstr1'
        ? `/api/v1/outlets/${outletId}/reports/gstr1${qs}`
        : mode === 'leakage'
          ? `/api/v1/outlets/${outletId}/reports/leakage${qs}`
          : mode === 'peak'
            ? `/api/v1/outlets/${outletId}/reports/peak-hours${qs}`
            : mode === 'cogs'
              ? `/api/v1/outlets/${outletId}/reports/cogs${qs}`
              : `/api/v1/outlets/${outletId}/reports/accounting-export${qs}`;
    try {
      const res = await api.request<Record<string, unknown>>(endpoint);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [api, from, mode, outletId, to]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !data) {
    return <Center padding={8}><Spinner size="md" /></Center>;
  }

  if (mode === 'gstr1') {
    const b2b = (data.b2b as Array<Record<string, unknown>>) ?? [];
    const b2cs = (data.b2cs as Array<Record<string, unknown>>) ?? [];
    const hsn = (data.hsn as Array<Record<string, unknown>>) ?? [];
    const missing = (data.missing_hsn_items as Array<{ item_name: string; status: string }>) ?? [];
    const docs = (data.docs as Record<string, unknown>) ?? {};

    return (
      <VStack gap={4}>
        {missing.length > 0 && (
          <Banner
            status="warning"
            title={`${missing.length} item(s) using default SAC 996331`}
            description={`Assign explicit HSN/SAC codes in Menu for: ${missing.slice(0, 6).map((m) => m.item_name).join(', ')}${missing.length > 6 ? '…' : ''}.`}
          />
        )}
        <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
          <Text size="sm" color="secondary">
            Docs issued: {String(docs.total_issued ?? 0)} · Cancelled: {String(docs.cancelled ?? 0)} · Credit Notes: {String(docs.credit_notes_issued ?? 0)}
          </Text>
          <HStack gap={2}>
            <Button
              label="Download GSTR-1 JSON"
              size="sm"
              variant="primary"
              icon={<Icon icon={Download} size="sm" />}
              onClick={() => downloadBlob(`gstr1-${from}-to-${to}.json`, JSON.stringify(data, null, 2), 'application/json')}
            />
            <Button
              label="HSN CSV"
              size="sm"
              variant="secondary"
              icon={<Icon icon={Download} size="sm" />}
              onClick={() =>
                downloadBlob(
                  `gstr1-hsn-${from}-to-${to}.csv`,
                  toCsv(
                    ['HSN_SAC', 'Rate_Pct', 'Qty', 'Taxable_INR', 'Tax_INR', 'Total_INR'],
                    hsn.map((r) => [
                      String(r.hsn_sac ?? ''),
                      Number(r.rate_pct ?? 0),
                      (Number(r.quantity_thousandths ?? 0) / 1000).toFixed(2),
                      (Number(r.taxable_minor ?? 0) / 100).toFixed(2),
                      (Number(r.tax_minor ?? 0) / 100).toFixed(2),
                      (Number(r.total_value_minor ?? 0) / 100).toFixed(2),
                    ]),
                  ),
                  'text/csv;charset=utf-8;',
                )
              }
            />
          </HStack>
        </HStack>
        <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
          <KpiCard label="B2B Invoices" value={String(b2b.length)} />
          <KpiCard label="B2CS Rate Slabs" value={String(b2cs.length)} />
          <KpiCard label="HSN / SAC Rows" value={String(hsn.length)} />
        </Grid>
        <Section variant="section" padding={0}>
          {hsn.length === 0 ? (
            <EmptyState title="No GST invoices in range" description="HSN & GSTR-1 summaries populate from synced bills." />
          ) : (
            <Table
              data={hsn}
              idKey="hsn_sac"
              hasHover
              columns={[
                { key: 'hsn_sac', header: 'HSN / SAC', width: pixel(130), renderCell: (r) => <Text type="code" weight="semibold">{String(r.hsn_sac)}</Text> },
                { key: 'rate_pct', header: 'GST Rate', width: pixel(100), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{Number(r.rate_pct).toFixed(2)}%</Text> },
                { key: 'quantity_thousandths', header: 'Qty', width: pixel(90), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{(Number(r.quantity_thousandths) / 1000).toFixed(2)}</Text> },
                { key: 'taxable_minor', header: 'Taxable', width: pixel(130), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(Number(r.taxable_minor))}</Text> },
                { key: 'tax_minor', header: 'Tax', width: pixel(120), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(Number(r.tax_minor))}</Text> },
                { key: 'total_value_minor', header: 'Total', width: pixel(130), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(Number(r.total_value_minor))}</Text> },
              ]}
            />
          )}
        </Section>
      </VStack>
    );
  }

  if (mode === 'leakage') {
    const byActor = (data.by_actor as Array<{ actor_name: string; action: string; event_count: number }>) ?? [];
    return (
      <VStack gap={4}>
        <Grid columns={{ minWidth: 170, max: 4, repeat: 'fit' }} gap={3}>
          <KpiCard label="Discounts Given" value={formatINR(Number(data.discount_total_minor ?? 0))} />
          <KpiCard label="Cancelled Bills" value={formatINR(Number(data.cancelled_bills_minor ?? 0))} />
          <KpiCard label="Refund / Credit Notes" value={formatINR(Number(data.refund_credit_notes_minor ?? 0))} />
          <KpiCard label="NC / Complimentary" value={formatINR(Number(data.complimentary_value_minor ?? 0))} caption={`${Number(data.voided_items_count ?? 0)} void(s) · ${Number(data.total_reprints ?? 0)} reprint(s)`} />
        </Grid>
        <Section variant="section" padding={0}>
          {byActor.length === 0 ? (
            <EmptyState title="No leakage events" description="Zero voids, comps, reprints, or credit notes recorded." />
          ) : (
            <Table
              data={byActor.map((r, i) => ({ ...r, id: `${r.actor_name}-${r.action}-${i}` }))}
              idKey="id"
              hasHover
              columns={[
                { key: 'actor_name', header: 'Staff Member', width: proportional(1.4, { minWidth: 180 }), renderCell: (r) => <Text weight="semibold">{String(r.actor_name || '—')}</Text> },
                { key: 'action', header: 'Action', width: pixel(180), renderCell: (r) => <Token label={String(r.action).replaceAll('_', ' ')} color="yellow" size="sm" /> },
                { key: 'event_count', header: 'Count', width: pixel(100), align: 'end', renderCell: (r) => <Text hasTabularNumbers weight="bold">{Number(r.event_count)}</Text> },
              ]}
            />
          )}
        </Section>
      </VStack>
    );
  }

  if (mode === 'peak') {
    const cells = ((data.cells as Array<{ day_of_week: number; hour_ist: number; bill_count: number; gross_sales_minor: number }>) ?? [])
      .slice()
      .sort((a, b) => b.gross_sales_minor - a.gross_sales_minor);
    return (
      <Section variant="section" padding={0}>
        {cells.length === 0 ? (
          <EmptyState title="No hourly sales yet" description="Peak-hour IST demand slots appear after bills sync." />
        ) : (
          <Table
            data={cells.slice(0, 30).map((c) => ({ ...c, id: `${c.day_of_week}-${c.hour_ist}` }))}
            idKey="id"
            hasHover
            columns={[
              { key: 'day_of_week', header: 'Day', width: pixel(100), renderCell: (c) => <Text weight="semibold">{DOW_LABELS[c.day_of_week] ?? '—'}</Text> },
              { key: 'hour_ist', header: 'Hour (IST)', width: pixel(130), renderCell: (c) => <Text>{`${String(c.hour_ist).padStart(2, '0')}:00 – ${String((c.hour_ist + 1) % 24).padStart(2, '0')}:00`}</Text> },
              { key: 'bill_count', header: 'Bills', width: pixel(90), align: 'end', renderCell: (c) => <Text hasTabularNumbers>{c.bill_count}</Text> },
              { key: 'gross_sales_minor', header: 'Revenue', width: pixel(140), align: 'end', renderCell: (c) => <Text weight="semibold" hasTabularNumbers>{formatINR(c.gross_sales_minor)}</Text> },
            ]}
          />
        )}
      </Section>
    );
  }

  if (mode === 'cogs') {
    return (
      <Grid columns={{ minWidth: 190, max: 3, repeat: 'fit' }} gap={3}>
        <KpiCard label="Net Sales (ex-GST)" value={formatINR(Number(data.net_sales_minor ?? 0))} />
        <KpiCard label="Purchases (GRN)" value={formatINR(Number(data.purchases_minor ?? 0))} />
        <KpiCard label="Theoretical COGS" value={formatINR(Number(data.theoretical_cogs_minor ?? 0))} caption={`${Number(data.food_cost_pct ?? 0).toFixed(1)}% Food Cost`} />
        <KpiCard label="Wastage Cost" value={formatINR(Number(data.wastage_cost_minor ?? 0))} />
        <KpiCard label="Stock Count Variance" value={formatINR(Number(data.stock_count_variance_minor ?? 0))} />
        <KpiCard label="Gross Profit" value={formatINR(Number(data.gross_profit_minor ?? 0))} />
      </Grid>
    );
  }

  // Accounting exports (Tally & Zoho Books)
  const rows = (data.rows as Array<Record<string, unknown>>) ?? [];
  return (
    <Card padding={5}>
      <VStack gap={3}>
        <Heading level={5}>Accounting Exports ({rows.length} voucher rows)</Heading>
        <Text size="sm" color="secondary">
          Daily sales & purchase summary vouchers covering subtotal, discounts, charges, CGST/SGST split, and round-off.
        </Text>
        <HStack gap={2} wrap="wrap">
          <Button
            label="Export Tally CSV"
            variant="primary"
            icon={<Icon icon={Download} size="sm" />}
            onClick={() =>
              downloadBlob(
                `tally-${from}-to-${to}.csv`,
                toCsv(
                  ['Date', 'Voucher Type', 'Ledger', 'Subtotal', 'Discount', 'Charges', 'CGST', 'SGST', 'Round Off', 'Total'],
                  rows.map((r) => [
                    String(r.date), String(r.voucher_type), String(r.ledger_name),
                    (Number(r.subtotal_minor) / 100).toFixed(2),
                    (Number(r.discount_minor) / 100).toFixed(2),
                    (Number(r.charges_minor) / 100).toFixed(2),
                    (Number(r.cgst_minor) / 100).toFixed(2),
                    (Number(r.sgst_minor) / 100).toFixed(2),
                    (Number(r.round_off_minor) / 100).toFixed(2),
                    (Number(r.total_minor) / 100).toFixed(2),
                  ]),
                ),
                'text/csv;charset=utf-8;',
              )
            }
          />
          <Button
            label="Export Zoho Books CSV"
            variant="secondary"
            icon={<Icon icon={Download} size="sm" />}
            onClick={() =>
              downloadBlob(
                `zoho-books-${from}-to-${to}.csv`,
                toCsv(
                  ['Invoice Date', 'Entry Type', 'Account', 'SubTotal', 'Discount', 'CGST', 'SGST', 'Total'],
                  rows.map((r) => [
                    String(r.date), String(r.voucher_type), String(r.ledger_name),
                    (Number(r.subtotal_minor) / 100).toFixed(2),
                    (Number(r.discount_minor) / 100).toFixed(2),
                    (Number(r.cgst_minor) / 100).toFixed(2),
                    (Number(r.sgst_minor) / 100).toFixed(2),
                    (Number(r.total_minor) / 100).toFixed(2),
                  ]),
                ),
                'text/csv;charset=utf-8;',
              )
            }
          />
        </HStack>
      </VStack>
    </Card>
  );
}
