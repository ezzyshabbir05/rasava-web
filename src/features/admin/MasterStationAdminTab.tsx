import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Section } from '@astryxdesign/core/Section';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { KeyRound } from 'lucide-react';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  StationEventBadge,
  StationStatusBadge,
  formatISTDateTime,
  normalizePairingCode,
  type MasterStationDto,
  type MasterStationEventDto,
  type PairingAttemptDto,
  type PairingLookupResponse,
} from '../../lib/index.ts';

type AttemptRow = PairingAttemptDto & Record<string, unknown>;

export function MasterStationAdminTab({
  masterStation,
  stationEvents,
  allowsPosAccess,
  linkCode,
  setLinkCode,
  lookup,
  setLookup,
  busy,
  onLookup,
  onApprove,
  onRevoke,
  attempts,
  pagedAttemptRows,
  attemptColumns,
  safeAttemptPage,
  pageSize,
  onAttemptPageChange,
}: {
  masterStation: MasterStationDto | null;
  stationEvents: MasterStationEventDto[];
  allowsPosAccess: boolean;
  linkCode: string;
  setLinkCode: (v: string) => void;
  lookup: PairingLookupResponse | null;
  setLookup: (v: PairingLookupResponse | null) => void;
  busy: boolean;
  onLookup: () => Promise<void>;
  onApprove: () => Promise<void>;
  onRevoke: () => Promise<void>;
  attempts: PairingAttemptDto[];
  pagedAttemptRows: AttemptRow[];
  attemptColumns: TableColumn<AttemptRow>[];
  safeAttemptPage: number;
  pageSize: number;
  onAttemptPageChange: (page: number) => void;
}) {
  const stationActive = masterStation?.status === 'ACTIVE';

  return (
    <VStack gap={4}>
      <Section variant="section" padding={4}>
        <VStack gap={3}>
          <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center">
                <Heading level={5}>
                  {masterStation?.display_name || 'Main Billing Counter'}
                </Heading>
                <Badge label={masterStation?.station_code || '—'} variant="neutral" />
                <StationStatusBadge status={masterStation?.status || 'UNPAIRED'} />
              </HStack>
              <Text size="sm" color="secondary">
                {masterStation?.hostname || 'Not linked yet'}
                {masterStation?.last_ip ? ` · ${masterStation.last_ip}` : ''}
              </Text>
            </VStack>
            {stationActive && (
              <Button
                label="Revoke Station"
                size="sm"
                variant="destructive"
                clickAction={onRevoke}
              />
            )}
          </HStack>
          <Divider />
          <VStack gap={2}>
            <Text weight="semibold" size="sm">Approve Billing PC (RFC 8628)</Text>
            <HStack gap={2} vAlign="end" wrap="wrap">
              <TextInput
                label="6-Char Link Code"
                value={linkCode}
                onChange={(v) => setLinkCode(normalizePairingCode(v))}
                placeholder="K7M-4PX"
                startIcon={KeyRound}
              />
              <Button
                label="Look Up PC"
                size="sm"
                variant="secondary"
                isDisabled={!allowsPosAccess || linkCode.replace(/[^A-Z0-9]/g, '').length !== 6}
                clickAction={onLookup}
              />
            </HStack>
            {lookup && (
              <Card variant="muted" padding={3}>
                <VStack gap={2}>
                  {lookup.is_same_hardware && (
                    <Banner
                      status="success"
                      title="Same PC Detected"
                      description={`Reconnects ${masterStation?.station_code} with the same permanent ID.`}
                    />
                  )}
                  <MetadataList columns="multi">
                    <MetadataListItem label="Hostname">{lookup.hostname || '—'}</MetadataListItem>
                    <MetadataListItem label="OS">{lookup.os_info || '—'}</MetadataListItem>
                    <MetadataListItem label="IP">{lookup.ip_address || '—'}</MetadataListItem>
                  </MetadataList>
                  <HStack justify="end" gap={2}>
                    <Button label="Cancel" size="sm" variant="ghost" onClick={() => setLookup(null)} />
                    <Button
                      label={stationActive ? 'Approve & Replace' : 'Approve & Link'}
                      size="sm"
                      variant="primary"
                      isLoading={busy}
                      clickAction={onApprove}
                    />
                  </HStack>
                </VStack>
              </Card>
            )}
          </VStack>
        </VStack>
      </Section>

      <VStack gap={2}>
        <HStack gap={2} vAlign="center">
          <Heading level={5}>Station Lifecycle History</Heading>
          <Badge label={String(stationEvents.length)} variant="neutral" />
        </HStack>
        {stationEvents.length === 0 ? (
          <Text color="secondary" size="sm">No connection events yet.</Text>
        ) : (
          <Section variant="section" padding={0}>
            <Table<MasterStationEventDto>
              data={stationEvents}
              idKey="id"
              hasHover
              columns={[
                { key: 'created_at', header: 'Time (IST)', width: pixel(155), renderCell: (ev) => <Text size="sm">{formatISTDateTime(ev.created_at)}</Text> },
                { key: 'event_type', header: 'Event', width: pixel(135), renderCell: (ev) => <StationEventBadge eventType={ev.event_type} /> },
                { key: 'hostname', header: 'Host', width: proportional(1, { minWidth: 120 }), renderCell: (ev) => <Text size="sm">{ev.hostname || '—'}</Text> },
                { key: 'reason', header: 'Notes', width: proportional(1.2, { minWidth: 120 }), renderCell: (ev) => <Text size="sm" color="secondary">{ev.reason || ev.actor_role || '—'}</Text> },
              ]}
            />
          </Section>
        )}
      </VStack>

      <VStack gap={2}>
        <Heading level={5}>Recent Pairing Attempts</Heading>
        {attempts.length === 0 ? (
          <Text color="secondary" size="sm">No pairing attempts logged yet.</Text>
        ) : (
          <Section variant="section" padding={0}>
            <Table<AttemptRow> data={pagedAttemptRows} columns={attemptColumns} idKey="id" hasHover />
            <TablePagination
              page={safeAttemptPage}
              pageSize={pageSize}
              totalItems={attempts.length}
              onPageChange={onAttemptPageChange}
            />
          </Section>
        )}
      </VStack>
    </VStack>
  );
}
