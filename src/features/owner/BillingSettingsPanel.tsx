import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  ApiError,
  type OutletChannelConfigDto,
  type OutletPaymentMethodConfigDto,
  type OutletSettingsDto,
  type RasavaApiClient,
  type TaxGroupDto,
} from '../../lib/index.ts';

export function BillingSettingsPanel({
  api,
  outletId,
  onSettingsChanged,
}: {
  api: RasavaApiClient;
  outletId: string;
  onSettingsChanged?: () => void;
}) {
  const toast = useToast();
  const [settings, setSettings] = useState<OutletSettingsDto | null>(null);
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);
  const [channels, setChannels] = useState<OutletChannelConfigDto[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<OutletPaymentMethodConfigDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [channelsBusy, setChannelsBusy] = useState(false);
  const [paymentsBusy, setPaymentsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, t, ch, pm] = await Promise.all([
        api.request<OutletSettingsDto>(`/api/v1/outlets/${outletId}/settings`),
        api.request<TaxGroupDto[]>('/api/v1/tax-groups'),
        api.request<OutletChannelConfigDto[]>(`/api/v1/outlets/${outletId}/channels`),
        api.request<OutletPaymentMethodConfigDto[]>(`/api/v1/outlets/${outletId}/payment-methods`),
      ]);
      setSettings(s);
      setTaxGroups(t);
      setChannels(ch);
      setPaymentMethods(pm);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load billing settings' });
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      const saved = await api.request<OutletSettingsDto>(`/api/v1/outlets/${outletId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(saved);
      onSettingsChanged?.();
      toast({ type: 'info', body: `Saved v${saved.version} and pushed to Master Station.` });
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Failed to save settings' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveChannels() {
    setChannelsBusy(true);
    try {
      const saved = await api.request<OutletChannelConfigDto[]>(`/api/v1/outlets/${outletId}/channels`, {
        method: 'PUT',
        body: JSON.stringify({
          items: channels.map((c) => ({ code: c.code, is_enabled: c.is_enabled })),
        }),
      });
      setChannels(saved);
      onSettingsChanged?.();
      toast({ type: 'info', body: 'Order channels updated & synced.' });
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Failed to save channels' });
    } finally {
      setChannelsBusy(false);
    }
  }

  async function handleSavePaymentMethods() {
    setPaymentsBusy(true);
    try {
      const saved = await api.request<OutletPaymentMethodConfigDto[]>(`/api/v1/outlets/${outletId}/payment-methods`, {
        method: 'PUT',
        body: JSON.stringify({
          items: paymentMethods.map((m) => ({ code: m.code, is_enabled: m.is_enabled })),
        }),
      });
      setPaymentMethods(saved);
      onSettingsChanged?.();
      toast({ type: 'info', body: 'Payment methods updated & synced.' });
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Failed to save payment methods' });
    } finally {
      setPaymentsBusy(false);
    }
  }

  if (!settings) {
    return (
      <Center padding={8}>
        <Spinner size="md" />
      </Center>
    );
  }

  const enabledChannelsCount = channels.filter((c) => c.is_enabled).length;
  const enabledPaymentsCount = paymentMethods.filter((m) => m.is_enabled).length;

  return (
    <VStack gap={5}>
      <Card padding={5}>
        <form onSubmit={handleSave}>
          <FormLayout>
            <VStack gap={4}>
              <HStack justify="between" vAlign="center" width="100%">
                <Heading level={4}>Billing & GST Settings</Heading>
                <Text size="sm" color="secondary">Sync v{settings.version}</Text>
              </HStack>
              <Grid columns={{ minWidth: 190, max: 3, repeat: 'fit' }} gap={3}>
                <Selector
                  label="GST Registration Mode"
                  options={[
                    { value: 'UNREGISTERED', label: 'Unregistered (Bill of Supply)' },
                    { value: 'REGULAR', label: 'Regular GST (Tax Invoice)' },
                    { value: 'COMPOSITION', label: 'Composition Scheme (Bill of Supply)' },
                  ]}
                  value={settings.gst_registration_type}
                  onChange={(v) => v && setSettings({ ...settings, gst_registration_type: v })}
                />
                <Selector
                  label="Menu Tax Pricing"
                  options={[
                    { value: 'EXCLUSIVE', label: 'Exclusive (Tax added at bill)' },
                    { value: 'INCLUSIVE', label: 'Inclusive (Tax inside price)' },
                  ]}
                  value={settings.tax_pricing_mode}
                  onChange={(v) => v && setSettings({ ...settings, tax_pricing_mode: v })}
                />
                <Selector
                  label="Round-Off Mode"
                  options={[
                    { value: 'NEAREST_WHOLE', label: 'Nearest ₹1' },
                    { value: 'NEAREST_HALF', label: 'Nearest ₹0.50' },
                    { value: 'NONE', label: 'Exact paise (None)' },
                  ]}
                  value={settings.rounding_mode}
                  onChange={(v) => v && setSettings({ ...settings, rounding_mode: v })}
                />
              </Grid>
              <Grid columns={{ minWidth: 180, max: 4, repeat: 'fit' }} gap={3}>
                <TextInput
                  label="Rule 46 Invoice Template"
                  value={settings.invoice_number_template}
                  onChange={(v) => setSettings({ ...settings, invoice_number_template: v })}
                />
                <TextInput
                  label="KOT Prefix"
                  value={settings.kot_prefix}
                  onChange={(v) => setSettings({ ...settings, kot_prefix: v })}
                />
                <NumberInput
                  label="KDS Warning (min)"
                  value={settings.kds_warning_minutes}
                  onChange={(v) => setSettings({ ...settings, kds_warning_minutes: v || 10 })}
                  min={1}
                />
                <NumberInput
                  label="KDS Overdue (min)"
                  value={settings.kds_overdue_minutes}
                  onChange={(v) => setSettings({ ...settings, kds_overdue_minutes: v || 20 })}
                  min={1}
                />
              </Grid>
              <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                <Switch
                  label="Require Manager Approval to Cancel Bill / KOT"
                  value={settings.require_approval_for_cancel}
                  onChange={(checked) => setSettings({ ...settings, require_approval_for_cancel: checked })}
                />
                <Switch
                  label="Require Manager Approval to Reprint Bill"
                  value={settings.require_approval_for_reprint}
                  onChange={(checked) => setSettings({ ...settings, require_approval_for_reprint: checked })}
                />
              </Grid>
              <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput
                  label="UPI ID (VPA) for Bill QR"
                  placeholder="e.g. rasava@okhdfcbank"
                  value={settings.upi_vpa || ''}
                  onChange={(v) => setSettings({ ...settings, upi_vpa: v || null })}
                />
                <TextInput
                  label="UPI Payee Name"
                  placeholder="Displayed on customer UPI app"
                  value={settings.upi_payee_name || ''}
                  onChange={(v) => setSettings({ ...settings, upi_payee_name: v || null })}
                />
              </Grid>
              <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput
                  label="Receipt Header Line"
                  placeholder="Optional tagline or branch note"
                  value={settings.receipt_header || ''}
                  onChange={(v) => setSettings({ ...settings, receipt_header: v })}
                />
                <TextInput
                  label="Receipt Footer Line"
                  placeholder="Thank you! Visit again."
                  value={settings.receipt_footer || ''}
                  onChange={(v) => setSettings({ ...settings, receipt_footer: v })}
                />
              </Grid>
              <Grid columns={{ minWidth: 180, max: 3, repeat: 'fit' }} gap={3}>
                <Switch
                  label="Print Dynamic UPI QR on Bills"
                  value={Boolean(settings.print_upi_qr)}
                  onChange={(checked) => setSettings({ ...settings, print_upi_qr: checked })}
                />
                <Switch
                  label="Auto-Print KOTs by Kitchen Station"
                  value={Boolean(settings.auto_print_kot)}
                  onChange={(checked) => setSettings({ ...settings, auto_print_kot: checked })}
                />
                <Switch
                  label="Auto-Print Bill on Generate"
                  value={Boolean(settings.auto_print_bill)}
                  onChange={(checked) => setSettings({ ...settings, auto_print_bill: checked })}
                />
              </Grid>
              <HStack justify="end" width="100%">
                <Button type="submit" label="Save & Sync Settings" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Card>

      <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={4}>
        <Card padding={5}>
          <VStack gap={4} width="100%">
            <VStack gap={0.5}>
              <Heading level={5}>Order Channels</Heading>
              <Text size="sm" color="secondary">
                Choose which service modes appear on this outlet&apos;s POS. Keep at least one enabled.
              </Text>
            </VStack>
            <VStack gap={2} width="100%">
              {channels.map((ch) => (
                <Switch
                  key={ch.code}
                  label={ch.label}
                  value={ch.is_enabled}
                  isDisabled={ch.is_enabled && enabledChannelsCount <= 1}
                  onChange={(checked) =>
                    setChannels((prev) =>
                      prev.map((item) => (item.code === ch.code ? { ...item, is_enabled: checked } : item)),
                    )
                  }
                />
              ))}
            </VStack>
            <HStack justify="end" width="100%">
              <Button
                label="Save Channels"
                size="sm"
                variant="secondary"
                isLoading={channelsBusy}
                onClick={() => void handleSaveChannels()}
              />
            </HStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={4} width="100%">
            <VStack gap={0.5}>
              <Heading level={5}>Payment Methods</Heading>
              <Text size="sm" color="secondary">
                Enable accepted tender types for this outlet. Keep at least one enabled.
              </Text>
            </VStack>
            <VStack gap={2} width="100%">
              {paymentMethods.map((pm) => (
                <Switch
                  key={pm.code}
                  label={pm.name}
                  value={pm.is_enabled}
                  isDisabled={pm.is_enabled && enabledPaymentsCount <= 1}
                  onChange={(checked) =>
                    setPaymentMethods((prev) =>
                      prev.map((item) => (item.code === pm.code ? { ...item, is_enabled: checked } : item)),
                    )
                  }
                />
              ))}
            </VStack>
            <HStack justify="end" width="100%">
              <Button
                label="Save Payment Methods"
                size="sm"
                variant="secondary"
                isLoading={paymentsBusy}
                onClick={() => void handleSavePaymentMethods()}
              />
            </HStack>
          </VStack>
        </Card>
      </Grid>

      <Section variant="section" padding={4}>
        <VStack gap={2}>
          <Heading level={5}>Active Tax Groups ({taxGroups.length})</Heading>
          <Text size="sm" color="secondary">
            {taxGroups.map((t) => `${t.name} (${t.tax_regime})${t.is_default ? ' · Default' : ''}`).join('  •  ')}
          </Text>
        </VStack>
      </Section>
    </VStack>
  );
}
