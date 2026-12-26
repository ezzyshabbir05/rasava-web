import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { CheckCircle2, Circle, KeyRound, Lock, MonitorSmartphone, QrCode, Receipt, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ReceiptDialog } from '../../components/ReceiptDialog.tsx';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import {
  ApiError,
  DeviceStatusBadge,
  INDIA_GST_STATES,
  LicenseBadge,
  PaymentRequestBadge,
  SyncCodeStatusBadge,
  TransactionActionBadge,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  type CreatedSyncCodeResponse,
  type DeviceDto,
  type LicenseSummary,
  type LicenseTransactionDto,
  type OutletDto,
  type OutletReadiness,
  type PaymentRequestDto,
  type PlanDto,
  type RasavaApiClient,
  type ReceiptDto,
  type SyncCodeDto,
} from '../../lib/index.ts';
import { routeTitle, type OwnerRouteId } from '../../lib/navigation.ts';
import { BillingSettingsPanel } from './BillingSettingsPanel.tsx';
import { FloorplanPanel } from './FloorplanPanel.tsx';
import { MenuPanel } from './MenuPanel.tsx';
import { StaffPanel } from './StaffPanel.tsx';

type DeviceRow = DeviceDto & Record<string, unknown>;
type SyncRow = SyncCodeDto & Record<string, unknown>;
type HistoryRow = LicenseTransactionDto & Record<string, unknown>;
type PayReqRow = PaymentRequestDto & Record<string, unknown>;

