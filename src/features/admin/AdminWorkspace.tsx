import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { Building2, CheckCircle2, Layers, RefreshCw, ScrollText, ShieldCheck, Store } from 'lucide-react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import {
  ApiError,
  LicenseBadge,
  PaymentRequestBadge,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  type AdminOutletListItem,
  type AdminOverviewResponse,
  type AdminTenantItem,
  type AuditLogDto,
  type PaymentRequestDto,
  type PlanDto,
  type RasavaApiClient,
} from '../../lib/index.ts';
import { routeTitle, type AdminRouteId } from '../../lib/navigation.ts';
import { OutletLicenseDrawer } from './OutletLicenseDrawer.tsx';

type OutletRow = AdminOutletListItem & Record<string, unknown>;
type TenantRow = AdminTenantItem & Record<string, unknown>;
type RequestRow = PaymentRequestDto & Record<string, unknown>;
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
  onCountsChange: (c: { pendingReq: number; outlets: number; tenants: number }) => void;
}) {
  const toast = useToast();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [outlets, setOutlets] = useState<AdminOutletListItem[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestDto[]>([]);
  const [tenants, setTenants] = useState<AdminTenantItem[]>([]);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);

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

  // Compliance Override dialog (Admin/Support-only GSTIN, Legal Name & Bill Prefix Reset)
  const [compTarget, setCompTarget] = useState<AdminOutletListItem | null>(null);
  const [compLegal, setCompLegal] = useState('');
  const [compGstin, setCompGstin] = useState('');
  const [compPrefix, setCompPrefix] = useState('');
  const [compReason, setCompReason] = useState('');
  const [compBusy, setCompBusy] = useState(false);

  // Reject dialog
  const [rejectTarget, setRejectTarget] = useState<PaymentRequestDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');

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
      const [ov, outList, reqList, tenList, planList, logs] = await Promise.all([
        api.request<AdminOverviewResponse>('/api/v1/admin/overview'),
        api.request<AdminOutletListItem[]>(`/api/v1/admin/outlets?${qs.toString()}`),
        api.request<PaymentRequestDto[]>('/api/v1/admin/payment-requests'),
        api.request<AdminTenantItem[]>('/api/v1/admin/tenants'),
        api.request<PlanDto[]>('/api/v1/plans', { skipAuth: true }),
        api.request<AuditLogDto[]>('/api/v1/admin/audit-logs'),
      ]);
      setOverview(ov);
      setOutlets(outList);
      setPaymentRequests(reqList);
      setTenants(tenList);
      setPlans(planList);
      setAuditLogs(logs);
      onCountsChange({
        pendingReq: reqList.filter((r) => r.status === 'PENDING').length,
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

  async function handleBulkSubmit(e: FormEvent) {
    e.preventDefault();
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
          is_comp: bulkIsComp,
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

  async function handleComplianceSubmit(e: FormEvent) {
    e.preventDefault();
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

  async function handleApproveRequest(r: PaymentRequestDto) {
    try {
      await api.request(`/api/v1/admin/payment-requests/${r.id}/approve`, { method: 'POST' });
      toast({ type: 'info', body: `Approved ${r.outlet_name}` });
      await loadAll();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Approval failed' });
    }
  }

  async function handleConfirmReject(e: FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await api.request(`/api/v1/admin/payment-requests/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      setRejectTarget(null);
      setRejectReason('');
      toast({ type: 'info', body: 'Payment request rejected.' });
      await loadAll();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Reject failed' });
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
            <Token label={`${o.license.days_remaining}d left`} color={o.license.days_remaining <= 7 ? 'red' : 'gray'} size="sm" />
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

  const requestColumns: TableColumn<RequestRow>[] = [
    { key: 'created_at', header: 'Submitted', width: pixel(150), renderCell: (r) => <Text size="sm">{formatISTDateTime(r.created_at)}</Text> },
    {
      key: 'outlet_name',
      header: 'Outlet',
      width: proportional(1.6, { minWidth: 160 }),
      renderCell: (r) => (
        <VStack gap={0.5}>
          <Text weight="medium">{r.outlet_name}</Text>
          <Text size="sm" color="secondary">{r.tenant_name}</Text>
        </VStack>
      ),
    },
    {
      key: 'plan_name',
      header: 'Plan',
      width: proportional(1.2, { minWidth: 120 }),
      renderCell: (r) => (
        <VStack gap={0.5}>
          <Text size="sm">{r.plan_name}</Text>
          <Text size="sm" weight="medium">{formatINR(r.amount_minor)}</Text>
        </VStack>
      ),
    },
    {
      key: 'payment_reference',
      header: 'Mode / UTR',
      width: proportional(1.2, { minWidth: 140 }),
      renderCell: (r) => (
        <VStack gap={0.5}>
          <Text size="sm">{r.payment_mode}</Text>
          <Text type="code" size="sm">{r.payment_reference}</Text>
        </VStack>
      ),
    },
    { key: 'status', header: 'Status', width: pixel(110), renderCell: (r) => <PaymentRequestBadge status={r.status} /> },
    {
      key: 'actions',
      header: '',
      width: pixel(175),
      align: 'end',
      renderCell: (r) =>
        r.status === 'PENDING' ? (
          <HStack gap={1} justify="end">
            <Button label="Approve" size="sm" variant="primary" clickAction={() => handleApproveRequest(r)} />
            <Button label="Reject" size="sm" variant="destructive" onClick={() => setRejectTarget(r)} />
          </HStack>
        ) : (
          <Text size="sm" color="secondary">{r.rejection_reason || '—'}</Text>
        ),
    },
  ];

  const tenantColumns: TableColumn<TenantRow>[] = [
    { key: 'code', header: 'Code', width: pixel(120), renderCell: (t) => <Text type="code">{t.code}</Text> },
    { key: 'display_name', header: 'Brand Name', width: proportional(1.5, { minWidth: 160 }), renderCell: (t) => <Text weight="medium">{t.display_name}</Text> },
    { key: 'primary_email', header: 'Email', width: proportional(1.5, { minWidth: 180 }) },
    { key: 'outlets_count', header: 'Outlets', width: pixel(90) },
    { key: 'active_outlets_count', header: 'Active', width: pixel(80) },
  ];

  const auditColumns: TableColumn<AuditRow>[] = [
    { key: 'created_at', header: 'Time (IST)', width: pixel(160), renderCell: (l) => <Text size="sm">{formatISTDateTime(l.created_at)}</Text> },
    { key: 'action', header: 'Event', width: pixel(195), renderCell: (l) => <Token label={l.action} color="gray" size="sm" /> },
    { key: 'actor_role', header: 'Role', width: pixel(125), renderCell: (l) => <Text size="sm">{l.actor_role || 'SYSTEM'}</Text> },
    { key: 'ip_address', header: 'IP', width: proportional(1, { minWidth: 120 }), renderCell: (l) => <Text type="code" size="sm">{l.ip_address || '—'}</Text> },
  ];

  return (
    <>
    <Layout
      height="fill"
      header={
        <WorkspaceHeader
          title={routeTitle(route)}
          endContent={
            <HStack gap={2}>
              {selectedBulkIds.length > 0 && (
                <Button
                  label={`Bulk Activate (${selectedBulkIds.length})`}
                  size="sm"
                  variant="primary"
                  icon={<Icon icon={Layers} size="sm" />}
                  onClick={() => setBulkOpen(true)}
                />
              )}
              <Button label="Refresh" size="sm" variant="secondary" icon={<Icon icon={RefreshCw} size="sm" />} clickAction={loadAll} />
            </HStack>
          }
        />
      }
      content={
        <LayoutContent padding={5}>
          {route === 'admin-overview' && overview && (
            <VStack gap={5}>
              <Grid columns={{ minWidth: 180, max: 5, repeat: 'fit' }} gap={4}>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">MRR</Text><Heading level={3}>{formatINR(overview.mrr_minor)}</Heading><Text color="secondary" size="sm">ARR ~{formatINR(overview.arr_minor)}</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Active Outlets</Text><Heading level={3}>{String(overview.active_outlets)}</Heading><Text color="secondary" size="sm">of {overview.total_outlets}</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Pending Activation</Text><Heading level={3}>{String(overview.pending_activation_outlets)}</Heading><Text color="secondary" size="sm">{overview.total_tenants} tenants</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Expiring ≤7d / Grace</Text><Heading level={3}>{String(overview.expiring_in_7_days)}</Heading><Text color="secondary" size="sm">{overview.expired_outlets} exp · {overview.suspended_outlets} susp</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Active Master PCs</Text><Heading level={3}>{String(overview.active_devices)}</Heading><Text color="secondary" size="sm">Paired & live</Text></VStack></Card>
              </Grid>
              <VStack gap={3}>
                <HStack justify="between" vAlign="center">
                  <Heading level={4}>Recent Outlets</Heading>
                  <Button label="View All" size="sm" variant="secondary" onClick={() => onNavigate('admin-outlets')} />
                </HStack>
                <Table<OutletRow> data={outlets.slice(0, 12) as OutletRow[]} columns={outletColumns} idKey="id" hasHover />
              </VStack>
            </VStack>
          )}

          {route === 'admin-outlets' && (
            <VStack gap={4}>
              <HStack gap={2} wrap="wrap">
                {QUEUE_FILTERS.map((q) => (
                  <Button key={q.key} label={q.label} size="sm" variant={statusFilter === q.key ? 'primary' : 'secondary'} onClick={() => setStatusFilter(q.key)} />
                ))}
              </HStack>
              <TextInput label="Search Outlets" startIcon="search" value={search} onChange={setSearch} placeholder="Trade name, brand, city, phone, GSTIN..." />
              {outlets.length === 0 ? (
                <EmptyState title="No outlets match this queue" description="Try another filter." icon={<Icon icon={Store} size="lg" />} />
              ) : (
                <Table<OutletRow> data={outlets as OutletRow[]} columns={outletColumns} idKey="id" hasHover />
              )}
            </VStack>
          )}

          {route === 'admin-requests' &&
            (paymentRequests.length === 0 ? (
              <EmptyState title="No payment requests yet" description="Owner-submitted UTR requests appear here." icon={<Icon icon={CheckCircle2} size="lg" />} />
            ) : (
              <Table<RequestRow> data={paymentRequests as RequestRow[]} columns={requestColumns} idKey="id" hasHover />
            ))}

          {route === 'admin-tenants' &&
            (tenants.length === 0 ? (
              <EmptyState title="No tenants yet" description="Brands appear after signup." icon={<Icon icon={Building2} size="lg" />} />
            ) : (
              <Table<TenantRow> data={tenants as TenantRow[]} columns={tenantColumns} idKey="id" hasHover />
            ))}

          {route === 'admin-plans' && (
            <Grid columns={{ minWidth: 260, max: 3, repeat: 'fit' }} gap={4}>
              {plans.map((p) => {
                const editing = editingPlanId === p.id;
                return (
                  <Card key={p.id} padding={5}>
                    <VStack gap={3}>
                      <HStack justify="between" vAlign="center">
                        <Heading level={4}>{p.name}</Heading>
                        {p.bonus_months > 0 && <Token label={`+${p.bonus_months} Free Mo`} color="green" size="sm" />}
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
                          <HStack gap={2}>
                            <Button label="Save" size="sm" variant="primary" clickAction={() => handleSavePlan(p)} />
                            <Button label="Cancel" size="sm" variant="secondary" onClick={() => setEditingPlanId(null)} />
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
              <Table<AuditRow> data={auditLogs as AuditRow[]} columns={auditColumns} idKey="id" hasHover />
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

      <Dialog isOpen={bulkOpen} onOpenChange={setBulkOpen} width={520} purpose="form">
        <form onSubmit={handleBulkSubmit}>
          <FormLayout>
            <VStack gap={4}>
              <DialogHeader title={`Bulk Activate / Renew (${selectedBulkIds.length} Outlets)`} onOpenChange={setBulkOpen} />
              {selectedBulkOutlets.length > 0 && (
                <Card padding={3}>
                  <VStack gap={1}>
                    <Text size="sm" weight="medium">{selectedBulkOutlets.map((o) => o.trade_name).join(', ')}</Text>
                    <Text size="sm" color="secondary">Total Payable (₹0 GST): <strong>{formatINR(bulkTotalPayableMinor)}</strong></Text>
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
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setBulkOpen(false)} />
                <Button type="submit" label={`Apply to ${selectedBulkIds.length}`} variant="primary" isLoading={bulkBusy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      <Dialog isOpen={Boolean(compTarget)} onOpenChange={(o) => !o && setCompTarget(null)} width={480} purpose="form">
        <form onSubmit={handleComplianceSubmit}>
          <FormLayout>
            <VStack gap={4}>
              <DialogHeader
                title="Compliance Override (Admin Only)"
                subtitle={compTarget ? `${compTarget.trade_name} — Logged permanently in Audit Log` : undefined}
                onOpenChange={(o) => !o && setCompTarget(null)}
              />
              <TextInput label="New Legal Name (optional)" isOptional value={compLegal} onChange={setCompLegal} />
              <TextInput label="Verified GSTIN (optional)" isOptional value={compGstin} onChange={(v) => setCompGstin(v.toUpperCase())} />
              <TextInput label="Reset Rule 46 Invoice Template (optional)" isOptional value={compPrefix} onChange={setCompPrefix} placeholder="INV/{FY}/{SEQ:5}" />
              <TextInput label="Verification Reason" isRequired value={compReason} onChange={setCompReason} placeholder="Verified GST certificate uploaded" />
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setCompTarget(null)} />
                <Button type="submit" label="Apply Override" variant="primary" isLoading={compBusy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      <Dialog isOpen={Boolean(rejectTarget)} onOpenChange={(o) => !o && setRejectTarget(null)} width={420} purpose="form">
        <form onSubmit={handleConfirmReject}>
          <FormLayout>
            <VStack gap={4}>
              <DialogHeader title="Reject Payment Request" onOpenChange={(o) => !o && setRejectTarget(null)} />
              <TextInput label="Reason" isRequired value={rejectReason} onChange={setRejectReason} />
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setRejectTarget(null)} />
                <Button type="submit" label="Reject" variant="destructive" />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>
    </>
  );
}
