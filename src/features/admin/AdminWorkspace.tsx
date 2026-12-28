import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Building2, Layers, Plus, ScrollText, Search, ShieldCheck, Store } from 'lucide-react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  LicenseBadge,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  type AdminOutletListItem,
  type AdminOverviewResponse,
  type AdminTenantItem,
  type AuditLogDto,
  type CreateRestaurantResponse,
  type PlanDto,
  type RasavaApiClient,
} from '../../lib/index.ts';
import { routeTitle, type AdminRouteId } from '../../lib/navigation.ts';
import { OutletLicenseDrawer } from './OutletLicenseDrawer.tsx';

type OutletRow = AdminOutletListItem & Record<string, unknown>;
type TenantRow = AdminTenantItem & Record<string, unknown>;
type AuditRow = AuditLogDto & Record<string, unknown>;

const QUEUE_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_ACTIVATION', label: 'Pending' },
  { key: 'EXPIRING_7D', label: 'Expiring ≤7d' },
  { key: 'GRACE_PERIOD', label: 'Grace' },
  { key: 'EXPIRED', label: 'Expired' },
  { key: 'SUSPENDED', label: 'Suspended' },
  { key: 'ACTIVE', label: 'Active' },
];

const PAYMENT_MODE_OPTIONS = [
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT / RTGS' },
  { value: 'IMPS', label: 'IMPS' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'RAZORPAY', label: 'Razorpay' },
];

