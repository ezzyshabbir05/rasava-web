import { useCallback, useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { CloudTopBar } from '../../components/CloudTopBar.tsx';
import {
  ApiError,
  normalizePairingCode,
  type OutletDto,
  type PairingApprovalResponse,
  type PairingLookupResponse,
  type RasavaApiClient,
} from '../../lib/index.ts';

/**
 * Deep-link approval page for linking a billing PC
 * (`https://app.rasava.in/#/link?code=K7M-4PX`).
 */
export function LinkStationPage({
  api,
  outlets,
  initialCode,
  onApproved,
  onCancel,
}: {
  api: RasavaApiClient;
  outlets: OutletDto[];
  initialCode: string;
  onApproved: (outletId: string) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [code, setCode] = useState(() => normalizePairingCode(initialCode));
  const [outletId, setOutletId] = useState<string>(() => outlets[0]?.id ?? '');
  const [lookup, setLookup] = useState<PairingLookupResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<PairingApprovalResponse | null>(null);

  useEffect(() => {
    if (!outletId && outlets.length > 0) setOutletId(outlets[0].id);
  }, [outlets, outletId]);

  const runLookup = useCallback(
    async (targetCode: string, targetOutletId: string) => {
      if (targetCode.replace(/[^A-Z0-9]/g, '').length !== 6) return;
      setError(null);
      setBusy(true);
      try {
        const res = await api.request<PairingLookupResponse>('/api/v1/pairing-requests/lookup', {
          method: 'POST',
          body: JSON.stringify({ code: targetCode, outlet_id: targetOutletId || undefined }),
        });
        setLookup(res);
      } catch (e) {
        setLookup(null);
        setError(e instanceof ApiError ? e.message : 'Could not verify code.');
      } finally {
        setBusy(false);
      }
    },
    [api],
  );

  useEffect(() => {
    if (initialCode && outletId && !lookup && !done) {
      void runLookup(normalizePairingCode(initialCode), outletId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletId]);

  const selectedOutlet = outlets.find((o) => o.id === outletId) ?? null;
  const readiness = selectedOutlet?.readiness ?? null;
  const readyForPairing = readiness ? readiness.ready_for_pairing : true;
  const replacesActive = lookup?.current_station_status === 'ACTIVE';

  async function handleApprove() {
    if (!outletId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.request<PairingApprovalResponse>('/api/v1/pairing-requests/approve', {
        method: 'POST',
        body: JSON.stringify({
          code,
          outlet_id: outletId,
          replace_existing: replacesActive,
        }),
      });
      setDone(res);
      toast({ type: 'info', body: `Approved ${res.station_code}.` });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not approve pairing.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      height="fill"
      header={
        <CloudTopBar
          subtitle="Link PC"
          endContent={<Button label="Back to Dashboard" size="sm" variant="ghost" onClick={onCancel} />}
        />
      }
      content={
        <LayoutContent padding={5}>
          <Center axis="both" height="100%">
            <Card padding={6} width="100%" maxWidth={480} elevation="low">
              {done ? (
                <VStack gap={4} hAlign="center">
                  <Icon icon={CheckCircle2} size="lg" color="accent" />
                  <Heading level={3}>Billing PC Approved</Heading>
                  <Text type="code" size="lg" weight="semibold">{done.station_code}</Text>
                  <Text size="sm" color="secondary">
                    Rasava Orbit will finish connecting automatically within a few seconds.
                  </Text>
                  <Button
                    label="Open Master Station"
                    variant="primary"
                    width="100%"
                    onClick={() => onApproved(done.outlet_id)}
                  />
                </VStack>
              ) : (
                <VStack gap={4} width="100%">
                  <VStack gap={1}>
                    <Heading level={3}>Approve Billing PC</Heading>
                    <Text size="sm" color="secondary">
                      Confirm the outlet and PC details before linking.
                    </Text>
                  </VStack>

                  {error && <Banner status="error" title="Could Not Link" description={error} />}

                  <FormLayout>
                    <VStack gap={3} width="100%">
                      {outlets.length > 1 && (
                        <Selector
                          label="Outlet"
                          options={outlets.map((o) => ({
                            value: o.id,
                            label: `${o.trade_name} (${o.master_station_code})${o.readiness?.ready_for_pairing ? '' : ' — Setup pending'}`,
                          }))}
                          value={outletId}
                          onChange={(v) => {
                            if (v) {
                              setOutletId(v);
                              if (lookup) void runLookup(code, v);
                            }
                          }}
                        />
                      )}
                      {readiness && !readyForPairing && (
                        <Banner
                          status="warning"
                          title="Outlet Not Ready to Pair"
                          description={
                            readiness.missing_requirements.length > 0
                              ? `Missing: ${readiness.missing_requirements.join(', ')}. Complete outlet setup, license activation, and staff assignment before approving.`
                              : 'Complete outlet setup, activate license, and assign at least 1 staff user before approving.'
                          }
                        />
                      )}
                      {readiness && readyForPairing && (
                        <Text size="sm" color="secondary">
                          Ready: setup complete · license active · {readiness.active_staff_count} staff assigned
                        </Text>
                      )}
                      <HStack gap={2} vAlign="end" width="100%">
                        <TextInput
                          label="6-Character Code"
                          value={code}
                          onChange={(v) => setCode(normalizePairingCode(v))}
                          placeholder="K7M-4PX"
                          startIcon={KeyRound}
                        />
                        <Button
                          label="Verify"
                          variant="secondary"
                          isLoading={busy && !lookup}
                          onClick={() => void runLookup(code, outletId)}
                        />
                      </HStack>
                    </VStack>
                  </FormLayout>

                  {busy && !lookup && (
                    <Center padding={3}>
                      <Spinner size="md" />
                    </Center>
                  )}

                  {lookup && (
                    <VStack gap={3} width="100%">
                      {lookup.is_same_hardware ? (
                        <Banner
                          status="success"
                          title="Same PC Detected"
                          description={`Reconnecting ${lookup.current_station_code || selectedOutlet?.master_station_code}. Station ID stays unchanged.`}
                        />
                      ) : replacesActive ? (
                        <Banner
                          status="warning"
                          title="Replaces Active Billing PC"
                          description={`Replaces ${lookup.current_hostname || 'current PC'} as ${lookup.current_station_code}. The old PC will sign out immediately.`}
                        />
                      ) : null}

                      <Card variant="muted" padding={4} width="100%">
                        <MetadataList columns="single">
                          <MetadataListItem label="PC Hostname">{lookup.hostname || 'Unknown PC'}</MetadataListItem>
                          <MetadataListItem label="OS">{lookup.os_info || '—'}</MetadataListItem>
                          <MetadataListItem label="IP Address">
                            <Text type="code" size="sm">{lookup.ip_address || '—'}</Text>
                          </MetadataListItem>
                          <MetadataListItem label="Target Station">
                            <Text type="code" size="sm">{selectedOutlet?.master_station_code || '—'}</Text>
                          </MetadataListItem>
                        </MetadataList>
                      </Card>

                      <HStack gap={2} width="100%">
                        <Button label="Cancel" variant="secondary" width="100%" onClick={onCancel} />
                        <Button
                          label={replacesActive ? 'Approve & Replace' : 'Approve & Link'}
                          variant="primary"
                          width="100%"
                          isLoading={busy}
                          isDisabled={!readyForPairing}
                          onClick={() => void handleApprove()}
                        />
                      </HStack>
                    </VStack>
                  )}
                </VStack>
              )}
            </Card>
          </Center>
        </LayoutContent>
      }
    />
  );
}
