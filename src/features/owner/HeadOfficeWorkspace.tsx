import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Spinner } from '@astryxdesign/core/Spinner';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  Plus,
  RefreshCw,
  Search,
  Store,
} from 'lucide-react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import { KpiCard } from '../../components/ui/KpiCard.tsx';
import {
  LicenseBadge,
  OUTLET_TYPE_OPTIONS,
  type HoOverviewDto,
  type OutletDto,
  type RasavaApiClient,
} from '../../lib/index.ts';
import { routeTitle, type HoRouteId } from '../../lib/navigation.ts';
import { StaffPanel } from './StaffPanel.tsx';

type OutletRow = OutletDto & Record<string, unknown>;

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
  const [overview, setOverview] = useState<HoOverviewDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.request<HoOverviewDto>('/api/v1/ho/overview');
      setOverview(res);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load Head Office overview' });
    } finally {
      setLoading(false);
    }
  }, [api, toast]);

  useEffect(() => {
    if (route === 'ho-overview' || route === 'ho-outlets') {
      void loadOverview();
    }
  }, [route, outlets.length, loadOverview]);

  const rows = useMemo<OutletRow[]>(() => {
    const base = overview?.outlets ?? outlets;
    const filtered = !search.trim()
      ? base
      : base.filter(
          (o) =>
            o.trade_name.toLowerCase().includes(search.trim().toLowerCase()) ||
            o.outlet_code.toLowerCase().includes(search.trim().toLowerCase()) ||
            o.city.toLowerCase().includes(search.trim().toLowerCase()) ||
            o.master_station_code.toLowerCase().includes(search.trim().toLowerCase()),
        );
    return filtered as OutletRow[];
  }, [overview, outlets, search]);

  const columns: TableColumn<OutletRow>[] = [
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(1.5, { minWidth: 210 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <HStack gap={1.5} vAlign="center">
            <Text weight="semibold">{o.trade_name}</Text>
            <Text type="code" size="sm">{o.outlet_code}</Text>
          </HStack>
          <Text type="supporting" color="secondary">
            {outletTypeLabel(o.outlet_type)} · {o.city}, {o.state_name}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'license',
      header: 'License',
      width: pixel(150),
      renderCell: (o) => <LicenseBadge status={o.license.status} />,
    },
    {
      key: 'setup_completed_at',
      header: 'Setup',
      width: pixel(120),
      renderCell: (o) => (
        <HStack gap={1.5} vAlign="center">
          <StatusDot
            variant={o.setup_completed_at ? 'success' : 'warning'}
            label={o.setup_completed_at ? 'Complete' : 'Pending'}
          />
          <Text size="sm">{o.setup_completed_at ? 'Complete' : 'Pending'}</Text>
        </HStack>
      ),
    },
    {
      key: 'master_station_code',
      header: 'Master Station',
      width: pixel(165),
      renderCell: (o) => (
        <HStack gap={1.5} vAlign="center">
          <Text type="code" size="sm">{o.master_station_code}</Text>
          {o.master_station_status === 'ACTIVE' && (
            <StatusDot variant="success" label="Live" />
          )}
        </HStack>
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      width: pixel(210),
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

  return (
    <Layout
      height="fill"
      header={
        <WorkspaceHeader
          title={`Head Office — ${routeTitle(route)}`}
          endContent={
            <HStack gap={2} vAlign="center">
              {(route === 'ho-overview' || route === 'ho-outlets') && (
                <>
                  <Button
                    label="Add Outlet"
                    size="sm"
                    variant="primary"
                    icon={<Icon icon={Plus} size="sm" />}
                    onClick={onAddOutlet}
                  />
                  <Button
                    label="Refresh"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={RefreshCw} size="sm" />}
                    isLoading={loading}
                    onClick={() => void loadOverview()}
                  />
                </>
              )}
            </HStack>
          }
        />
      }
      content={
        <LayoutContent padding={5}>
          {route === 'ho-overview' && (
            <VStack gap={5}>
              {!overview && loading ? (
                <Center padding={8}>
                  <Spinner size="md" />
                </Center>
              ) : (
                <>
                  <Grid columns={{ minWidth: 200, max: 4, repeat: 'fit' }} gap={4}>
                    <KpiCard
                      label="Total Outlets"
                      value={String(overview?.total_outlets ?? outlets.length)}
                      caption={setupPendingCount > 0 ? `${setupPendingCount} pending setup` : 'All outlets configured'}
                    />
                    <KpiCard
                      label="Active Licenses"
                      value={String(overview?.active_licenses ?? 0)}
                      caption="POS billing enabled"
                    />
                    <KpiCard
                      label="Live Master Stations"
                      value={String(overview?.live_master_stations ?? 0)}
                      caption="Connected right now"
                    />
                    <KpiCard
                      label="Total Menu Items"
                      value={String(overview?.total_menu_items ?? 0)}
                      caption={`${overview?.total_staff ?? 0} active staff`}
                    />
                  </Grid>

                  {setupPendingCount > 0 && (
                    <Banner
                      status="warning"
                      title={`${setupPendingCount} outlet${setupPendingCount > 1 ? 's' : ''} awaiting setup`}
                      description="Finish outlet setup (format, profile, billing & channels) before linking a Master Billing PC."
                    />
                  )}

                  <VStack gap={3} width="100%">
                    <HStack justify="between" vAlign="center" width="100%">
                      <Heading level={4}>Outlets Health</Heading>
                      <Button
                        label="Manage All Outlets"
                        size="sm"
                        variant="ghost"
                        onClick={() => onNavigate('ho-outlets')}
                      />
                    </HStack>
                    <Section variant="section" padding={0}>
                      <Table<OutletRow> data={rows} columns={columns} idKey="id" hasHover />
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
                  <Text size="sm" color="secondary">{rows.length} outlet(s)</Text>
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

              {rows.length === 0 ? (
                <EmptyState
                  title="No matching outlets"
                  description="Try clearing your search or create a new outlet."
                  icon={<Icon icon={Store} size="lg" />}
                  actions={<Button label="Add Outlet" variant="primary" onClick={onAddOutlet} />}
                />
              ) : (
                <Section variant="section" padding={0}>
                  <Table<OutletRow> data={rows} columns={columns} idKey="id" hasHover />
                </Section>
              )}
            </VStack>
          )}

          {route === 'ho-staff' && <StaffPanel api={api} scope="ho" outlets={outlets} />}
        </LayoutContent>
      }
    />
  );
}
