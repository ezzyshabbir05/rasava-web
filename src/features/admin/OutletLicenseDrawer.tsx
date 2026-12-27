import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Switch } from '@astryxdesign/core/Switch';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { Activity, Receipt, ShieldAlert } from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { SidePane } from '../../components/ui/SidePane.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import { MasterStationAdminTab } from './MasterStationAdminTab.tsx';
import {
  ApiError,
  LicenseBadge,
  PairingOutcomeBadge,
  TransactionActionBadge,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  previewNewValidUntil,
  type AdminOutletDetailResponse,
  type AuditLogDto,
  type LicenseTransactionDto,
  type PairingAttemptDto,
  type PairingLookupResponse,
  type PlanDto,
  type RasavaApiClient,
  type ReceiptDto,
} from '../../lib/index.ts';
import { ReceiptDialog } from '../../components/ReceiptDialog.tsx';

type DrawerTab = 'license' | 'payments' | 'sync' | 'audit';
type TxRow = LicenseTransactionDto & Record<string, unknown>;
type AttemptRow = PairingAttemptDto & Record<string, unknown>;
type AuditRow = AuditLogDto & Record<string, unknown>;

const PAYMENT_MODE_OPTIONS = [
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT / RTGS' },
  { value: 'IMPS', label: 'IMPS' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'RAZORPAY', label: 'Razorpay' },
];

