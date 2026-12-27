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
import { Heading } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { ApiError, type OutletSettingsDto, type RasavaApiClient, type TaxGroupDto } from '../../lib/index.ts';

export function BillingSettingsPanel({
  api,
  outletId,
}: {
  api: RasavaApiClient;
  outletId: string;
}) {
  const toast = useToast();
  const [settings, setSettings] = useState<OutletSettingsDto | null>(null);
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, t] = await Promise.all([
        api.request<OutletSettingsDto>(`/api/v1/outlets/${outletId}/settings`),
        api.request<TaxGroupDto[]>('/api/v1/tax-groups'),
      ]);
      setSettings(s);
      setTaxGroups(t);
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
      toast({ type: 'info', body: `Saved v${saved.version} and pushed to Master Station.` });
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Failed to save settings' });
    } finally {
      setBusy(false);
    }
  }

  if (!settings) {
    return (
      <Center padding={8}>
        <Spinner size="md" />
      </Center>
    );
  }

  return (
    <VStack gap={5}>
      <Card padding={5}>
        <form onSubmit={handleSave}>
          <FormLayout>
            <VStack gap={4}>
              <HStack justify="between" vAlign="center" width="100%">
                <Heading level={4}>Billing & GST Settings</Heading>
                <Token label={`Sync v${settings.version}`} color="blue" size="sm" />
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
                  value={settings.round_off_mode}
                  onChange={(v) => v && setSettings({ ...settings, round_off_mode: v })}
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
                  value={settings.kds_warning_min}
                  onChange={(v) => setSettings({ ...settings, kds_warning_min: v || 10 })}
                  min={1}
                />
                <NumberInput
                  label="KDS Overdue (min)"
                  value={settings.kds_overdue_min}
                  onChange={(v) => setSettings({ ...settings, kds_overdue_min: v || 20 })}
                  min={1}
                />
              </Grid>
              <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                <Switch
                  label="Require Manager Approval to Cancel Bill / KOT"
                  value={settings.require_manager_approval_for_cancel}
                  onChange={(checked) => setSettings({ ...settings, require_manager_approval_for_cancel: checked })}
                />
                <Switch
                  label="Require Manager Approval to Reprint Bill"
                  value={settings.require_manager_approval_for_reprint}
                  onChange={(checked) => setSettings({ ...settings, require_manager_approval_for_reprint: checked })}
                />
              </Grid>
              <HStack justify="end" width="100%">
                <Button type="submit" label="Save & Sync Settings" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Card>

      <Section variant="section" padding={4}>
        <VStack gap={3}>
          <Heading level={5}>Active Tax Groups ({taxGroups.length})</Heading>
          <HStack gap={2} wrap="wrap">
            {taxGroups.map((t) => (
              <Token key={t.id} label={`${t.name} (${t.tax_regime})`} color={t.is_default ? 'green' : 'gray'} />
            ))}
          </HStack>
        </VStack>
      </Section>
    </VStack>
  );
}
