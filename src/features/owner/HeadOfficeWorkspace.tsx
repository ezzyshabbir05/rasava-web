import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { BarChart3, Plus, Search, Store } from 'lucide-react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import {
  LicenseBadge,
  OUTLET_TYPE_OPTIONS,
  formatINR,
  type HoOverviewDto,
  type OutletDto,
  type RasavaApiClient,
} from '../../lib/index.ts';
import { routeTitle, type HoRouteId } from '../../lib/navigation.ts';
import { HoReportsPage } from './HoReportsPage.tsx';
import { StaffPanel } from './StaffPanel.tsx';

type OutletRow = OutletDto & Record<string, unknown>;
type RangePreset = 'today' | '7d' | 'month';

interface HoOutletSalesRow extends Record<string, unknown> {
  outlet_id: string;
  outlet_code: string;
  trade_name: string;
  city: string;
  bill_count: number;
  gross_sales_minor: number;
  avg_bill_minor: number;
}

interface HoSalesSummary {
  bill_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  avg_bill_minor: number;
  outlets: HoOutletSalesRow[];
}

function istDateOffset(daysAgo: number): string {
  const istMs = Date.now() + 330 * 60 * 1000 - daysAgo * 86_400_000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function outletTypeLabel(type: string): string {
  return OUTLET_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;
}

export function HeadOfficeWorkspace({
  api,
  route,
  outlets,
  onOpenOutlet,
  onFinishOutletSetup,
  onAddOutlet,
  onNavigate,
}: {
  api: RasavaApiClient;
  route: HoRouteId;
  outlets: OutletDto[];
  onOpenOutlet: (outletId: string) => void;
  onFinishOutletSetup: (outletId: string) => void;
  onAddOutlet: () => void;
  onNavigate: (next: HoRouteId) => void;
}) {
  const toast = useToast();
  const [preset, setPreset] = useState<RangePreset>('7d');
  const [overview, setOverview] = useState<HoOverviewDto | null>(null);
  const [sales, setSales] = useState<HoSalesSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const { from, to } = useMemo(() => {
    const today = istDateOffset(0);
    if (preset === 'today') return { from: today, to: today };
    if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
    return { from: istDateOffset(6), to: today };
  }, [preset]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
      const [ov, sr] = await Promise.all([
        api.request<HoOverviewDto>('/api/v1/ho/overview'),
        api.request<HoSalesSummary>(`/api/v1/ho/reports/summary${qs}`),
      ]);
      setOverview(ov);
      setSales(sr);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load Head Office overview' });
    } finally {
      setLoading(false);
    }
  }, [api, from, to, toast]);

  useEffect(() => {
    if (route === 'ho-overview' || route === 'ho-outlets') {
      void loadData();
    }
  }, [route, outlets.length, loadData]);

  const directoryRows = useMemo<OutletRow[]>(() => {
    const base = overview?.outlets ?? outlets;
    const q = search.trim().toLowerCase();
    const filtered = !q
      ? base
      : base.filter(
          (o) =>
            o.trade_name.toLowerCase().includes(q) ||
            o.outlet_code.toLowerCase().includes(q) ||
            o.city.toLowerCase().includes(q) ||
            o.master_station_code.toLowerCase().includes(q),
        );
    return filtered as OutletRow[];
  }, [overview, outlets, search]);

  const salesByOutletId = useMemo(() => {
    const map = new Map<string, HoOutletSalesRow>();
    for (const s of sales?.outlets ?? []) {
      map.set(s.outlet_id, s);
    }
    return map;
  }, [sales]);

  const overviewRows = useMemo<OutletRow[]>(() => {
    return (overview?.outlets ?? outlets) as OutletRow[];
  }, [overview, outlets]);

  const overviewColumns: TableColumn<OutletRow>[] = [
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(1.6, { minWidth: 200 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text weight="semibold">{o.trade_name}</Text>
          <Text type="supporting" size="xsm" color="secondary">
            {o.city} · {outletTypeLabel(o.outlet_type)}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'gross_sales_minor',
      header: 'Sales',
      width: pixel(135),
      align: 'end',
      renderCell: (o) => {
        const row = salesByOutletId.get(o.id);
        return (
          <Text weight="semibold" hasTabularNumbers>
            {row ? formatINR(row.gross_sales_minor) : '—'}
          </Text>
        );
      },
    },
    {
      key: 'bill_count',
      header: 'Bills',
      width: pixel(90),
      align: 'end',
      renderCell: (o) => {
        const row = salesByOutletId.get(o.id);
        return <Text hasTabularNumbers>{row ? row.bill_count : '—'}</Text>;
      },
    },
    {
      key: 'avg_bill_minor',
      header: 'Avg Ticket',
      width: pixel(120),
      align: 'end',
      renderCell: (o) => {
        const row = salesByOutletId.get(o.id);
        return <Text hasTabularNumbers>{row && row.bill_count > 0 ? formatINR(row.avg_bill_minor) : '—'}</Text>;
      },
    },
    {
      key: 'id',
      header: '',
      width: pixel(190),
      align: 'end',
      renderCell: (o) => (
        <HStack gap={1.5} justify="end">
          {!o.setup_completed_at && (
            <Button
              label="Finish Setup"
              size="sm"
              variant="secondary"
              onClick={() => onFinishOutletSetup(o.id)}
            />
          )}
          <Button
            label="Open"
            size="sm"
            variant="ghost"
            onClick={() => onOpenOutlet(o.id)}
          />
        </HStack>
      ),
    },
  ];

  const directoryColumns: TableColumn<OutletRow>[] = [
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(1.5, { minWidth: 210 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <HStack gap={1.5} vAlign="center">
            <Text weight="semibold">{o.trade_name}</Text>
            <Text type="code" size="sm" color="secondary">{o.outlet_code}</Text>
          </HStack>
          <Text type="supporting" color="secondary">
            {outletTypeLabel(o.outlet_type)} · {o.city}, {o.state_name}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'setup_completed_at',
      header: 'Setup',
      width: pixel(110),
      renderCell: (o) => (
        <Text size="sm" color={o.setup_completed_at ? 'secondary' : undefined}>
          {o.setup_completed_at ? 'Complete' : 'Pending'}
        </Text>
      ),
    },
    {
      key: 'license',
      header: 'License',
      width: pixel(140),
      renderCell: (o) => <LicenseBadge status={o.license.status} />,
    },
    {
      key: 'master_station_code',
      header: 'Master Station',
      width: pixel(150),
      renderCell: (o) => (
        <Text type="code" size="sm" color={o.master_station_status === 'ACTIVE' ? undefined : 'secondary'}>
          {o.master_station_code}
        </Text>
      ),
    },
    {
      key: 'id',
      header: '',
      width: pixel(200),
      align: 'end',
      renderCell: (o) => (
        <HStack gap={1.5} justify="end">
          {!o.setup_completed_at && (
            <Button
              label="Finish Setup"
              size="sm"
              variant="secondary"
              onClick={() => onFinishOutletSetup(o.id)}
            />
          )}
          <Button
            label="Open"
            size="sm"
            variant={o.setup_completed_at ? 'secondary' : 'ghost'}
            onClick={() => onOpenOutlet(o.id)}
          />
        </HStack>
      ),
    },
  ];

  const setupPendingCount = overview?.setup_pending_outlets ?? outlets.filter((o) => !o.setup_completed_at).length;
  const hasSales = Boolean(sales && sales.bill_count > 0);

  return (
    <Layout
      height="fill"
      header={
        <WorkspaceHeader
          title={`Head Office — ${routeTitle(route)}`}
          endContent={
            route === 'ho-outlets' ? (
              <Button
                label="Add Outlet"
                size="sm"
                variant="primary"
                icon={<Icon icon={Plus} size="sm" />}
                onClick={onAddOutlet}
              />
            ) : undefined
          }
        />
      }
      content={
        <LayoutContent padding={5}>
          {route === 'ho-overview' && (
            <VStack gap={6} width="100%">
              <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                <Text size="sm" color="secondary">
                  {from === to ? from : `${from} – ${to}`}
                </Text>
                <SegmentedControl
                  label="Date range"
                  size="sm"
                  value={preset}
                  onChange={(v) => setPreset(v as RangePreset)}
                >
                  <SegmentedControlItem label="Today" value="today" />
                  <SegmentedControlItem label="7 Days" value="7d" />
                  <SegmentedControlItem label="This Month" value="month" />
                </SegmentedControl>
              </HStack>

              {!sales && loading ? (
                <Center padding={8}>
                  <Spinner size="md" />
                </Center>
              ) : (
                <>
                  {hasSales && sales ? (
                    <Section variant="transparent" paddingInline={0} paddingBlock={0} dividers={['bottom']}>
                      <Grid columns={{ minWidth: 160, max: 4, repeat: 'fit' }} gap={5}>
                        <VStack gap={1} paddingBlockEnd={4}>
                          <Text size="sm" color="secondary">Brand Gross Sales</Text>
                          <Heading level={2}>
                            <Text display="inline" hasTabularNumbers>{formatINR(sales.gross_sales_minor)}</Text>
                          </Heading>
                        </VStack>
                        <VStack gap={1} paddingBlockEnd={4}>
                          <Text size="sm" color="secondary">Total Bills</Text>
                          <Heading level={2}>
                            <Text display="inline" hasTabularNumbers>{sales.bill_count}</Text>
                          </Heading>
                        </VStack>
                        <VStack gap={1} paddingBlockEnd={4}>
                          <Text size="sm" color="secondary">Average Ticket</Text>
                          <Heading level={2}>
                            <Text display="inline" hasTabularNumbers>{formatINR(sales.avg_bill_minor)}</Text>
                          </Heading>
                        </VStack>
                        <VStack gap={1} paddingBlockEnd={4}>
                          <Text size="sm" color="secondary">Net Sales (ex-GST)</Text>
                          <Heading level={2}>
                            <Text display="inline" hasTabularNumbers>{formatINR(sales.net_sales_minor)}</Text>
                          </Heading>
                        </VStack>
                      </Grid>
                    </Section>
                  ) : (
                    <Section variant="section" padding={6}>
                      <EmptyState
                        title="No brand sales synced yet"
                        description="Sales totals across all outlets appear here automatically once billing begins."
                        icon={<Icon icon={BarChart3} size="lg" />}
                      />
                    </Section>
                  )}

                  {setupPendingCount > 0 && (
                    <Banner
                      status="warning"
                      title={`${setupPendingCount} outlet${setupPendingCount > 1 ? 's' : ''} awaiting setup`}
                      description="Complete setup before linking a Master Billing PC."
                    />
                  )}

                  <VStack gap={3} width="100%">
                    <HStack justify="between" vAlign="center" width="100%">
                      <Heading level={5}>Outlets</Heading>
                      <Button
                        label="Manage all"
                        size="sm"
                        variant="ghost"
                        onClick={() => onNavigate('ho-outlets')}
                      />
                    </HStack>
                    <Section variant="section" padding={0}>
                      <Table<OutletRow> data={overviewRows} columns={overviewColumns} idKey="id" hasHover />
                    </Section>
                  </VStack>
                </>
              )}
            </VStack>
          )}

          {route === 'ho-outlets' && (
            <VStack gap={4}>
              <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                <VStack gap={0.5}>
                  <Heading level={4}>Outlets Directory</Heading>
                  <Text size="sm" color="secondary">{directoryRows.length} outlet(s)</Text>
                </VStack>
                <TextInput
                  label="Search outlets"
                  isLabelHidden
                  type="search"
                  size="sm"
                  startIcon={Search}
                  hasClear
                  width={260}
                  placeholder="Name, code, city, or station ID"
                  value={search}
                  onChange={setSearch}
                />
              </HStack>

              {directoryRows.length === 0 ? (
                <EmptyState
                  title="No matching outlets"
                  description="Try clearing your search or create a new outlet."
                  icon={<Icon icon={Store} size="lg" />}
                  actions={<Button label="Add Outlet" variant="primary" onClick={onAddOutlet} />}
                />
              ) : (
                <Section variant="section" padding={0}>
                  <Table<OutletRow> data={directoryRows} columns={directoryColumns} idKey="id" hasHover />
                </Section>
              )}
            </VStack>
          )}

          {route === 'ho-reports' && <HoReportsPage api={api} />}
          {route === 'ho-staff' && <StaffPanel api={api} scope="ho" outlets={outlets} />}
        </LayoutContent>
      }
    />
  );
}
