import { useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Section } from '@astryxdesign/core/Section';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  CheckCircle2,
  Edit3,
  KeyRound,
  MonitorSmartphone,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  ApiError,
  StationEventBadge,
  StationStatusBadge,
  formatISTDateTime,
  normalizePairingCode,
  type MasterStationDetailResponse,
  type MasterStationEventDto,
  type OutletDto,
  type PairingApprovalResponse,
  type PairingLookupResponse,
  type RasavaApiClient,
} from '../../lib/index.ts';

export function MasterStationPage({
  api,
  outlet,
  detail,
  readyForPairing,
  readinessNode,
  linkDialogOpen,
  setLinkDialogOpen,
  onReload,
}: {
  api: RasavaApiClient;
  outlet: OutletDto;
  detail: MasterStationDetailResponse | null;
  readyForPairing: boolean;
  readinessNode: React.ReactNode;
  linkDialogOpen: boolean;
  setLinkDialogOpen: (open: boolean) => void;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const station = detail?.station ?? null;
  const events = detail?.events ?? [];
  const isActive = station?.status === 'ACTIVE';

  // History pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Link / Approve dialog (RFC 8628)
  const [codeInput, setCodeInput] = useState('');
  const [lookup, setLookup] = useState<PairingLookupResponse | null>(null);
  const [counterName, setCounterName] = useState('');
  const [linkErr, setLinkErr] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);

  // Rename dialog
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameBusy, setRenameBusy] = useState(false);

  // Revoke confirmation dialog
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);

  function closeLinkDialog() {
    setLinkDialogOpen(false);
    setCodeInput('');
    setLookup(null);
    setCounterName('');
    setLinkErr(null);
  }

  async function handleLookup() {
    setLinkErr(null);
    setLinkBusy(true);
    try {
      const res = await api.request<PairingLookupResponse>('/api/v1/pairing-requests/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: codeInput, outlet_id: outlet.id }),
      });
      setLookup(res);
      setCounterName(station?.display_name || 'Main Billing Counter');
    } catch (e) {
      setLinkErr(e instanceof ApiError ? e.message : 'Could not find pairing code.');
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleApprove() {
    if (!lookup) return;
    setLinkErr(null);
    setLinkBusy(true);
    try {
      const res = await api.request<PairingApprovalResponse>('/api/v1/pairing-requests/approve', {
        method: 'POST',
        body: JSON.stringify({
          code: codeInput,
          outlet_id: outlet.id,
          display_name: counterName.trim() || undefined,
          replace_existing: isActive,
        }),
      });
      toast({
        type: 'info',
        body: res.is_same_hardware
          ? `Approved reconnect for ${res.station_code} (same PC).`
          : `Approved linking for ${res.station_code}. Billing PC will connect within seconds.`,
      });
      closeLinkDialog();
      await onReload();
    } catch (e) {
      setLinkErr(e instanceof ApiError ? e.message : 'Could not approve linking.');
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleReject() {
    if (!lookup) return;
    setLinkBusy(true);
    try {
      await api.request('/api/v1/pairing-requests/reject', {
        method: 'POST',
        body: JSON.stringify({ code: codeInput, reason: 'Rejected from Owner Dashboard' }),
      });
      toast({ type: 'info', body: 'Pairing request rejected.' });
      closeLinkDialog();
    } catch (e) {
      setLinkErr(e instanceof ApiError ? e.message : 'Could not reject request.');
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleRename() {
    setRenameBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outlet.id}/master-station`, {
        method: 'PATCH',
        body: JSON.stringify({ display_name: renameValue.trim() }),
      });
      setRenameOpen(false);
      await onReload();
      toast({ type: 'info', body: 'Counter name updated.' });
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Rename failed.' });
    } finally {
      setRenameBusy(false);
    }
  }

  async function handleRevoke() {
    setRevokeBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outlet.id}/master-station/revoke`, { method: 'POST' });
      setRevokeOpen(false);
      await onReload();
      toast({
        type: 'info',
        body: `${station?.station_code || 'Master Station'} revoked. Re-linking will keep the same Station ID.`,
      });
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Revoke failed.' });
    } finally {
      setRevokeBusy(false);
    }
  }

  const safePage = Math.min(page, Math.max(1, Math.ceil(events.length / pageSize)));
  const pagedEvents = useMemo(
    () => paginateData(events, safePage, pageSize),
    [events, safePage, pageSize],
  );

  const eventColumns: TableColumn<MasterStationEventDto>[] = [
    {
      key: 'created_at',
      header: 'Time (IST)',
      width: pixel(165),
      renderCell: (ev) => <Text size="sm">{formatISTDateTime(ev.created_at)}</Text>,
    },
    {
      key: 'event_type',
      header: 'Event',
      width: pixel(140),
      renderCell: (ev) => <StationEventBadge eventType={ev.event_type} />,
    },
    {
      key: 'hostname',
      header: 'PC / Host',
      width: proportional(1.2, { minWidth: 140 }),
      renderCell: (ev) => <Text size="sm">{ev.hostname || '—'}</Text>,
    },
    {
      key: 'ip_address',
      header: 'IP Address',
      width: pixel(135),
      renderCell: (ev) => (
        <Text type="code" size="sm" color="secondary">
          {ev.ip_address || '—'}
        </Text>
      ),
    },
    {
      key: 'reason',
      header: 'Notes',
      width: proportional(1.5, { minWidth: 160 }),
      renderCell: (ev) => (
        <Text size="sm" color="secondary">
          {ev.reason || ev.actor_role || '—'}
        </Text>
      ),
    },
  ];

  return (
    <VStack gap={5}>
      {/* Single Master Station Hero Card */}
      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="start" wrap="wrap" gap={4} width="100%">
            <VStack gap={1}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={3}>{station?.display_name || 'Main Billing Counter'}</Heading>
                <StationStatusBadge status={station?.status || outlet.master_station_status} />
                <Badge label={station?.station_code || outlet.master_station_code} variant="neutral" />
              </HStack>
              <Text size="sm" color="secondary">
                Permanent outlet Station ID — stays the same even if this PC is revoked and re-linked.
              </Text>
            </VStack>

            <HStack gap={2} wrap="wrap">
              {station && (
                <Button
                  label="Rename"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={Edit3} size="sm" />}
                  onClick={() => {
                    setRenameValue(station.display_name);
                    setRenameOpen(true);
                  }}
                />
              )}
              {isActive && (
                <Button
                  label="Revoke"
                  size="sm"
                  variant="destructive"
                  icon={<Icon icon={ShieldAlert} size="sm" />}
                  onClick={() => setRevokeOpen(true)}
                />
              )}
              <Button
                label={isActive ? 'Replace Billing PC' : 'Link Billing PC'}
                size="sm"
                variant="primary"
                icon={<Icon icon={KeyRound} size="sm" />}
                isDisabled={!readyForPairing}
                onClick={() => {
                  setLookup(null);
                  setLinkErr(null);
                  setCodeInput('');
                  setLinkDialogOpen(true);
                }}
              />
            </HStack>
          </HStack>

          <Divider />

          {isActive && station ? (
            <MetadataList columns="multi">
              <MetadataListItem label="Station ID">
                <Text type="code" size="sm">{station.station_code}</Text>
              </MetadataListItem>
              <MetadataListItem label="PC Hostname">{station.hostname || '—'}</MetadataListItem>
              <MetadataListItem label="Operating System">{station.os_info || '—'}</MetadataListItem>
              <MetadataListItem label="App Version">{station.app_version || '—'}</MetadataListItem>
              <MetadataListItem label="Last Seen (IST)">
                {formatISTDateTime(station.last_seen_at || station.paired_at)}
              </MetadataListItem>
              <MetadataListItem label="Last IP">
                <Text type="code" size="sm">{station.last_ip || '—'}</Text>
              </MetadataListItem>
              <MetadataListItem label="Linked At (IST)">
                {formatISTDateTime(station.paired_at)}
              </MetadataListItem>
            </MetadataList>
          ) : (
            <VStack gap={3}>
              <Text size="sm" color="secondary">
                {station?.status === 'REVOKED'
                  ? `Access was revoked${station.revoked_reason ? `: ${station.revoked_reason}` : ''}. Open Rasava Orbit on the billing PC to get a new 6-character code and reconnect as ${station.station_code}.`
                  : `No billing PC is currently linked to ${outlet.trade_name}.`}
              </Text>
              <HStack gap={4} wrap="wrap">
                <HStack gap={1.5} vAlign="center">
                  <Badge label="1" variant="neutral" />
                  <Text size="sm">Open Rasava Orbit on the billing PC</Text>
                </HStack>
                <HStack gap={1.5} vAlign="center">
                  <Badge label="2" variant="neutral" />
                  <Text size="sm">Copy the 6-character link code shown on screen</Text>
                </HStack>
                <HStack gap={1.5} vAlign="center">
                  <Badge label="3" variant="neutral" />
                  <Text size="sm">Approve to link instantly</Text>
                </HStack>
              </HStack>
            </VStack>
          )}
        </VStack>
      </Card>

      {!readyForPairing && readinessNode}

      {/* Strict Local-Only Boundary Notice */}
      <Banner
        status="info"
        title="Secondary devices are managed locally on your shop Wi-Fi"
        description="Secondary billing counters, Captain ordering apps, and Kitchen Displays (KDS) connect directly to this Master Station over LAN. Rasava Cloud does not track, access, or limit them — manage them inside Rasava Orbit → Settings → Local Network."
      />

      {/* Connection History Table */}
      <VStack gap={3}>
        <HStack gap={2} vAlign="center">
          <Heading level={4}>Connection History</Heading>
          <Badge label={String(events.length)} variant="neutral" />
        </HStack>
        {events.length === 0 ? (
          <EmptyState
            title="No connection events yet"
            description="Links, replacements, renames, unlinks, and revocations appear here."
            icon={<Icon icon={MonitorSmartphone} size="lg" />}
          />
        ) : (
          <Section variant="section" padding={0}>
            <Table<MasterStationEventDto>
              data={pagedEvents}
              columns={eventColumns}
              idKey="id"
              hasHover
            />
            <TablePagination
              page={safePage}
              pageSize={pageSize}
              totalItems={events.length}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </Section>
        )}
      </VStack>

      {/* Link / Approve Billing PC Modal (RFC 8628) */}
      <FormDialog
        isOpen={linkDialogOpen}
        onClose={closeLinkDialog}
        title={isActive ? 'Replace Billing PC' : 'Link Billing PC'}
        subtitle="Enter the 6-character code shown on Rasava Orbit."
        width={480}
        errorTitle="Verification Failed"
        errorMessage={linkErr}
        onDismissError={() => setLinkErr(null)}
        submitLabel={lookup ? (isActive ? 'Approve & Replace' : 'Approve & Link') : 'Look Up PC'}
        isSubmitting={linkBusy}
        isSubmitDisabled={!lookup && codeInput.replace(/[^A-Z0-9]/g, '').length !== 6}
        onSubmit={() => void (lookup ? handleApprove() : handleLookup())}
        footer={
          lookup ? (
            <HStack justify="between" width="100%" gap={2}>
              <Button label="Reject" variant="ghost" isDisabled={linkBusy} onClick={() => void handleReject()} />
              <HStack gap={2}>
                <Button label="Back" variant="secondary" onClick={() => setLookup(null)} />
                <Button
                  label={isActive ? 'Approve & Replace' : 'Approve & Link'}
                  variant="primary"
                  isLoading={linkBusy}
                  onClick={() => void handleApprove()}
                />
              </HStack>
            </HStack>
          ) : undefined
        }
      >
        {!lookup ? (
          <FormLayout>
            <VStack gap={3} width="100%">
              <TextInput
                label="6-Character Link Code"
                placeholder="K7M-4PX"
                value={codeInput}
                onChange={(v) => setCodeInput(normalizePairingCode(v))}
                startIcon={KeyRound}
                size="lg"
                isRequired
              />
              <Text type="supporting" size="xsm" color="secondary">
                Enter the 6-character code displayed on Rasava Orbit under Link this billing PC.
              </Text>
            </VStack>
          </FormLayout>
        ) : (
          <VStack gap={3} width="100%">
            {lookup.is_same_hardware ? (
              <Banner
                status="success"
                title="Same PC Detected"
                description={`Reconnecting your previous billing PC. Permanent Station ID ${station?.station_code || outlet.master_station_code} stays unchanged.`}
              />
            ) : (
              <Banner
                status={isActive ? 'warning' : 'info'}
                title={isActive ? 'Different PC — Will Replace Active Station' : 'New Billing PC Ready'}
                description={
                  isActive
                    ? `Links this computer as ${station?.station_code || outlet.master_station_code} and signs out ${lookup.current_hostname || 'the previous PC'} immediately.`
                    : `Will link this computer as ${station?.station_code || outlet.master_station_code}.`
                }
              />
            )}
            <Card variant="muted" padding={4} width="100%">
              <MetadataList columns="single">
                <MetadataListItem label="PC Hostname">{lookup.hostname || 'Unknown PC'}</MetadataListItem>
                <MetadataListItem label="Operating System">{lookup.os_info || '—'}</MetadataListItem>
                <MetadataListItem label="IP Address">
                  <Text type="code" size="sm">{lookup.ip_address || '—'}</Text>
                </MetadataListItem>
                <MetadataListItem label="App Version">{lookup.app_version || '—'}</MetadataListItem>
                <MetadataListItem label="Station ID">
                  <Text type="code" size="sm">{station?.station_code || outlet.master_station_code}</Text>
                </MetadataListItem>
              </MetadataList>
            </Card>
            <FormLayout>
              <TextInput
                label="Counter Display Name"
                value={counterName}
                onChange={setCounterName}
                placeholder="Main Billing Counter"
              />
            </FormLayout>
            <HStack gap={1.5} vAlign="center">
              <Icon icon={lookup.is_same_hardware ? CheckCircle2 : Wifi} size="sm" color="secondary" />
              <Text type="supporting" size="xsm" color="secondary">
                Code expires at {formatISTDateTime(lookup.expires_at)}
              </Text>
            </HStack>
          </VStack>
        )}
      </FormDialog>

      {/* Rename Counter Dialog */}
      <FormDialog
        isOpen={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename Master Station"
        subtitle={`Permanent Station ID ${station?.station_code || ''} never changes.`}
        width={420}
        submitLabel="Save Name"
        isSubmitting={renameBusy}
        isSubmitDisabled={renameValue.trim().length < 2}
        onSubmit={() => void handleRename()}
      >
        <FormLayout>
          <TextInput
            label="Counter Name"
            isRequired
            value={renameValue}
            onChange={setRenameValue}
            placeholder="Main Billing Counter"
          />
        </FormLayout>
      </FormDialog>

      {/* Revoke Confirmation Dialog */}
      <FormDialog
        isOpen={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        title={`Revoke ${station?.station_code || 'Master Station'}?`}
        subtitle="Signs out the active billing PC immediately."
        width={440}
        submitLabel="Revoke Access"
        submitVariant="destructive"
        isSubmitting={revokeBusy}
        onSubmit={() => void handleRevoke()}
      >
        <Text size="sm" color="secondary">
          Your order history and permanent Station ID ({station?.station_code}) remain intact. When you re-link the same PC later, Rasava Cloud recognizes it automatically.
        </Text>
      </FormDialog>
    </VStack>
  );
}