export function AdminWorkspace({
  api,
  route,
  onNavigate,
  onCountsChange,
}: {
  api: RasavaApiClient;
  route: AdminRouteId;
  onNavigate: (r: AdminRouteId) => void;
  onCountsChange: (c: { outlets: number; tenants: number }) => void;
}) {
  const toast = useToast();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [outlets, setOutlets] = useState<AdminOutletListItem[]>([]);
  const [tenants, setTenants] = useState<AdminTenantItem[]>([]);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [outletPage, setOutletPage] = useState(1);
  const [outletPageSize, setOutletPageSize] = useState(10);
  const [tenantPage, setTenantPage] = useState(1);
  const [tenantPageSize, setTenantPageSize] = useState(10);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(10);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);

  // Register Restaurant modal (Admin-only, minimal details + required license plan)
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regBusiness, setRegBusiness] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regState, setRegState] = useState('Karnataka');
  const [regGstin, setRegGstin] = useState('');
  const [regPlanCode, setRegPlanCode] = useState('YEARLY');
  const [regIsComp, setRegIsComp] = useState(false);
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [createdRestaurant, setCreatedRestaurant] = useState<CreateRestaurantResponse | null>(null);

  // Bulk dialog
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkPlanCode, setBulkPlanCode] = useState('YEARLY');
  const [bulkPayMode, setBulkPayMode] = useState('UPI');
  const [bulkPayRef, setBulkPayRef] = useState('');
  const [bulkDiscountRupees, setBulkDiscountRupees] = useState(0);
  const [bulkIsComp, setBulkIsComp] = useState(false);
  const [bulkNotes, setBulkNotes] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Compliance Override dialog
  const [compTarget, setCompTarget] = useState<AdminOutletListItem | null>(null);
  const [compLegal, setCompLegal] = useState('');
  const [compGstin, setCompGstin] = useState('');
  const [compPrefix, setCompPrefix] = useState('');
  const [compReason, setCompReason] = useState('');
  const [compBusy, setCompBusy] = useState(false);

  // Plan edit
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planPriceRupees, setPlanPriceRupees] = useState(0);
  const [planBonusMonths, setPlanBonusMonths] = useState(0);
  const [planGraceDays, setPlanGraceDays] = useState(7);

  const loadAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      const [ov, outList, tenList, planList, logs] = await Promise.all([
        api.request<AdminOverviewResponse>('/api/v1/admin/overview'),
        api.request<AdminOutletListItem[]>(`/api/v1/admin/outlets?${qs.toString()}`),
        api.request<AdminTenantItem[]>('/api/v1/admin/tenants'),
        api.request<PlanDto[]>('/api/v1/plans', { skipAuth: true }),
        api.request<AuditLogDto[]>('/api/v1/admin/audit-logs'),
      ]);
      setOverview(ov);
      setOutlets(outList);
      setTenants(tenList);
      setPlans(planList);
      setAuditLogs(logs);
      onCountsChange({
        outlets: ov.total_outlets,
        tenants: ov.total_tenants,
      });
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load platform data' });
    }
  }, [api, search, statusFilter, toast, onCountsChange]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedBulkOutlets = useMemo(
    () => outlets.filter((o) => selectedBulkIds.includes(o.id)),
    [outlets, selectedBulkIds],
  );
  const bulkPlan = plans.find((p) => p.code === bulkPlanCode) || null;
  const bulkTotalPayableMinor = useMemo(() => {
    if (!bulkPlan || bulkIsComp) return 0;
    const disc = Math.max(0, Math.round((bulkDiscountRupees || 0) * 100));
    return Math.max(0, bulkPlan.price_minor - disc) * selectedBulkIds.length;
  }, [bulkPlan, bulkIsComp, bulkDiscountRupees, selectedBulkIds.length]);

  async function handleRegisterRestaurant() {
    setRegError(null);
    setRegBusy(true);
    try {
      const res = await api.request<CreateRestaurantResponse>('/api/v1/admin/restaurants', {
        method: 'POST',
        body: JSON.stringify({
          business_name: regBusiness.trim(),
          owner_name: regOwner.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim() || undefined,
          city: regCity.trim(),
          state_name: regState.trim(),
          gstin: regGstin.trim() || undefined,
          plan_code: regPlanCode,
          is_complimentary: regIsComp,
        }),
      });
      setCreatedRestaurant(res);
      setRegBusiness('');
      setRegOwner('');
      setRegPhone('');
      setRegEmail('');
      setRegCity('');
      setRegGstin('');
      setRegIsComp(false);
      await loadAll();
      toast({ type: 'info', body: `Onboarded ${res.trade_name} with ${res.license.plan_code} license.` });
    } catch (err) {
      setRegError(err instanceof ApiError ? err.message : 'Could not register restaurant.');
    } finally {
      setRegBusy(false);
    }
  }

  async function handleBulkSubmit() {
    setBulkBusy(true);
    try {
      const res = await api.request<{ count: number }>('/api/v1/admin/outlets/bulk-license', {
        method: 'POST',
        body: JSON.stringify({
          outlet_ids: selectedBulkIds,
          plan_code: bulkPlanCode,
          payment_mode: bulkIsComp ? 'ADMIN_COMP' : bulkPayMode,
          payment_reference: bulkIsComp ? undefined : bulkPayRef.trim() || undefined,
          discount_per_outlet_minor: bulkIsComp ? 0 : Math.max(0, Math.round((bulkDiscountRupees || 0) * 100)),
          is_complimentary: bulkIsComp,
          notes: bulkNotes.trim() || undefined,
        }),
      });
      toast({ type: 'info', body: `Updated ${res.count} outlet license(s).` });
      setBulkOpen(false);
      setSelectedBulkIds([]);
      setBulkPayRef('');
      setBulkDiscountRupees(0);
      setBulkIsComp(false);
      setBulkNotes('');
      await loadAll();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Bulk update failed' });
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleComplianceSubmit() {
    if (!compTarget) return;
    setCompBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${compTarget.id}/compliance`, {
        method: 'PATCH',
        body: JSON.stringify({
          legal_name: compLegal.trim() || undefined,
          gstin: compGstin.trim() !== '' ? compGstin.trim() : undefined,
          invoice_number_template: compPrefix.trim() || undefined,
          reason: compReason.trim(),
        }),
      });
      toast({ type: 'info', body: 'Compliance fields updated and audited.' });
      setCompTarget(null);
      setCompReason('');
      await loadAll();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Compliance update failed' });
    } finally {
      setCompBusy(false);
    }
  }

  async function handleSavePlan(p: PlanDto) {
    try {
      await api.request(`/api/v1/admin/plans/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          price_minor: Math.round(planPriceRupees * 100),
          bonus_months: planBonusMonths,
          grace_days: planGraceDays,
        }),
      });
      setEditingPlanId(null);
      toast({ type: 'info', body: `${p.name} updated.` });
      await loadAll();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Plan update failed' });
    }
  }

  const outletColumns: TableColumn<OutletRow>[] = [
    {
      key: 'select',
      header: '',
      width: pixel(44),
      renderCell: (o) => (
        <CheckboxInput
          label={`Select ${o.trade_name}`}
          isLabelHidden
          value={selectedBulkIds.includes(o.id)}
          onChange={(checked) =>
            setSelectedBulkIds((prev) =>
              checked ? Array.from(new Set([...prev, o.id])) : prev.filter((x) => x !== o.id),
            )
          }
        />
      ),
    },
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(1.6, { minWidth: 180 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text weight="medium">{o.trade_name}</Text>
          <Text size="sm" color="secondary">{o.tenant_name} · {o.outlet_code}</Text>
        </VStack>
      ),
    },
    {
      key: 'city',
      header: 'Location',
      width: proportional(1.2, { minWidth: 130 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text size="sm">{o.city}, {o.state_name}</Text>
          <Text type="code" size="sm" color="secondary">{o.gstin || 'No GSTIN'}</Text>
        </VStack>
      ),
    },
    { key: 'status', header: 'Status', width: pixel(145), renderCell: (o) => <LicenseBadge status={o.license.status} /> },
    {
      key: 'valid_until',
      header: 'Valid Until',
      width: pixel(130),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text size="sm">{formatISTDate(o.license.valid_until)}</Text>
          {o.license.allows_pos_access && (
            <HStack gap={1} vAlign="center">
              {o.license.days_remaining <= 7 && (
                <StatusDot variant="error" label="Expiring soon" />
              )}
              <Text size="xsm" color="secondary" hasTabularNumbers>
                {o.license.days_remaining}d left
              </Text>
            </HStack>
          )}
        </VStack>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: pixel(190),
      align: 'end',
      renderCell: (o) => (
        <HStack gap={1} justify="end">
          <Button
            label="Compliance"
            size="sm"
            variant="ghost"
            icon={<Icon icon={ShieldCheck} size="sm" />}
            onClick={() => {
              setCompTarget(o);
              setCompLegal('');
              setCompGstin(o.gstin || '');
              setCompPrefix('');
              setCompReason('');
            }}
          />
          <Button
            label={o.license.status === 'PENDING_ACTIVATION' ? 'Activate' : 'Manage'}
            size="sm"
            variant={o.license.status === 'PENDING_ACTIVATION' ? 'primary' : 'secondary'}
            onClick={() => {
              setSelectedOutletId(o.id);
              setDrawerOpen(true);
            }}
          />
        </HStack>
      ),
    },
  ];

  const tenantColumns: TableColumn<TenantRow>[] = [
    { key: 'code', header: 'Code', width: pixel(120), renderCell: (t) => <Text type="code">{t.code}</Text> },
    { key: 'display_name', header: 'Brand Name', width: proportional(1.5, { minWidth: 160 }), renderCell: (t) => <Text weight="medium">{t.display_name}</Text> },
    { key: 'primary_email', header: 'Login Email', width: proportional(1.5, { minWidth: 180 }) },
    { key: 'outlets_count', header: 'Outlets', width: pixel(90) },
    { key: 'active_outlets_count', header: 'Active', width: pixel(80) },
  ];

  const auditColumns: TableColumn<AuditRow>[] = [
    { key: 'created_at', header: 'Time (IST)', width: pixel(160), renderCell: (l) => <Text size="sm">{formatISTDateTime(l.created_at)}</Text> },
    { key: 'action', header: 'Event', width: pixel(210), renderCell: (l) => <Text type="code" size="sm">{l.action}</Text> },
    { key: 'actor_role', header: 'Role', width: pixel(125), renderCell: (l) => <Text size="sm">{l.actor_role || 'SYSTEM'}</Text> },
    { key: 'ip_address', header: 'IP', width: proportional(1, { minWidth: 120 }), renderCell: (l) => <Text type="code" size="sm">{l.ip_address || '—'}</Text> },
  ];

  const safeOutletPage = Math.min(outletPage, Math.max(1, Math.ceil(outlets.length / outletPageSize)));
  const pagedOutlets = useMemo(
    () => paginateData(outlets as OutletRow[], safeOutletPage, outletPageSize),
    [outlets, safeOutletPage, outletPageSize],
  );
  const safeTenantPage = Math.min(tenantPage, Math.max(1, Math.ceil(tenants.length / tenantPageSize)));
  const pagedTenants = useMemo(
    () => paginateData(tenants as TenantRow[], safeTenantPage, tenantPageSize),
    [tenants, safeTenantPage, tenantPageSize],
  );
  const safeAuditPage = Math.min(auditPage, Math.max(1, Math.ceil(auditLogs.length / auditPageSize)));
  const pagedAuditLogs = useMemo(
    () => paginateData(auditLogs as AuditRow[], safeAuditPage, auditPageSize),
    [auditLogs, safeAuditPage, auditPageSize],
  );

  return (
    <>
      <Layout
        height="fill"
        header={
          <WorkspaceHeader
            title={routeTitle(route)}
            endContent={
              <HStack gap={2}>
                <Button
                  label="Register Restaurant"
                  size="sm"
                  variant="primary"
                  icon={<Icon icon={Plus} size="sm" />}
                  onClick={() => {
                    setCreatedRestaurant(null);
                    setRegError(null);
                    setRegisterOpen(true);
                  }}
                />
                {selectedBulkIds.length > 0 && (
                  <Button
                    label={`Bulk Renew (${selectedBulkIds.length})`}
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={Layers} size="sm" />}
                    onClick={() => setBulkOpen(true)}
                  />
                )}
              </HStack>
            }
          />
        }
        content={
          <LayoutContent padding={5}>
            {route === 'admin-overview' && overview && (
              <VStack gap={6}>
                <Section variant="transparent" paddingInline={0} paddingBlock={0} dividers={['bottom']}>
                  <Grid columns={{ minWidth: 160, max: 4, repeat: 'fit' }} gap={5}>
                    <VStack gap={1} paddingBlockEnd={4}>
                      <Text size="sm" color="secondary">MRR</Text>
                      <Heading level={2}>
                        <Text display="inline" hasTabularNumbers>{formatINR(overview.mrr_minor)}</Text>
                      </Heading>
                      <Text size="xsm" color="secondary">ARR ~{formatINR(overview.arr_minor)}</Text>
                    </VStack>
                    <VStack gap={1} paddingBlockEnd={4}>
                      <Text size="sm" color="secondary">Active Outlets</Text>
                      <Heading level={2}>
                        <Text display="inline" hasTabularNumbers>{overview.active_outlets}</Text>
                      </Heading>
                      <Text size="xsm" color="secondary">of {overview.total_outlets} across {overview.total_tenants} tenants</Text>
                    </VStack>
                    <VStack gap={1} paddingBlockEnd={4}>
                      <Text size="sm" color="secondary">Needs Attention</Text>
                      <Heading level={2}>
                        <Text display="inline" hasTabularNumbers>
                          {overview.pending_activation_outlets + overview.expiring_in_7_days + overview.expired_outlets + overview.suspended_outlets}
                        </Text>
                      </Heading>
                      <Text size="xsm" color="secondary">
                        {overview.pending_activation_outlets} pending · {overview.expiring_in_7_days} expiring ≤7d
                      </Text>
                    </VStack>
                    <VStack gap={1} paddingBlockEnd={4}>
                      <Text size="sm" color="secondary">Active Master PCs</Text>
                      <Heading level={2}>
                        <Text display="inline" hasTabularNumbers>{overview.active_master_stations}</Text>
                      </Heading>
                      <Text size="xsm" color="secondary">Paired billing counters</Text>
                    </VStack>
                  </Grid>
                </Section>
                <VStack gap={3}>
                  <HStack justify="between" vAlign="center" width="100%">
                    <VStack gap={0.5}>
                      <Heading level={4}>Recent Outlets</Heading>
                      <Text size="sm" color="secondary">{outlets.length} total outlet(s)</Text>
                    </VStack>
                    <Button label="View All" size="sm" variant="secondary" onClick={() => onNavigate('admin-outlets')} />
                  </HStack>
                  <Section variant="section" padding={0}>
                    <Table<OutletRow> data={outlets.slice(0, 10) as OutletRow[]} columns={outletColumns} idKey="id" hasHover />
                  </Section>
                </VStack>
              </VStack>
            )}

            {route === 'admin-outlets' && (
              <VStack gap={4}>
                <VStack gap={3} width="100%">
                  <HStack justify="between" vAlign="end" wrap="wrap" gap={3} width="100%">
                    <TabList
                      value={statusFilter}
                      hasDivider
                      size="sm"
                      onChange={(v) => {
                        setStatusFilter(v);
                        setOutletPage(1);
                      }}
                    >
                      {QUEUE_FILTERS.map((q) => (
                        <Tab key={q.key} label={q.label} value={q.key} />
                      ))}
                    </TabList>
                    <TextInput
                      label="Search outlets"
                      isLabelHidden
                      type="search"
                      size="sm"
                      startIcon={Search}
                      hasClear
                      width={260}
                      value={search}
                      onChange={(v) => {
                        setSearch(v);
                        setOutletPage(1);
                      }}
                      placeholder="Trade name, brand, city, GSTIN..."
                    />
                  </HStack>
                </VStack>
                {outlets.length === 0 ? (
                  <EmptyState title="No outlets match this queue" description="Try another filter or register a new restaurant." icon={<Icon icon={Store} size="lg" />} />
                ) : (
                  <Section variant="section" padding={0}>
                    <Table<OutletRow> data={pagedOutlets} columns={outletColumns} idKey="id" hasHover />
                    <TablePagination
                      page={safeOutletPage}
                      pageSize={outletPageSize}
                      totalItems={outlets.length}
                      onPageChange={setOutletPage}
                      onPageSizeChange={(n) => {
                        setOutletPageSize(n);
                        setOutletPage(1);
                      }}
                    />
                  </Section>
                )}
              </VStack>
            )}

            {route === 'admin-tenants' &&
              (tenants.length === 0 ? (
                <EmptyState title="No restaurants yet" description="Click Register Restaurant to onboard your first client." icon={<Icon icon={Building2} size="lg" />} />
              ) : (
                <Section variant="section" padding={0}>
                  <Table<TenantRow> data={pagedTenants} columns={tenantColumns} idKey="id" hasHover />
                  <TablePagination
                    page={safeTenantPage}
                    pageSize={tenantPageSize}
                    totalItems={tenants.length}
                    onPageChange={setTenantPage}
                    onPageSizeChange={(n) => {
                      setTenantPageSize(n);
                      setTenantPage(1);
                    }}
                  />
                </Section>
              ))}

            {route === 'admin-plans' && (
              <Grid columns={{ minWidth: 260, max: 3, repeat: 'fit' }} gap={4}>
                {plans.map((p) => {
                  const editing = editingPlanId === p.id;
                  return (
                    <Card key={p.id} padding={5}>
                      <VStack gap={3}>
                        <HStack justify="between" vAlign="center" width="100%">
                          <Heading level={4}>{p.name}</Heading>
                          {p.bonus_months > 0 && (
                            <Text size="sm" weight="medium" color="accent">+{p.bonus_months} Free Mo</Text>
                          )}
                        </HStack>
                        <Heading level={2}>{formatINR(p.price_minor)}</Heading>
                        <Text color="secondary">{p.paid_months} paid + {p.bonus_months} free = {p.total_months} mo · ₹0 GST</Text>
                        <Divider />
                        <MetadataList columns="single">
                          <MetadataListItem label="Device Cap">Unlimited</MetadataListItem>
                          <MetadataListItem label="Grace Period">{p.grace_days} days</MetadataListItem>
                        </MetadataList>
                        {editing ? (
                          <VStack gap={2}>
                            <NumberInput label="Price (₹)" value={planPriceRupees} onChange={setPlanPriceRupees} min={0} />
                            <NumberInput label="Bonus Free Months" value={planBonusMonths} onChange={setPlanBonusMonths} min={0} />
                            <NumberInput label="Grace Days" value={planGraceDays} onChange={setPlanGraceDays} min={0} />
                            <HStack gap={2} justify="end" width="100%">
                              <Button label="Cancel" size="sm" variant="ghost" onClick={() => setEditingPlanId(null)} />
                              <Button label="Save" size="sm" variant="primary" clickAction={() => handleSavePlan(p)} />
                            </HStack>
                          </VStack>
                        ) : (
                          <Button
                            label="Edit Plan"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditingPlanId(p.id);
                              setPlanPriceRupees(p.price_minor / 100);
                              setPlanBonusMonths(p.bonus_months);
                              setPlanGraceDays(p.grace_days);
                            }}
                          />
                        )}
                      </VStack>
                    </Card>
                  );
                })}
              </Grid>
            )}

            {route === 'admin-audit' &&
              (auditLogs.length === 0 ? (
                <EmptyState title="No audit logs yet" description="Security and licensing actions appear here." icon={<Icon icon={ScrollText} size="lg" />} />
              ) : (
                <Section variant="section" padding={0}>
                  <Table<AuditRow> data={pagedAuditLogs} columns={auditColumns} idKey="id" hasHover />
                  <TablePagination
                    page={safeAuditPage}
                    pageSize={auditPageSize}
                    totalItems={auditLogs.length}
                    onPageChange={setAuditPage}
                    onPageSizeChange={(n) => {
                      setAuditPageSize(n);
                      setAuditPage(1);
                    }}
                  />
                </Section>
              ))}
          </LayoutContent>
        }
      />

      <OutletLicenseDrawer
        api={api}
        outletId={selectedOutletId}
        plans={plans}
        isOpen={drawerOpen}
        onOpenChange={setDrawerOpen}
        onChanged={loadAll}
      />

      {/* Register Restaurant Modal (Admin-only + Required License + One-Time Credentials) */}
      <FormDialog
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title={createdRestaurant ? 'Restaurant Created' : 'Register New Restaurant'}
        subtitle={
          createdRestaurant
            ? 'Save and share these one-time credentials securely with the owner.'
            : 'Basic details only. License is activated and Owner POS staff is auto-created.'
        }
        width={540}
        errorTitle="Could Not Create Restaurant"
        errorMessage={createdRestaurant ? null : regError}
        onDismissError={() => setRegError(null)}
        submitLabel={createdRestaurant ? undefined : 'Create & Activate'}
        isSubmitting={regBusy}
        onSubmit={createdRestaurant ? undefined : () => void handleRegisterRestaurant()}
        footer={
          createdRestaurant ? (
            <Button label="Done" variant="primary" width="100%" onClick={() => setRegisterOpen(false)} />
          ) : undefined
        }
      >
        {!createdRestaurant ? (
          <FormLayout>
            <VStack gap={3} width="100%">
              <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput label="Restaurant Name" isRequired value={regBusiness} onChange={setRegBusiness} placeholder="Spice Garden" />
                <TextInput label="Owner Name" isRequired value={regOwner} onChange={setRegOwner} placeholder="Rohan Mehta" />
                <TextInput label="Mobile (+91)" isRequired value={regPhone} onChange={setRegPhone} placeholder="9876543210" />
                <TextInput
                  label="Login Email (blank = auto-generate)"
                  isOptional
                  type="email"
                  value={regEmail}
                  onChange={setRegEmail}
                  placeholder="Auto: spice-garden-1234@rasava.in"
                />
                <TextInput label="City" isRequired value={regCity} onChange={setRegCity} placeholder="Bengaluru" />
                <TextInput label="State" isRequired value={regState} onChange={setRegState} placeholder="Karnataka" />
              </Grid>
              <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                <Selector
                  label="Initial License Plan"
                  options={plans.map((p) => ({ value: p.code, label: `${p.name} — ${formatINR(p.price_minor)}` }))}
                  value={regPlanCode}
                  onChange={(v) => v && setRegPlanCode(v)}
                />
                <TextInput
                  label="GSTIN (Optional)"
                  isOptional
                  value={regGstin}
                  onChange={(v) => {
                    const c = v.toUpperCase();
                    setRegGstin(c);
                    if (INDIA_GST_STATES[c.slice(0, 2)]) setRegState(INDIA_GST_STATES[c.slice(0, 2)]);
                  }}
                />
              </Grid>
              <Switch label="Complimentary / Internal (₹0)" value={regIsComp} onChange={setRegIsComp} />
            </VStack>
          </FormLayout>
        ) : (
          <VStack gap={3} width="100%">
            <Banner
              status="warning"
              title="Shown only once"
              description="Copy the owner temporary password and initial POS staff password before closing this window. The owner must change their Cloud password on first login."
            />
            <CodeBlock title="Owner Login Email (Permanent)" code={createdRestaurant.credentials.email} hasLanguageLabel={false} hasCopyButton width="100%" />
            <CodeBlock title="Owner Temporary Password" code={createdRestaurant.credentials.temp_password} hasLanguageLabel={false} hasCopyButton width="100%" />
            <CodeBlock title={`Auto-Created POS Staff (@${createdRestaurant.credentials.staff_username}) Password`} code={createdRestaurant.credentials.staff_password} hasLanguageLabel={false} hasCopyButton width="100%" />
            <MetadataList columns="single">
              <MetadataListItem label="Outlet">{createdRestaurant.trade_name} ({createdRestaurant.outlet_code})</MetadataListItem>
              <MetadataListItem label="License">{createdRestaurant.license.plan_name} · Valid until {formatISTDate(createdRestaurant.license.valid_until)}</MetadataListItem>
            </MetadataList>
          </VStack>
        )}
      </FormDialog>

      <FormDialog
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title={`Bulk Activate / Renew (${selectedBulkIds.length} Outlets)`}
        width={520}
        submitLabel={`Apply to ${selectedBulkIds.length}`}
        isSubmitting={bulkBusy}
        onSubmit={() => void handleBulkSubmit()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            {selectedBulkOutlets.length > 0 && (
              <Card padding={3}>
                <VStack gap={1}>
                  <Text size="sm" weight="medium">{selectedBulkOutlets.map((o) => o.trade_name).join(', ')}</Text>
                  <Text size="sm" color="secondary">
                    Total Payable (₹0 GST):{' '}
                    <Text display="inline" size="sm" weight="semibold" hasTabularNumbers>
                      {formatINR(bulkTotalPayableMinor)}
                    </Text>
                  </Text>
                </VStack>
              </Card>
            )}
            <Selector label="Plan" options={plans.map((p) => ({ value: p.code, label: `${p.name} — ${formatINR(p.price_minor)}` }))} value={bulkPlanCode} onChange={(v) => v && setBulkPlanCode(v)} />
            <Switch label="Complimentary / Internal (₹0)" value={bulkIsComp} onChange={setBulkIsComp} />
            {!bulkIsComp && (
              <Grid columns={{ minWidth: 150, max: 3, repeat: 'fit' }} gap={3}>
                <Selector label="Mode" options={PAYMENT_MODE_OPTIONS} value={bulkPayMode} onChange={(v) => v && setBulkPayMode(v)} />
                <TextInput label="Shared UTR / Ref" isOptional value={bulkPayRef} onChange={(v) => setBulkPayRef(v.toUpperCase())} />
                <NumberInput label="Discount / Outlet (₹)" value={bulkDiscountRupees} onChange={setBulkDiscountRupees} min={0} />
              </Grid>
            )}
            <TextInput label="Notes" isOptional value={bulkNotes} onChange={setBulkNotes} />
          </VStack>
        </FormLayout>
      </FormDialog>

      <FormDialog
        isOpen={Boolean(compTarget)}
        onClose={() => setCompTarget(null)}
        title="Compliance Override (Admin Only)"
        subtitle={compTarget ? `${compTarget.trade_name} — Logged permanently in Audit Log` : undefined}
        width={480}
        submitLabel="Apply Override"
        isSubmitting={compBusy}
        onSubmit={() => void handleComplianceSubmit()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <TextInput label="New Legal Name (optional)" isOptional value={compLegal} onChange={setCompLegal} />
            <TextInput label="Verified GSTIN (optional)" isOptional value={compGstin} onChange={(v) => setCompGstin(v.toUpperCase())} />
            <TextInput label="Reset Rule 46 Invoice Template (optional)" isOptional value={compPrefix} onChange={setCompPrefix} placeholder="INV/{FY}/{SEQ:5}" />
            <TextInput label="Verification Reason" isRequired value={compReason} onChange={setCompReason} placeholder="Verified GST certificate uploaded" />
          </VStack>
        </FormLayout>
      </FormDialog>
    </>
  );
}