const PAY_MODE_OPTIONS = [
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT / RTGS' },
  { value: 'IMPS', label: 'IMPS' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
];

export function OwnerWorkspace({
  api,
  route,
  onNavigate,
  outlets,
  selectedOutlet,
  onOutletsReload,
  showAddOutlet,
  setShowAddOutlet,
  showSyncModal,
  setShowSyncModal,
  onActiveDevicesCount,
}: {
  api: RasavaApiClient;
  route: OwnerRouteId;
  onNavigate: (next: OwnerRouteId) => void;
  outlets: OutletDto[];
  selectedOutlet: OutletDto | null;
  onOutletsReload: () => Promise<void>;
  showAddOutlet: boolean;
  setShowAddOutlet: (open: boolean) => void;
  showSyncModal: boolean;
  setShowSyncModal: (open: boolean) => void;
  onActiveDevicesCount: (n: number) => void;
}) {
  const toast = useToast();
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [license, setLicense] = useState<LicenseSummary | null>(null);
  const [history, setHistory] = useState<LicenseTransactionDto[]>([]);
  const [requests, setRequests] = useState<PaymentRequestDto[]>([]);
  const [devices, setDevices] = useState<DeviceDto[]>([]);
  const [syncCodes, setSyncCodes] = useState<SyncCodeDto[]>([]);
  const [readiness, setReadiness] = useState<OutletReadiness | null>(null);
  const [openReceipt, setOpenReceipt] = useState<ReceiptDto | null>(null);

  // Outlet profile edit (Trade/Address/Phone — Legal Name & existing GSTIN are Admin-only!)
  const [editTrade, setEditTrade] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPincode, setEditPincode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editFssai, setEditFssai] = useState('');
  const [editCutoff, setEditCutoff] = useState(4);
  const [editBusy, setEditBusy] = useState(false);

  // Add outlet modal
  const [newName, setNewName] = useState('');
  const [newLegal, setNewLegal] = useState('');
  const [newGstin, setNewGstin] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('Karnataka');
  const [newPin, setNewPin] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [modalBusy, setModalBusy] = useState(false);

  // Sync code modal
  const [terminalName, setTerminalName] = useState('Main Cash Counter');
  const [createdSync, setCreatedSync] = useState<CreatedSyncCodeResponse | null>(null);

  // Payment request modal
  const [showPayReq, setShowPayReq] = useState(false);
  const [reqPlanCode, setReqPlanCode] = useState('YEARLY');
  const [reqMode, setReqMode] = useState('UPI');
  const [reqRef, setReqRef] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  const loadOutlet = useCallback(async (oid: string) => {
    try {
      const [licRes, devRes, scRes, prRes, plRes, rdRes] = await Promise.all([
        api.request<{ license: LicenseSummary; history: LicenseTransactionDto[] }>(`/api/v1/outlets/${oid}/license`),
        api.request<DeviceDto[]>(`/api/v1/outlets/${oid}/devices`),
        api.request<SyncCodeDto[]>(`/api/v1/outlets/${oid}/sync-codes`),
        api.request<PaymentRequestDto[]>(`/api/v1/outlets/${oid}/payment-requests`),
        api.request<PlanDto[]>('/api/v1/plans', { skipAuth: true }),
        api.request<OutletReadiness>(`/api/v1/outlets/${oid}/readiness`),
      ]);
      setLicense(licRes.license);
      setHistory(licRes.history);
      setDevices(devRes);
      setSyncCodes(scRes);
      setRequests(prRes);
      setPlans(plRes);
      setReadiness(rdRes);
      onActiveDevicesCount(devRes.filter((d) => d.status === 'ACTIVE').length);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load outlet' });
    }
  }, [api, toast, onActiveDevicesCount]);

  useEffect(() => {
    if (selectedOutlet) {
      void loadOutlet(selectedOutlet.id);
      setEditTrade(selectedOutlet.trade_name);
      setEditAddress(selectedOutlet.address_line1);
      setEditCity(selectedOutlet.city);
      setEditState(selectedOutlet.state_name);
      setEditPincode(selectedOutlet.pincode);
      setEditPhone(selectedOutlet.phone);
      setEditFssai(selectedOutlet.fssai_number || '');
      setEditCutoff(selectedOutlet.day_cutoff_hour);
    }
  }, [selectedOutlet, loadOutlet]);

  const activeMaster = devices.find((d) => d.role === 'MASTER_PC' && d.status === 'ACTIVE') || null;
  const activeLic = license ?? selectedOutlet?.license ?? null;
  const activeReadiness = readiness ?? selectedOutlet?.readiness ?? null;
  const readyForSync = Boolean(activeReadiness?.ready_for_sync_code);

  async function handleGenerateSync(e: FormEvent) {
    e.preventDefault();
    if (!selectedOutlet) return;
    setModalBusy(true);
    try {
      const res = await api.request<CreatedSyncCodeResponse>(`/api/v1/outlets/${selectedOutlet.id}/sync-codes`, {
        method: 'POST',
        body: JSON.stringify({
          terminal_name: terminalName.trim(),
          ttl_minutes: 15,
          replace_existing_master: Boolean(activeMaster),
        }),
      });
      setCreatedSync(res);
      await loadOutlet(selectedOutlet.id);
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Failed to generate Sync Code' });
    } finally {
      setModalBusy(false);
    }
  }

  async function handleAddOutlet(e: FormEvent) {
    e.preventDefault();
    setModalBusy(true);
    try {
      await api.request('/api/v1/outlets', {
        method: 'POST',
        body: JSON.stringify({
          trade_name: newName,
          legal_name: newLegal || newName,
          gstin: newGstin.trim() || undefined,
          address_line1: newAddress,
          city: newCity,
          state_name: newState,
          pincode: newPin,
          phone: newPhone,
        }),
      });
      setShowAddOutlet(false);
      setNewName('');
      setNewLegal('');
      setNewGstin('');
      setNewAddress('');
      setNewCity('');
      setNewPin('');
      setNewPhone('');
      await onOutletsReload();
      toast({ type: 'info', body: 'Outlet created (Pending Activation).' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Failed to add outlet' });
    } finally {
      setModalBusy(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!selectedOutlet) return;
    setEditBusy(true);
    try {
      await api.request(`/api/v1/outlets/${selectedOutlet.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          trade_name: editTrade,
          address_line1: editAddress,
          city: editCity,
          state_name: editState,
          pincode: editPincode,
          phone: editPhone,
          fssai_number: editFssai.trim() || undefined,
          day_cutoff_hour: editCutoff,
        }),
      });
      await onOutletsReload();
      toast({ type: 'info', body: 'Outlet profile saved.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Save failed' });
    } finally {
      setEditBusy(false);
    }
  }

  if (!selectedOutlet || !activeLic) {
    return (
      <Center axis="both" height="100%">
        <EmptyState
          title="No Outlets Yet"
          description="Create your first restaurant outlet to begin."
          icon={<Icon icon={Store} size="lg" />}
          actions={<Button label="Add Outlet" variant="primary" onClick={() => setShowAddOutlet(true)} />}
        />
      </Center>
    );
  }

  const deviceCols: TableColumn<DeviceRow>[] = [
    { key: 'device_name', header: 'Terminal', width: proportional(1.5, { minWidth: 160 }), renderCell: (d) => <VStack gap={0.5}><Text weight="medium">{d.device_name}</Text><Text type="code" size="sm" color="secondary">{d.device_code}</Text></VStack> },
    { key: 'role', header: 'Role', width: pixel(120), renderCell: (d) => <Token label={d.role} color="gray" size="sm" /> },
    { key: 'status', header: 'Status', width: pixel(120), renderCell: (d) => <DeviceStatusBadge status={d.status} /> },
    { key: 'last_seen_at', header: 'Last Seen (IST)', width: proportional(1.3, { minWidth: 150 }), renderCell: (d) => <Text size="sm">{formatISTDateTime(d.last_seen_at || d.paired_at)}</Text> },
    {
      key: 'actions',
      header: '',
      width: pixel(100),
      align: 'end',
      renderCell: (d) =>
        d.status === 'ACTIVE' ? (
          <Button
            label="Revoke"
            size="sm"
            variant="destructive"
            clickAction={async () => {
              await api.request(`/api/v1/devices/${d.id}/revoke`, { method: 'POST' });
              await loadOutlet(selectedOutlet.id);
              toast({ type: 'info', body: 'Master Station revoked.' });
            }}
          />
        ) : null,
    },
  ];

  const syncCols: TableColumn<SyncRow>[] = [
    { key: 'code_masked', header: 'Code', width: pixel(140), renderCell: (s) => <Text type="code">{s.code_masked}</Text> },
    { key: 'assigned_device_name', header: 'Assigned Terminal', width: proportional(1.5, { minWidth: 160 }), renderCell: (s) => <VStack gap={0.5}><Text weight="medium">{s.assigned_device_name}</Text><Text type="code" size="sm" color="secondary">{s.assigned_device_code}</Text></VStack> },
    { key: 'status', header: 'Status', width: pixel(110), renderCell: (s) => <SyncCodeStatusBadge status={s.status} /> },
    { key: 'expires_at', header: 'Expires (IST)', width: proportional(1.3, { minWidth: 150 }), renderCell: (s) => <Text size="sm">{formatISTDateTime(s.expires_at)}</Text> },
  ];

  const historyCols: TableColumn<HistoryRow>[] = [
    { key: 'created_at', header: 'Date (IST)', width: pixel(150), renderCell: (h) => <Text size="sm">{formatISTDateTime(h.created_at)}</Text> },
    { key: 'action', header: 'Action', width: pixel(120), renderCell: (h) => <TransactionActionBadge action={h.action} isVoided={h.is_voided} isComp={h.is_comp} /> },
    { key: 'total_amount_minor', header: 'Amount', width: pixel(120), renderCell: (h) => <Text weight="medium">{formatINR(h.total_amount_minor)}</Text> },
    { key: 'receipt_number', header: 'Receipt', width: proportional(1.2, { minWidth: 140 }), renderCell: (h) => <Text type="code" size="sm">{h.receipt_number || '—'}</Text> },
    {
      key: 'actions',
      header: '',
      width: pixel(100),
      align: 'end',
      renderCell: (h) =>
        h.receipt_number ? (
          <Button
            label="Receipt"
            size="sm"
            variant="secondary"
            icon={<Icon icon={Receipt} size="sm" />}
            clickAction={async () => setOpenReceipt(await api.request<ReceiptDto>(`/api/v1/receipts/${h.id}`))}
          />
        ) : null,
    },
  ];

  const reqCols: TableColumn<PayReqRow>[] = [
    { key: 'created_at', header: 'Submitted', width: pixel(150), renderCell: (r) => <Text size="sm">{formatISTDateTime(r.created_at)}</Text> },
    { key: 'plan_name', header: 'Plan', width: proportional(1.3, { minWidth: 130 }) },
    { key: 'payment_reference', header: 'UTR / Ref', width: proportional(1.2, { minWidth: 130 }), renderCell: (r) => <Text type="code" size="sm">{r.payment_reference}</Text> },
    { key: 'amount_minor', header: 'Amount', width: pixel(100), renderCell: (r) => <Text>{formatINR(r.amount_minor)}</Text> },
    { key: 'status', header: 'Status', width: pixel(120), renderCell: (r) => <PaymentRequestBadge status={r.status} /> },
  ];

  const renderReadinessCard = () => {
    if (!activeReadiness) return null;
    const steps: Array<{
      done: boolean;
      optional?: boolean;
      label: string;
      detail: string;
      cta: string;
      target: OwnerRouteId;
    }> = [
      {
        done: activeReadiness.license_active,
        label: 'Activate Outlet License',
        detail: activeReadiness.license_active
          ? `${activeLic.plan_name || 'Active plan'} · ${activeLic.days_remaining}d left`
          : 'Submit payment UTR to activate POS billing.',
        cta: 'License',
        target: 'owner-license',
      },
      {
        done: activeReadiness.active_staff_count > 0,
        label: 'Add at least 1 Staff User (PIN / Password)',
        detail:
          activeReadiness.active_staff_count > 0
            ? `${activeReadiness.active_staff_count} active staff assigned`
            : 'Required so staff can sign in to the POS terminal.',
        cta: 'Staff & PINs',
        target: 'owner-staff',
      },
      {
        done: activeReadiness.active_menu_items_count > 0,
        optional: true,
        label: 'Add Menu Items',
        detail:
          activeReadiness.active_menu_items_count > 0
            ? `${activeReadiness.active_menu_items_count} active dish(es) ready`
            : 'Optional before pairing — can also be added or imported right after.',
        cta: 'Menu',
        target: 'owner-menu',
      },
      {
        done: activeReadiness.active_tables_count > 0,
        optional: true,
        label: 'Configure Floor Areas & Dining Tables',
        detail:
          activeReadiness.active_tables_count > 0
            ? `${activeReadiness.active_tables_count} table(s) configured`
            : 'Optional for takeaway / QSR outlets.',
        cta: 'Floorplan',
        target: 'owner-floorplan',
      },
    ];

    return (
      <Card padding={4}>
        <VStack gap={3}>
          <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={5}>POS Setup Checklist</Heading>
              <Text size="sm" color="secondary">
                {readyForSync
                  ? 'All required steps are complete. You can generate a Master Station Sync Code.'
                  : 'Complete the required steps below before generating a Master Station Sync Code.'}
              </Text>
            </VStack>
            <Token
              label={readyForSync ? 'Ready to Pair' : 'Setup Required'}
              color={readyForSync ? 'green' : 'yellow'}
              size="sm"
            />
          </HStack>
          <VStack gap={2} width="100%">
            {steps.map((s) => (
              <HStack key={s.label} justify="between" vAlign="center" width="100%" gap={2}>
                <HStack gap={2} vAlign="center">
                  <Icon
                    icon={s.done ? CheckCircle2 : Circle}
                    size="sm"
                    color={s.done ? 'accent' : 'secondary'}
                  />
                  <VStack gap={0}>
                    <HStack gap={1.5} vAlign="center">
                      <Text size="sm" weight={s.done ? 'medium' : 'semibold'}>{s.label}</Text>
                      {s.optional && <Token label="Optional" color="gray" size="sm" />}
                    </HStack>
                    <Text type="supporting" size="xsm" color="secondary">{s.detail}</Text>
                  </VStack>
                </HStack>
                <Button
                  label={s.done ? `View ${s.cta}` : `Set up ${s.cta}`}
                  size="sm"
                  variant={s.done || s.optional ? 'ghost' : 'secondary'}
                  onClick={() => onNavigate(s.target)}
                />
              </HStack>
            ))}
          </VStack>
        </VStack>
      </Card>
    );
  };

  return (
    <>
    <Layout
      height="fill"
      header={
        <WorkspaceHeader
          title={`${selectedOutlet.trade_name} — ${routeTitle(route)}`}
          endContent={
            <HStack gap={2} vAlign="center">
              <LicenseBadge status={activeLic.status} />
              <Button label="Refresh" size="sm" variant="secondary" icon={<Icon icon={RefreshCw} size="sm" />} clickAction={() => loadOutlet(selectedOutlet.id)} />
            </HStack>
          }
        />
      }
      content={
        <LayoutContent padding={5}>
          {route === 'owner-overview' && (
            <VStack gap={5}>
              <Grid columns={{ minWidth: 200, max: 4, repeat: 'fit' }} gap={4}>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">License Status</Text><LicenseBadge status={activeLic.status} /><Text color="secondary" size="sm">{activeLic.plan_name || 'No active plan'}</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Valid Until (IST)</Text><Heading level={4}>{formatISTDate(activeLic.valid_until)}</Heading><Text color="secondary" size="sm">{activeLic.allows_pos_access ? `${activeLic.days_remaining}d left` : 'Activation required'}</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Master Station</Text><Heading level={4}>{activeMaster ? activeMaster.device_code : 'Not Paired'}</Heading><Text color="secondary" size="sm">{activeMaster ? activeMaster.device_name : 'Generate Sync Code'}</Text></VStack></Card>
                <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">Total Outlets</Text><Heading level={4}>{String(outlets.length)}</Heading><Text color="secondary" size="sm">Unlimited terminals</Text></VStack></Card>
              </Grid>
              {!activeLic.allows_pos_access && (
                <Banner
                  status="warning"
                  title="License Required to Activate POS"
                  description="Flat zero-GST plans: ₹749/mo · ₹2,099/qtr · ₹8,299/yr (13 months). Submit your payment UTR under License & Receipts."
                  endContent={<Button label="Submit Payment UTR" size="sm" variant="secondary" onClick={() => setShowPayReq(true)} />}
                />
              )}
              {(!readyForSync || !activeMaster) && renderReadinessCard()}
            </VStack>
          )}

          {route === 'owner-license' && (
            <VStack gap={5}>
              <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
                <Heading level={4}>Subscription Plans (₹0 GST · Unlimited Devices)</Heading>
                <Button label="Submit Payment / UTR" variant="primary" onClick={() => setShowPayReq(true)} />
              </HStack>
              <Grid columns={{ minWidth: 230, max: 3, repeat: 'fit' }} gap={4}>
                {plans.map((p) => (
                  <Card key={p.id} padding={4}>
                    <VStack gap={2}>
                      <HStack justify="between"><Heading level={5}>{p.name}</Heading>{p.bonus_months > 0 && <Token label={`+${p.bonus_months} free mo`} color="green" size="sm" />}</HStack>
                      <Heading level={3}>{formatINR(p.price_minor)}</Heading>
                      <Text size="sm" color="secondary">{p.total_months} months · ₹0 GST</Text>
                    </VStack>
                  </Card>
                ))}
              </Grid>
              {requests.length > 0 && (
                <VStack gap={2}>
                  <Heading level={4}>Submitted Payment Requests</Heading>
                  <Table<PayReqRow> data={requests as PayReqRow[]} columns={reqCols} idKey="id" hasHover />
                </VStack>
              )}
              <VStack gap={2}>
                <Heading level={4}>Payment Receipts (Bill of Supply)</Heading>
                {history.length === 0 ? (
                  <EmptyState title="No receipts yet" description="Approved renewals appear here." icon={<Icon icon={ShieldCheck} size="lg" />} />
                ) : (
                  <Table<HistoryRow> data={history as HistoryRow[]} columns={historyCols} idKey="id" hasHover />
                )}
              </VStack>
            </VStack>
          )}

          {route === 'owner-devices' && (
            <VStack gap={5}>
              <HStack justify="between" vAlign="center">
                <VStack gap={0.5}>
                  <Heading level={4}>Master Station (1 Active / Outlet)</Heading>
                  <Text size="sm" color="secondary">Secondary PCs, Captain Apps & KDS connect through the Master Station over LAN.</Text>
                </VStack>
                <Button
                  label={activeMaster ? 'Transfer Master Station' : 'Generate Sync Code'}
                  variant="primary"
                  icon={<Icon icon={QrCode} size="sm" />}
                  isDisabled={!readyForSync}
                  onClick={() => {
                    setCreatedSync(null);
                    setShowSyncModal(true);
                  }}
                />
              </HStack>
              {!readyForSync && renderReadinessCard()}
              {devices.length === 0 ? (
                <EmptyState title="No Master Station paired" description="Generate a Sync Code and enter it on Rasava Orbit." icon={<Icon icon={MonitorSmartphone} size="lg" />} />
              ) : (
                <Table<DeviceRow> data={devices as DeviceRow[]} columns={deviceCols} idKey="id" hasHover />
              )}
              <VStack gap={2}>
                <Heading level={4}>Sync Code History</Heading>
                {syncCodes.length === 0 ? (
                  <EmptyState title="No Sync Codes yet" description="Codes expire automatically after 15 minutes." icon={<Icon icon={KeyRound} size="lg" />} />
                ) : (
                  <Table<SyncRow> data={syncCodes as SyncRow[]} columns={syncCols} idKey="id" hasHover />
                )}
              </VStack>
            </VStack>
          )}

          {route === 'owner-menu' && <MenuPanel api={api} outletId={selectedOutlet.id} />}
          {route === 'owner-floorplan' && <FloorplanPanel api={api} outletId={selectedOutlet.id} />}
          {route === 'owner-staff' && <StaffPanel api={api} outletId={selectedOutlet.id} />}
          {route === 'owner-billing' && <BillingSettingsPanel api={api} outletId={selectedOutlet.id} />}

          {route === 'owner-settings' && (
            <Section maxWidth={720} padding={0}>
              <VStack gap={4}>
                <Card padding={4}>
                  <VStack gap={2}>
                    <HStack gap={2} vAlign="center">
                      <Icon icon={Lock} size="sm" color="secondary" />
                      <Heading level={5}>Locked Compliance Fields (Support / Admin Only)</Heading>
                    </HStack>
                    <MetadataList columns="multi">
                      <MetadataListItem label="Legal Name">{selectedOutlet.legal_name}</MetadataListItem>
                      <MetadataListItem label="GSTIN">{selectedOutlet.gstin || 'Not set'}</MetadataListItem>
                      <MetadataListItem label="Outlet Code">{selectedOutlet.outlet_code}</MetadataListItem>
                    </MetadataList>
                    <Text size="sm" color="secondary">
                      Matching Petpooja compliance controls, Legal Name and established GSTIN can only be updated by Rasava Support after verification.
                    </Text>
                  </VStack>
                </Card>

                <Card padding={5}>
                  <form onSubmit={handleSaveProfile}>
                    <FormLayout>
                      <VStack gap={3}>
                        <Heading level={4}>Operational Profile</Heading>
                        <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                          <TextInput label="Trade Name" isRequired value={editTrade} onChange={setEditTrade} />
                          <TextInput label="Phone" isRequired value={editPhone} onChange={setEditPhone} />
                          <TextInput label="FSSAI (14 digits)" isOptional value={editFssai} onChange={setEditFssai} />
                          <NumberInput label="Day Cutoff Hour (AM IST)" value={editCutoff} onChange={(v) => setEditCutoff(v ?? 4)} min={0} max={12} />
                        </Grid>
                        <TextInput label="Address" isRequired value={editAddress} onChange={setEditAddress} />
                        <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                          <TextInput label="City" isRequired value={editCity} onChange={setEditCity} />
                          <TextInput label="State" isRequired value={editState} onChange={setEditState} />
                          <TextInput label="Pincode" isRequired value={editPincode} onChange={setEditPincode} />
                        </Grid>
                        <HStack justify="end">
                          <Button type="submit" label="Save Profile" variant="primary" isLoading={editBusy} />
                        </HStack>
                      </VStack>
                    </FormLayout>
                  </form>
                </Card>
              </VStack>
            </Section>
          )}
        </LayoutContent>
      }
    />

      {/* Add Outlet Modal */}
      <Dialog isOpen={showAddOutlet} onOpenChange={setShowAddOutlet} width={520} purpose="form">
        <form onSubmit={handleAddOutlet}>
          <FormLayout>
            <VStack gap={3}>
              <DialogHeader title="Add New Outlet" subtitle="Starts Pending Activation (no free trial)." onOpenChange={setShowAddOutlet} />
              <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput label="Trade Name" isRequired value={newName} onChange={setNewName} />
                <TextInput label="Legal Name" isRequired value={newLegal} onChange={setNewLegal} />
                <TextInput label="GSTIN" isOptional value={newGstin} onChange={(v) => { const c = v.toUpperCase(); setNewGstin(c); if (INDIA_GST_STATES[c.slice(0, 2)]) setNewState(INDIA_GST_STATES[c.slice(0, 2)]); }} />
                <TextInput label="Phone" isRequired value={newPhone} onChange={setNewPhone} />
              </Grid>
              <TextInput label="Address" isRequired value={newAddress} onChange={setNewAddress} />
              <Grid columns={{ minWidth: 140, max: 3, repeat: 'fit' }} gap={3}>
                <TextInput label="City" isRequired value={newCity} onChange={setNewCity} />
                <TextInput label="State" isRequired value={newState} onChange={setNewState} />
                <TextInput label="Pincode" isRequired value={newPin} onChange={setNewPin} />
              </Grid>
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setShowAddOutlet(false)} />
                <Button type="submit" label="Create Outlet" variant="primary" isLoading={modalBusy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      {/* Generate Sync Code Modal */}
      <Dialog isOpen={showSyncModal} onOpenChange={setShowSyncModal} width={460} purpose="form">
        <VStack gap={4}>
          <DialogHeader
            title={activeMaster ? 'Transfer Master Station' : 'Generate Sync Code'}
            subtitle="Server assigns role MASTER_PC and a unique device reference ID."
            onOpenChange={setShowSyncModal}
          />
          {!createdSync ? (
            <form onSubmit={handleGenerateSync}>
              <FormLayout>
                <VStack gap={3}>
                  {activeMaster && (
                    <Banner status="warning" title={`Replaces ${activeMaster.device_code}`} description="The old PC stays active until this transfer code is redeemed." />
                  )}
                  <TextInput label="Terminal Name" isRequired value={terminalName} onChange={setTerminalName} />
                  <HStack justify="end" gap={2}>
                    <Button label="Cancel" variant="secondary" onClick={() => setShowSyncModal(false)} />
                    <Button type="submit" label="Generate Code" variant="primary" isLoading={modalBusy} />
                  </HStack>
                </VStack>
              </FormLayout>
            </form>
          ) : (
            <VStack gap={3} hAlign="center">
              <CodeBlock title="Sync Code (shown once)" code={createdSync.code} hasLanguageLabel={false} hasCopyButton width="100%" />
              <Text size="sm" color="secondary">Assigned: <strong>{createdSync.device_name}</strong> ({createdSync.device_code})</Text>
              <Card padding={3}><QRCodeSVG value={createdSync.qr_payload} size={136} /></Card>
              <Button label="Done" variant="primary" width="100%" onClick={() => setShowSyncModal(false)} />
            </VStack>
          )}
        </VStack>
      </Dialog>

      {/* Submit Payment Request Modal */}
      <Dialog isOpen={showPayReq} onOpenChange={setShowPayReq} width={440} purpose="form">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setModalBusy(true);
            try {
              await api.request(`/api/v1/outlets/${selectedOutlet.id}/payment-requests`, {
                method: 'POST',
                body: JSON.stringify({ plan_code: reqPlanCode, payment_mode: reqMode, payment_reference: reqRef.trim(), notes: reqNotes.trim() || undefined }),
              });
              setShowPayReq(false);
              setReqRef('');
              setReqNotes('');
              await loadOutlet(selectedOutlet.id);
              toast({ type: 'info', body: 'Payment request submitted for approval.' });
            } catch (err) {
              toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Submission failed' });
            } finally {
              setModalBusy(false);
            }
          }}
        >
          <FormLayout>
            <VStack gap={3}>
              <DialogHeader title="Submit Payment / UTR" onOpenChange={setShowPayReq} />
              <Selector label="Plan" options={plans.map((p) => ({ value: p.code, label: `${p.name} — ${formatINR(p.price_minor)}` }))} value={reqPlanCode} onChange={(v) => v && setReqPlanCode(v)} />
              <Selector label="Payment Mode" options={PAY_MODE_OPTIONS} value={reqMode} onChange={(v) => v && setReqMode(v)} />
              <TextInput label="UTR / Reference" isRequired value={reqRef} onChange={(v) => setReqRef(v.toUpperCase())} />
              <TextInput label="Notes" isOptional value={reqNotes} onChange={setReqNotes} />
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setShowPayReq(false)} />
                <Button type="submit" label="Submit" variant="primary" isLoading={modalBusy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      <ReceiptDialog receipt={openReceipt} onClose={() => setOpenReceipt(null)} />
    </>
  );
}