interface OutletLicenseDrawerProps {
  api: RasavaApiClient;
  outletId: string | null;
  plans: PlanDto[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => Promise<void>;
}

export function OutletLicenseDrawer({
  api,
  outletId,
  plans,
  isOpen,
  onOpenChange,
  onChanged,
}: OutletLicenseDrawerProps) {
  const toast = useToast();
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('license');
  const [detail, setDetail] = useState<AdminOutletDetailResponse | null>(null);
  const [attempts, setAttempts] = useState<PairingAttemptDto[]>([]);
  const [outletAudit, setOutletAudit] = useState<AuditLogDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  // Assign / Renew state
  const [selectedPlanCode, setSelectedPlanCode] = useState('YEARLY');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [discountRupees, setDiscountRupees] = useState<number>(0);
  const [isComp, setIsComp] = useState(false);
  const [notes, setNotes] = useState('');

  // Extend / Suspend
  const [extendDays, setExtendDays] = useState<number>(7);
  const [extendReason, setExtendReason] = useState('');
  const [suspendReason, setSuspendReason] = useState('');
  const [confirmSuspend, setConfirmSuspend] = useState(false);

  // RFC 8628 Master Station approval
  const [linkCode, setLinkCode] = useState('');
  const [lookup, setLookup] = useState<PairingLookupResponse | null>(null);

  // Receipt & Void
  const [receipt, setReceipt] = useState<ReceiptDto | null>(null);
  const [voidTarget, setVoidTarget] = useState<LicenseTransactionDto | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Pagination
  const [txPage, setTxPage] = useState(1);
  const [attemptPage, setAttemptPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const DRAWER_PAGE_SIZE = 10;

  async function refreshDetail(id: string) {
    setBusy(true);
    try {
      const [d, a, al] = await Promise.all([
        api.request<AdminOutletDetailResponse>(`/api/v1/admin/outlets/${id}`),
        api.request<PairingAttemptDto[]>(`/api/v1/admin/outlets/${id}/pairing-attempts`),
        api.request<AuditLogDto[]>(`/api/v1/admin/outlets/${id}/audit-logs`),
      ]);
      setDetail(d);
      setAttempts(a);
      setOutletAudit(al);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load outlet');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (isOpen && outletId) {
      setErr(null);
      setOk(null);
      setLinkCode('');
      setLookup(null);
      setDrawerTab('license');
      void refreshDetail(outletId);
    }
  }, [isOpen, outletId]);

  const planOptions = useMemo(
    () =>
      plans.map((p) => ({
        value: p.code,
        label: `${p.name} — ${formatINR(p.price_minor)} (${p.total_months} mo)`,
      })),
    [plans],
  );
  const chosenPlan = plans.find((p) => p.code === selectedPlanCode) || null;
  const payableMinor = useMemo(() => {
    if (!chosenPlan) return 0;
    if (isComp) return 0;
    const discMinor = Math.max(0, Math.round((discountRupees || 0) * 100));
    return Math.max(0, chosenPlan.price_minor - discMinor);
  }, [chosenPlan, discountRupees, isComp]);

  const previewExpiry = useMemo(() => {
    if (!chosenPlan || !detail) return '—';
    return previewNewValidUntil(
      detail.license.valid_until,
      detail.license.status,
      chosenPlan.total_months,
    );
  }, [chosenPlan, detail]);

  const masterStation = detail?.master_station ?? null;
  const stationEvents = detail?.station_events ?? [];
  const stationActive = masterStation?.status === 'ACTIVE';

  async function handleActivateOrRenew(action: 'activate' | 'renew') {
    if (!detail) return;
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      const res = await api.request<{ receipt_number: string }>(
        `/api/v1/admin/outlets/${detail.outlet.id}/license/${action}`,
        {
          method: 'POST',
          idempotencyKey: crypto.randomUUID(),
          body: JSON.stringify({
            plan_code: selectedPlanCode,
            payment_mode: isComp ? 'ADMIN_COMP' : paymentMode,
            payment_reference: isComp ? undefined : paymentRef.trim() || undefined,
            discount_minor: isComp ? 0 : Math.max(0, Math.round((discountRupees || 0) * 100)),
            is_comp: isComp,
            notes: notes.trim() || undefined,
          }),
        },
      );
      setOk(`License updated! Receipt: ${res.receipt_number}`);
      setPaymentRef('');
      setDiscountRupees(0);
      setIsComp(false);
      setNotes('');
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'License update failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleExtendDays(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/extend`, {
        method: 'POST',
        body: JSON.stringify({ days: extendDays, reason: extendReason }),
      });
      setOk(`Extended by ${extendDays} day(s).`);
      setExtendReason('');
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Extension failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSuspend() {
    if (!detail || !suspendReason.trim()) return;
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/suspend`, {
        method: 'POST',
        body: JSON.stringify({ reason: suspendReason.trim() }),
      });
      setOk('Outlet license suspended and pending pairing approvals rejected.');
      setSuspendReason('');
      setConfirmSuspend(false);
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Suspend failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleReactivate() {
    if (!detail) return;
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/reactivate`, { method: 'POST' });
      setOk('Outlet license reactivated.');
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Reactivate failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleLookupCode() {
    if (!detail) return;
    setErr(null);
    setBusy(true);
    try {
      const res = await api.request<PairingLookupResponse>('/api/v1/admin/pairing-requests/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: linkCode, outlet_id: detail.outlet.id }),
      });
      setLookup(res);
    } catch (e) {
      setLookup(null);
      setErr(e instanceof ApiError ? e.message : 'Pairing code lookup failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveCode() {
    if (!detail || !lookup) return;
    setErr(null);
    setBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/master-station/approve`, {
        method: 'POST',
        body: JSON.stringify({
          code: linkCode,
          outlet_id: detail.outlet.id,
          replace_existing: stationActive,
        }),
      });
      setOk(`Approved linking for ${masterStation?.station_code || 'Master Station'}.`);
      setLinkCode('');
      setLookup(null);
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Approval failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeStation() {
    if (!detail) return;
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/master-station/revoke`, { method: 'POST' });
      setOk(`Revoked ${masterStation?.station_code || 'Master Station'}.`);
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Revoke failed');
    }
  }

  async function handleOpenReceipt(txId: string) {
    try {
      const r = await api.request<ReceiptDto>(`/api/v1/receipts/${txId}`);
      setReceipt(r);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load receipt' });
    }
  }

  async function handleConfirmVoid() {
    if (!detail || !voidTarget) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/admin/license-transactions/${voidTarget.id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      setVoidTarget(null);
      setVoidReason('');
      setOk('Transaction voided and previous validity restored.');
      await Promise.all([refreshDetail(detail.outlet.id), onChanged()]);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Void failed');
    } finally {
      setBusy(false);
    }
  }

  const txColumns: TableColumn<TxRow>[] = [
    {
      key: 'created_at',
      header: 'Date (IST)',
      width: pixel(150),
      renderCell: (t) => <Text size="sm">{formatISTDateTime(t.created_at)}</Text>,
    },
    {
      key: 'action',
      header: 'Action',
      width: pixel(120),
      renderCell: (t) => (
        <TransactionActionBadge action={t.action} isVoided={t.is_voided} isComp={t.is_comp} />
      ),
    },
    {
      key: 'receipt_number',
      header: 'Receipt',
      width: pixel(145),
      renderCell: (t) => <Text type="code" size="sm">{t.receipt_number || '—'}</Text>,
    },
    {
      key: 'total_amount_minor',
      header: 'Amount',
      width: pixel(105),
      renderCell: (t) => (
        <VStack gap={0.5}>
          <Text weight="medium">{formatINR(t.total_amount_minor)}</Text>
          {t.discount_minor > 0 && (
            <Text size="sm" color="secondary">-{formatINR(t.discount_minor)}</Text>
          )}
        </VStack>
      ),
    },
    {
      key: 'payment_reference',
      header: 'UTR / Ref',
      width: proportional(1, { minWidth: 120 }),
      renderCell: (t) => <Text type="code" size="sm">{t.payment_reference || '—'}</Text>,
    },
    {
      key: 'actions',
      header: 'Actions',
      width: pixel(165),
      align: 'end',
      renderCell: (t) => (
        <HStack gap={1} justify="end">
          {t.receipt_number && (
            <Button
              label="Receipt"
              size="sm"
              variant="secondary"
              icon={<Icon icon={Receipt} size="xsm" />}
              clickAction={() => handleOpenReceipt(t.id)}
            />
          )}
          {!t.is_voided && ['ACTIVATE', 'RENEW', 'EXTEND_DAYS'].includes(t.action) && (
            <Button
              label="Void"
              size="sm"
              variant="destructive"
              onClick={() => {
                setVoidTarget(t);
                setVoidReason('');
              }}
            />
          )}
        </HStack>
      ),
    },
  ];

  const attemptColumns: TableColumn<AttemptRow>[] = [
    {
      key: 'attempted_at',
      header: 'Time (IST)',
      width: pixel(160),
      renderCell: (a) => <Text size="sm">{formatISTDateTime(a.attempted_at)}</Text>,
    },
    {
      key: 'ip_address',
      header: 'IP',
      width: pixel(135),
      renderCell: (a) => <Text type="code" size="sm">{a.ip_address}</Text>,
    },
    {
      key: 'code_prefix',
      header: 'Prefix',
      width: pixel(80),
      renderCell: (a) => <Text type="code" size="sm">{a.code_prefix || '—'}</Text>,
    },
    {
      key: 'outcome',
      header: 'Outcome',
      width: proportional(1, { minWidth: 130 }),
      renderCell: (a) => <PairingOutcomeBadge outcome={a.outcome} />,
    },
  ];

  const auditColumns: TableColumn<AuditRow>[] = [
    {
      key: 'created_at',
      header: 'Time (IST)',
      width: pixel(160),
      renderCell: (l) => <Text size="sm">{formatISTDateTime(l.created_at)}</Text>,
    },
    {
      key: 'action',
      header: 'Event',
      width: pixel(190),
      renderCell: (l) => <Token label={l.action} color="gray" size="sm" />,
    },
    {
      key: 'actor_role',
      header: 'Role',
      width: pixel(120),
      renderCell: (l) => <Text size="sm">{l.actor_role || 'SYSTEM'}</Text>,
    },
    {
      key: 'ip_address',
      header: 'IP',
      width: proportional(1, { minWidth: 120 }),
      renderCell: (l) => <Text type="code" size="sm">{l.ip_address || '—'}</Text>,
    },
  ];

  const historyRows = detail?.history ?? [];
  const safeTxPage = Math.min(txPage, Math.max(1, Math.ceil(historyRows.length / DRAWER_PAGE_SIZE)));
  const pagedTxRows = useMemo(
    () => paginateData(historyRows as TxRow[], safeTxPage, DRAWER_PAGE_SIZE),
    [historyRows, safeTxPage],
  );
  const safeAttemptPage = Math.min(attemptPage, Math.max(1, Math.ceil(attempts.length / DRAWER_PAGE_SIZE)));
  const pagedAttemptRows = useMemo(
    () => paginateData(attempts as AttemptRow[], safeAttemptPage, DRAWER_PAGE_SIZE),
    [attempts, safeAttemptPage],
  );
  const safeAuditPage = Math.min(auditPage, Math.max(1, Math.ceil(outletAudit.length / DRAWER_PAGE_SIZE)));
  const pagedAuditRows = useMemo(
    () => paginateData(outletAudit as AuditRow[], safeAuditPage, DRAWER_PAGE_SIZE),
    [outletAudit, safeAuditPage],
  );

  return (
    <>
      <SidePane
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        label="Outlet License Management"
        title={detail?.outlet.trade_name || 'Outlet License'}
        subtitle={
          detail
            ? `${detail.outlet.tenant_name} · ${detail.outlet.outlet_code} · ${detail.outlet.city}`
            : undefined
        }
        width={760}
        purpose="info"
      >
        {busy && !detail ? (
          <Center padding={6}>
            <Spinner size="lg" />
          </Center>
        ) : detail ? (
          <VStack gap={4}>
            {err && <Banner status="error" title="Action Error" description={err} />}
            {ok && <Banner status="success" title="Updated" description={ok} />}

            <Card padding={4}>
              <MetadataList columns="multi">
                <MetadataListItem label="Status">
                  <LicenseBadge status={detail.license.status} />
                </MetadataListItem>
                <MetadataListItem label="Plan">{detail.license.plan_name || 'Unassigned'}</MetadataListItem>
                <MetadataListItem label="Valid Until (IST)">
                  {formatISTDate(detail.license.valid_until)}
                </MetadataListItem>
                <MetadataListItem label="Grace Until">
                  {formatISTDate(detail.license.grace_until)}
                </MetadataListItem>
                <MetadataListItem label="Days Left">
                  {detail.license.allows_pos_access ? `${detail.license.days_remaining}d` : '—'}
                </MetadataListItem>
                <MetadataListItem label="Master Station">
                  {masterStation
                    ? `${masterStation.station_code} (${masterStation.status})`
                    : 'Unpaired'}
                </MetadataListItem>
              </MetadataList>
            </Card>

            <SegmentedControl
              label="Outlet management section"
              size="sm"
              value={drawerTab}
              onChange={(v) => setDrawerTab(v as DrawerTab)}
            >
              <SegmentedControlItem label="License & Billing" value="license" />
              <SegmentedControlItem label={`Payments (${detail.history.length})`} value="payments" />
              <SegmentedControlItem label="Master Station" value="sync" />
              <SegmentedControlItem label="Audit Log" value="audit" />
            </SegmentedControl>

                  {drawerTab === 'license' && (
                    <VStack gap={4}>
                      <Section variant="section" padding={4}>
                        <FormLayout>
                          <VStack gap={3}>
                            <Heading level={5}>
                              {detail.license.status === 'PENDING_ACTIVATION'
                                ? 'Activate Paid License'
                                : 'Renew / Upgrade License'}
                            </Heading>
                            <Selector
                              label="Select Plan"
                              options={planOptions}
                              value={selectedPlanCode}
                              onChange={(v) => v && setSelectedPlanCode(v)}
                            />
                            <Switch
                              label="Complimentary / Internal License (₹0)"
                              description="Records as ADMIN_COMP without requiring a UTR."
                              value={isComp}
                              onChange={setIsComp}
                            />
                            {!isComp && (
                              <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                                <Selector
                                  label="Payment Mode"
                                  options={PAYMENT_MODE_OPTIONS}
                                  value={paymentMode}
                                  onChange={(v) => v && setPaymentMode(v)}
                                />
                                <TextInput
                                  label="UTR / Payment Ref"
                                  isOptional
                                  value={paymentRef}
                                  onChange={(v) => setPaymentRef(v.toUpperCase())}
                                  placeholder="Unique ref (duplicate checked)"
                                />
                                <NumberInput
                                  label="Discount (₹)"
                                  value={discountRupees}
                                  onChange={setDiscountRupees}
                                  min={0}
                                  max={chosenPlan ? chosenPlan.price_minor / 100 : 100000}
                                />
                              </Grid>
                            )}
                            <TextInput
                              label="Notes"
                              isOptional
                              value={notes}
                              onChange={setNotes}
                              placeholder="Internal / receipt notes"
                            />
                            <Banner
                              status="info"
                              title={`New Valid Until: ${previewExpiry}`}
                              description={`Net Payable: ${formatINR(payableMinor)} (₹0 GST · Bill of Supply)`}
                            />
                            <Button
                              label={
                                detail.license.status === 'PENDING_ACTIVATION'
                                  ? `Activate License (${formatINR(payableMinor)})`
                                  : `Apply Renewal (${formatINR(payableMinor)})`
                              }
                              variant="primary"
                              isLoading={busy}
                              width="100%"
                              clickAction={() =>
                                handleActivateOrRenew(
                                  detail.license.status === 'PENDING_ACTIVATION' ? 'activate' : 'renew',
                                )
                              }
                            />
                          </VStack>
                        </FormLayout>
                      </Section>

                      <Section variant="section" padding={4}>
                        <VStack gap={4}>
                          <form onSubmit={handleExtendDays}>
                            <FormLayout>
                              <VStack gap={3}>
                                <Heading level={5}>Manual Day Extension</Heading>
                                <Grid columns={{ minWidth: 120, max: 2, repeat: 'fit' }} gap={3}>
                                  <NumberInput label="Days" value={extendDays} onChange={setExtendDays} min={1} max={365} />
                                  <TextInput
                                    label="Reason"
                                    isRequired
                                    value={extendReason}
                                    onChange={setExtendReason}
                                    placeholder="Support compensation"
                                  />
                                </Grid>
                                <Button
                                  type="submit"
                                  label="Extend Days"
                                  size="sm"
                                  variant="secondary"
                                  icon={<Icon icon={Activity} />}
                                  isLoading={busy}
                                />
                              </VStack>
                            </FormLayout>
                          </form>
                          <Divider />
                          {detail.license.status === 'SUSPENDED' ? (
                            <Button
                              label="Reactivate License"
                              variant="primary"
                              width="100%"
                              isLoading={busy}
                              clickAction={handleReactivate}
                            />
                          ) : (
                            <VStack gap={2}>
                              <TextInput
                                label="Suspend Outlet Reason"
                                value={suspendReason}
                                onChange={setSuspendReason}
                                placeholder="Non-payment / abuse"
                              />
                              <Button
                                label="Suspend License..."
                                size="sm"
                                variant="destructive"
                                icon={<Icon icon={ShieldAlert} />}
                                isDisabled={!suspendReason.trim()}
                                onClick={() => setConfirmSuspend(true)}
                              />
                            </VStack>
                          )}
                        </VStack>
                      </Section>
                    </VStack>
                  )}

                  {drawerTab === 'payments' && (
                    detail.history.length === 0 ? (
                      <EmptyState
                        title="No payment transactions yet"
                        description="Activations, renewals, extensions, and voids appear here."
                      />
                    ) : (
                      <Section variant="section" padding={0}>
                        <Table<TxRow> data={pagedTxRows} columns={txColumns} idKey="id" hasHover />
                        <TablePagination
                          page={safeTxPage}
                          pageSize={DRAWER_PAGE_SIZE}
                          totalItems={historyRows.length}
                          onPageChange={setTxPage}
                        />
                      </Section>
                    )
                  )}

                  {drawerTab === 'sync' && (
                    <MasterStationAdminTab
                      masterStation={masterStation}
                      stationEvents={stationEvents}
                      allowsPosAccess={detail.license.allows_pos_access}
                      linkCode={linkCode}
                      setLinkCode={setLinkCode}
                      lookup={lookup}
                      setLookup={setLookup}
                      busy={busy}
                      onLookup={handleLookupCode}
                      onApprove={handleApproveCode}
                      onRevoke={handleRevokeStation}
                      attempts={attempts}
                      pagedAttemptRows={pagedAttemptRows}
                      attemptColumns={attemptColumns}
                      safeAttemptPage={safeAttemptPage}
                      pageSize={DRAWER_PAGE_SIZE}
                      onAttemptPageChange={setAttemptPage}
                    />
                  )}

                  {drawerTab === 'audit' && (
                    outletAudit.length === 0 ? (
                      <EmptyState title="No audit events yet" description="Actions on this outlet appear here." />
                    ) : (
                      <Section variant="section" padding={0}>
                        <Table<AuditRow> data={pagedAuditRows} columns={auditColumns} idKey="id" hasHover />
                        <TablePagination
                          page={safeAuditPage}
                          pageSize={DRAWER_PAGE_SIZE}
                          totalItems={outletAudit.length}
                          onPageChange={setAuditPage}
                        />
                      </Section>
                    )
                  )}
                </VStack>
              ) : null}
      </SidePane>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />

      <FormDialog
        isOpen={confirmSuspend}
        onClose={() => setConfirmSuspend(false)}
        title="Confirm Suspension"
        subtitle="This immediately blocks POS license renewals and rejects any pending pairing approvals."
        width={440}
        submitLabel="Confirm Suspend"
        submitVariant="destructive"
        isSubmitting={busy}
        onSubmit={() => void handleSuspend()}
      >
        <Banner status="error" title="Reason" description={suspendReason} />
      </FormDialog>

      <FormDialog
        isOpen={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title="Void License Transaction"
        subtitle={
          voidTarget
            ? `${voidTarget.receipt_number || voidTarget.action} — restores previous validity date`
            : undefined
        }
        width={460}
        submitLabel="Void Transaction"
        submitVariant="destructive"
        isSubmitting={busy}
        onSubmit={() => void handleConfirmVoid()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <Banner
              status="warning"
              title="Immutable Audit"
              description="This marks the receipt VOIDED and appends a VOID reversal row. It never deletes ledger history."
            />
            <TextInput
              label="Void Reason"
              isRequired
              value={voidReason}
              onChange={setVoidReason}
              placeholder="Activated wrong outlet / duplicate payment"
            />
          </VStack>
        </FormLayout>
      </FormDialog>
    </>
  );
}
