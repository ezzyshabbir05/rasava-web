import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Lock,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { ReceiptDialog } from '../../components/ReceiptDialog.tsx';
import { WorkspaceHeader } from '../../components/WorkspaceHeader.tsx';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { KpiCard } from '../../components/ui/KpiCard.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  LicenseBadge,
  formatISTDate,
  type LicenseSummary,
  type LicenseTransactionDto,
  type MasterStationDetailResponse,
  type OutletDto,
  type OutletReadiness,
  type RasavaApiClient,
  type ReceiptDto,
} from '../../lib/index.ts';
import { routeTitle, type OwnerRouteId } from '../../lib/navigation.ts';
import { BillingPage } from './BillingPage.tsx';
import { BillingSettingsPanel } from './BillingSettingsPanel.tsx';
import { FloorplanPanel } from './FloorplanPanel.tsx';
import { MasterStationPage } from './MasterStationPage.tsx';
import { MenuPanel } from './MenuPanel.tsx';
import { ReportsPage } from './ReportsPage.tsx';
import { StaffPanel } from './StaffPanel.tsx';

export function OwnerWorkspace({
  api,
  route,
  onNavigate,
  outlets,
  selectedOutlet,
  onOutletsReload,
  showAddOutlet,
  setShowAddOutlet,
  showLinkModal,
  setShowLinkModal,
}: {
  api: RasavaApiClient;
  route: OwnerRouteId;
  onNavigate: (next: OwnerRouteId) => void;
  outlets: OutletDto[];
  selectedOutlet: OutletDto | null;
  onOutletsReload: () => Promise<void>;
  showAddOutlet: boolean;
  setShowAddOutlet: (open: boolean) => void;
  showLinkModal: boolean;
  setShowLinkModal: (open: boolean) => void;
}) {
  const toast = useToast();
  const [license, setLicense] = useState<LicenseSummary | null>(null);
  const [history, setHistory] = useState<LicenseTransactionDto[]>([]);
  const [stationDetail, setStationDetail] = useState<MasterStationDetailResponse | null>(null);
  const [readiness, setReadiness] = useState<OutletReadiness | null>(null);
  const [openReceipt, setOpenReceipt] = useState<ReceiptDto | null>(null);

  // Outlet profile edit (Trade/Address/Phone — Legal Name & existing GSTIN are Admin-only)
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

  const loadOutlet = useCallback(async (oid: string) => {
    try {
      const [licRes, stRes, rdRes] = await Promise.all([
        api.request<{ license: LicenseSummary; history: LicenseTransactionDto[] }>(`/api/v1/outlets/${oid}/license`),
        api.request<MasterStationDetailResponse>(`/api/v1/outlets/${oid}/master-station`),
        api.request<OutletReadiness>(`/api/v1/outlets/${oid}/readiness`),
      ]);
      setLicense(licRes.license);
      setHistory(licRes.history);
      setStationDetail(stRes);
      setReadiness(rdRes);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load outlet' });
    }
  }, [api, toast]);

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

  const station = stationDetail?.station ?? null;
  const activeLic = license ?? selectedOutlet?.license ?? null;
  const activeReadiness = readiness ?? selectedOutlet?.readiness ?? null;
  const readyForPairing = Boolean(activeReadiness?.ready_for_pairing);

  async function handleAddOutlet() {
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
          : 'Contact Rasava Admin to activate POS billing.',
        cta: 'Billing',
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
            : 'Optional before linking — can also be added right after.',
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
          <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
            <VStack gap={0.5}>
              <Heading level={5}>POS Setup Checklist</Heading>
              <Text size="sm" color="secondary">
                {readyForPairing
                  ? 'All required steps are complete. You can link your Master Billing PC.'
                  : 'Complete the required steps below before linking your Master Billing PC.'}
              </Text>
            </VStack>
            <Token
              label={readyForPairing ? 'Ready to Link' : 'Setup Required'}
              color={readyForPairing ? 'green' : 'yellow'}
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
                <Button
                  label="Refresh"
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={RefreshCw} size="sm" />}
                  clickAction={() => loadOutlet(selectedOutlet.id)}
                />
              </HStack>
            }
          />
        }
        content={
          <LayoutContent padding={5}>
            {route === 'owner-overview' && (
              <VStack gap={5}>
                <Grid columns={{ minWidth: 200, max: 4, repeat: 'fit' }} gap={4}>
                  <KpiCard
                    label="License Status"
                    valueNode={<LicenseBadge status={activeLic.status} />}
                    caption={activeLic.plan_name || 'No active plan'}
                    icon={ShieldCheck}
                  />
                  <KpiCard
                    label="Valid Until (IST)"
                    value={formatISTDate(activeLic.valid_until)}
                    caption={activeLic.allows_pos_access ? `${activeLic.days_remaining}d left` : 'Activation required'}
                    icon={CalendarClock}
                  />
                  <KpiCard
                    label="Master Station"
                    value={station?.station_code || selectedOutlet.master_station_code}
                    caption={
                      station?.status === 'ACTIVE'
                        ? station.hostname || station.display_name
                        : 'Open Master Station to link'
                    }
                    icon={MonitorSmartphone}
                  />
                  <KpiCard
                    label="Total Outlets"
                    value={String(outlets.length)}
                    caption="Local LAN devices unlimited"
                    icon={Store}
                  />
                </Grid>
                {!activeLic.allows_pos_access && (
                  <Banner
                    status="warning"
                    title="License Required to Activate POS"
                    description="Licenses are managed and activated directly by Rasava Admin. Please contact support to activate or renew this outlet."
                  />
                )}
                {(!readyForPairing || station?.status !== 'ACTIVE') && renderReadinessCard()}
              </VStack>
            )}

            {route === 'owner-reports' && <ReportsPage api={api} outletId={selectedOutlet.id} />}
            {route === 'owner-license' && (
              <BillingPage
                outlet={selectedOutlet}
                license={activeLic}
                history={history}
                onOpenReceipt={async (txId) => setOpenReceipt(await api.request<ReceiptDto>(`/api/v1/receipts/${txId}`))}
              />
            )}

            {route === 'owner-devices' && (
              <MasterStationPage
                api={api}
                outlet={selectedOutlet}
                detail={stationDetail}
                readyForPairing={readyForPairing}
                readinessNode={renderReadinessCard()}
                linkDialogOpen={showLinkModal}
                setLinkDialogOpen={setShowLinkModal}
                onReload={async () => {
                  await Promise.all([loadOutlet(selectedOutlet.id), onOutletsReload()]);
                }}
              />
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
                        Legal Name and established GSTIN can only be updated by Rasava Support after verification.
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
      <FormDialog
        isOpen={showAddOutlet}
        onClose={() => setShowAddOutlet(false)}
        title="Add New Outlet"
        subtitle="Starts Pending Activation (no free trial)."
        width={520}
        submitLabel="Create Outlet"
        isSubmitting={modalBusy}
        onSubmit={() => void handleAddOutlet()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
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
          </VStack>
        </FormLayout>
      </FormDialog>

      <ReceiptDialog receipt={openReceipt} onClose={() => setOpenReceipt(null)} />
    </>
  );
}
