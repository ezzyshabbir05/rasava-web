import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { formatINR, formatISTDateTime, type RasavaApiClient } from '../../lib/index.ts';

interface OutletRankRow extends Record<string, unknown> {
  outlet_id: string;
  outlet_code: string;
  trade_name: string;
  city: string;
  bill_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  tax_minor: number;
  discount_minor: number;
  refund_minor: number;
  cancelled_count: number;
  avg_bill_minor: number;
  cogs_minor: number;
  food_cost_pct: number;
}

interface HoSummary {
  from_date: string;
  to_date: string;
  bill_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  tax_total_minor: number;
  discount_total_minor: number;
  refund_total_minor: number;
  cancelled_count: number;
  avg_bill_minor: number;
  cogs_minor: number;
  food_cost_pct: number;
  outlets: OutletRankRow[];
  daily: Array<{ date: string; bill_count: number; gross_sales_minor: number }>;
}

interface AuditFeedRow extends Record<string, unknown> {
  id: string;
  outlet_name: string;
  action: string;
  actor_name: string;
  approved_by_name: string | null;
  reason: string;
  created_at: string;
}

function istDateOffset(daysAgo: number): string {
  const istMs = Date.now() + 330 * 60 * 1000 - daysAgo * 86_400_000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export function HoReportsPage({ api }: { api: RasavaApiClient }) {
  const [preset, setPreset] = useState<'today' | '7d' | 'month'>('7d');
  const [tab, setTab] = useState<'rankings' | 'audit'>('rankings');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [summary, setSummary] = useState<HoSummary | null>(null);
  const [feed, setFeed] = useState<AuditFeedRow[]>([]);

  const { from, to } = useMemo(() => {
    const today = istDateOffset(0);
    if (preset === 'today') return { from: today, to: today };
    if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
    return { from: istDateOffset(6), to: today };
  }, [preset]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const [s, f] = await Promise.all([
        api.request<HoSummary>(`/api/v1/ho/reports/summary${qs}`),
        api.request<AuditFeedRow[]>(`/api/v1/ho/reports/audit-feed${qs}`),
      ]);
      setSummary(s);
      setFeed(f);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load brand analytics.');
    } finally {
      setLoading(false);
    }
  }, [api, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxDaily = useMemo(
    () => Math.max(1, ...(summary?.daily.map((d) => d.gross_sales_minor) ?? [1])),
    [summary],
  );

  const rankCols: TableColumn<OutletRankRow>[] = [
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(1.4, { minWidth: 190 }),
      renderCell: (r) => (
        <VStack gap={0.5}>
          <Text weight="semibold" size="sm">{r.trade_name}</Text>
          <Text type="supporting" color="secondary">{r.outlet_code} · {r.city}</Text>
        </VStack>
      ),
    },
    { key: 'bill_count', header: 'Bills', width: pixel(80), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.bill_count}</Text> },
    { key: 'gross_sales_minor', header: 'Gross Sales', width: pixel(130), align: 'end', renderCell: (r) => <Text weight="semibold" hasTabularNumbers>{formatINR(r.gross_sales_minor)}</Text> },
    { key: 'avg_bill_minor', header: 'Avg Ticket', width: pixel(115), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.avg_bill_minor)}</Text> },
    {
      key: 'food_cost_pct',
      header: 'Food Cost %',
      width: pixel(115),
      align: 'end',
      renderCell: (r) => (
        <Token
          label={`${r.food_cost_pct.toFixed(1)}%`}
          color={r.food_cost_pct > 38 ? 'red' : r.food_cost_pct > 30 ? 'yellow' : 'green'}
          size="sm"
        />
      ),
    },
    { key: 'refund_minor', header: 'Refunds', width: pixel(110), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatINR(r.refund_minor)}</Text> },
    { key: 'cancelled_count', header: 'Cancels', width: pixel(85), align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.cancelled_count}</Text> },
  ];

  const auditCols: TableColumn<AuditFeedRow>[] = [
    { key: 'created_at', header: 'When', width: pixel(155), renderCell: (a) => <Text size="sm">{formatISTDateTime(a.created_at)}</Text> },
    { key: 'outlet_name', header: 'Outlet', width: pixel(150), renderCell: (a) => <Text weight="medium" size="sm">{a.outlet_name}</Text> },
    { key: 'action', header: 'Event', width: pixel(150), renderCell: (a) => <Token label={a.action.replaceAll('_', ' ')} color={a.action.includes('VOID') || a.action.includes('REFUND') || a.action.includes('CREDIT') ? 'red' : 'yellow'} size="sm" /> },
    { key: 'actor_name', header: 'By', width: pixel(130), renderCell: (a) => <Text size="sm">{a.actor_name || '—'}</Text> },
    { key: 'reason', header: 'Reason', width: proportional(1.4, { minWidth: 160 }), renderCell: (a) => <Text size="sm" color="secondary">{a.reason || '—'}</Text> },
  ];

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
        <SegmentedControl label="Date range" size="sm" value={preset} onChange={(v) => setPreset(v as typeof preset)}>
          <SegmentedControlItem value="today" label="Today" />
          <SegmentedControlItem value="7d" label="Last 7 Days" />
          <SegmentedControlItem value="month" label="This Month" />
        </SegmentedControl>
      </HStack>

      {err && <Banner status="error" title="Unable to load brand analytics" description={err} />}

      {loading && !summary ? (
        <Center padding={8}><Spinner size="md" /></Center>
      ) : summary ? (
        <>
          <Section variant="transparent" paddingInline={0} paddingBlock={0} dividers={['bottom']}>
            <Grid columns={{ minWidth: 160, max: 4, repeat: 'fit' }} gap={5}>
              <VStack gap={1} paddingBlockEnd={4}>
                <Text size="sm" color="secondary">Brand Gross Sales</Text>
                <Heading level={2}>
                  <Text display="inline" hasTabularNumbers>{formatINR(summary.gross_sales_minor)}</Text>
                </Heading>
                <Text size="xsm" color="secondary">{summary.bill_count} bills</Text>
              </VStack>
              <VStack gap={1} paddingBlockEnd={4}>
                <Text size="sm" color="secondary">Net Sales (ex-GST)</Text>
                <Heading level={2}>
                  <Text display="inline" hasTabularNumbers>{formatINR(summary.net_sales_minor)}</Text>
                </Heading>
                <Text size="xsm" color="secondary">Avg ticket {formatINR(summary.avg_bill_minor)}</Text>
              </VStack>
              <VStack gap={1} paddingBlockEnd={4}>
                <Text size="sm" color="secondary">Theoretical Food Cost</Text>
                <Heading level={2}>
                  <Text display="inline" hasTabularNumbers>{summary.food_cost_pct.toFixed(1)}%</Text>
                </Heading>
                <Text size="xsm" color="secondary">{formatINR(summary.cogs_minor)}</Text>
              </VStack>
              <VStack gap={1} paddingBlockEnd={4}>
                <Text size="sm" color="secondary">Refunds &amp; Discounts</Text>
                <Heading level={2}>
                  <Text display="inline" hasTabularNumbers>{formatINR(summary.refund_total_minor + summary.discount_total_minor)}</Text>
                </Heading>
                <Text size="xsm" color="secondary">{summary.cancelled_count} cancelled</Text>
              </VStack>
            </Grid>
          </Section>

          <TabList value={tab} onChange={(v) => setTab(v as typeof tab)} size="sm">
            <Tab value="rankings" label="Outlet Rankings" />
            <Tab value="audit" label={`Exception & Void Feed (${feed.length})`} />
          </TabList>

          {tab === 'rankings' ? (
            <VStack gap={4}>
              <Section variant="section" padding={0}>
                {summary.outlets.length === 0 ? (
                  <EmptyState title="No sales data yet" description="Settled bills from your outlets appear here automatically." />
                ) : (
                  <Table<OutletRankRow> data={summary.outlets} columns={rankCols} idKey="outlet_id" hasHover />
                )}
              </Section>
              {summary.daily.length > 0 && (
                <Card padding={4}>
                  <VStack gap={3}>
                    <Heading level={5}>Daily Brand Revenue Trend</Heading>
                    {summary.daily.map((d) => (
                      <HStack key={d.date} gap={3} vAlign="center">
                        <Text size="sm" weight="medium">{d.date}</Text>
                        <ProgressBar value={Math.round((d.gross_sales_minor / maxDaily) * 100)} label={d.date} isLabelHidden />
                        <Text size="sm" hasTabularNumbers>{formatINR(d.gross_sales_minor)}</Text>
                      </HStack>
                    ))}
                  </VStack>
                </Card>
              )}
            </VStack>
          ) : (
            <Section variant="section" padding={0}>
              {feed.length === 0 ? (
                <EmptyState title="Clean audit trail" description="No voids, comps, reprints, discounts, or credit notes recorded in this period." />
              ) : (
                <Table<AuditFeedRow> data={feed} columns={auditCols} idKey="id" hasHover />
              )}
            </Section>
          )}
        </>
      ) : null}
    </VStack>
  );
}
