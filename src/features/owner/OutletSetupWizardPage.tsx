import { useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { CloudTopBar } from '../../components/CloudTopBar.tsx';
import {
  ApiError,
  INDIA_GST_STATES,
  OUTLET_TYPE_OPTIONS,
  type OutletDto,
  type OutletType,
  type RasavaApiClient,
} from '../../lib/index.ts';

const STEPS = [
  { label: 'Format' },
  { label: 'Profile' },
  { label: 'Billing & channels' },
  { label: 'Review' },
];

export function OutletSetupWizardPage({
  api,
  outlet,
  otherOutlets,
  onCompleted,
  onCancel,
}: {
  api: RasavaApiClient;
  outlet: OutletDto;
  otherOutlets: OutletDto[];
  onCompleted: (updated: OutletDto) => void;
  onCancel?: () => void;
}) {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 — Format & optional Clone
  const [outletType, setOutletType] = useState<OutletType>(outlet.outlet_type || 'DINE_IN');
  const [cloneSourceId, setCloneSourceId] = useState('');
  const [cloneFloorplan, setCloneFloorplan] = useState(false);

  // Step 2 — Profile & pre-lock Compliance
  const [tradeName, setTradeName] = useState(outlet.trade_name);
  const [legalName, setLegalName] = useState(outlet.legal_name);
  const [gstin, setGstin] = useState(outlet.gstin || '');
  const [fssai, setFssai] = useState(outlet.fssai_number || '');
  const [phone, setPhone] = useState(outlet.phone || '');
  const [address, setAddress] = useState(outlet.address_line1 === 'Pending' ? '' : outlet.address_line1);
  const [city, setCity] = useState(outlet.city === 'Pending' ? '' : outlet.city);
  const [stateName, setStateName] = useState(outlet.state_name || 'Karnataka');
  const [pincode, setPincode] = useState(outlet.pincode === '000000' ? '' : outlet.pincode);
  const [cutoffHour, setCutoffHour] = useState(outlet.day_cutoff_hour ?? 4);

  // Step 3 — Billing & Order Channels
  const [gstType, setGstType] = useState('REGULAR');
  const [taxMode, setTaxMode] = useState('EXCLUSIVE');
  const [roundOff, setRoundOff] = useState('NEAREST_WHOLE');
  const [invoiceTemplate, setInvoiceTemplate] = useState('INV/{FY}/{SEQ:5}');
  const [kotPrefix, setKotPrefix] = useState('KOT');
  const [approvalForCancel, setApprovalForCancel] = useState(true);
  const [approvalForReprint, setApprovalForReprint] = useState(true);

  const defaultDineIn = !['CLOUD_KITCHEN', 'QSR', 'BAKERY'].includes(outletType);
  const [chDineIn, setChDineIn] = useState(defaultDineIn);
  const [chTakeaway, setChTakeaway] = useState(true);
  const [chDelivery, setChDelivery] = useState(true);

  const enabledChannels = useMemo(
    () => [
      chDineIn ? 'DINE_IN' : null,
      chTakeaway ? 'TAKEAWAY' : null,
      chDelivery ? 'DELIVERY' : null,
    ].filter(Boolean) as string[],
    [chDineIn, chTakeaway, chDelivery],
  );

  const typeMeta = OUTLET_TYPE_OPTIONS.find((o) => o.value === outletType) ?? OUTLET_TYPE_OPTIONS[0];
  const canEditCompliance = !outlet.setup_completed_at;

  function handleOutletTypeChange(val: string | null) {
    if (!val) return;
    const next = val as OutletType;
    setOutletType(next);
    setChDineIn(!['CLOUD_KITCHEN', 'QSR', 'BAKERY'].includes(next));
  }

  function validateStep(idx: number): string | null {
    if (idx === 1) {
      if (!tradeName.trim()) return 'Enter the outlet trade name.';
      if (!address.trim()) return 'Enter the street address.';
      if (!city.trim()) return 'Enter the city.';
      if (!/^\d{6}$/.test(pincode.trim())) return 'Enter a valid 6-digit Indian pincode.';
    }
    if (idx === 2) {
      if (!invoiceTemplate.trim()) return 'Invoice number template is required.';
      if (enabledChannels.length === 0) return 'Enable at least one order channel.';
    }
    return null;
  }

  async function handleFinish() {
    setError(null);
    setBusy(true);
    try {
      if (cloneSourceId) {
        await api.request(`/api/v1/outlets/${outlet.id}/clone-from/${cloneSourceId}`, {
          method: 'POST',
          body: JSON.stringify({
            copy_settings: true,
            copy_channels_and_payments: true,
            copy_kitchen_stations: true,
            copy_menu: true,
            copy_floorplan: cloneFloorplan && typeMeta.recommendsTables,
          }),
        });
      }
      const updated = await api.request<OutletDto>(`/api/v1/outlets/${outlet.id}/complete-setup`, {
        method: 'POST',
        body: JSON.stringify({
          outlet_type: outletType,
          trade_name: tradeName.trim(),
          legal_name: canEditCompliance ? legalName.trim() || tradeName.trim() : undefined,
          gstin: canEditCompliance ? gstin.trim() || undefined : undefined,
          fssai_number: fssai.trim() || undefined,
          address_line1: address.trim(),
          city: city.trim(),
          state_name: stateName.trim(),
          pincode: pincode.trim(),
          phone: phone.trim() || undefined,
          day_cutoff_hour: cutoffHour,
          gst_registration_type: gstType,
          tax_pricing_mode: taxMode,
          round_off_mode: roundOff,
          invoice_number_template: invoiceTemplate.trim(),
          kot_prefix: kotPrefix.trim() || 'KOT',
          require_manager_approval_for_cancel: approvalForCancel,
          require_manager_approval_for_reprint: approvalForReprint,
          enabled_channels: enabledChannels,
        }),
      });
      toast({ type: 'info', body: `${updated.trade_name} setup completed.` });
      onCompleted(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete outlet setup.');
    } finally {
      setBusy(false);
    }
  }

  function handleNext() {
    setError(null);
    const problem = validateStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    if (step === STEPS.length - 1) {
      void handleFinish();
    } else {
      setStep((s) => s + 1);
    }
  }

  return (
    <Layout
      height="fill"
      header={
        <CloudTopBar
          subtitle="Outlet Setup"
          contextLabel={outlet.trade_name}
          endContent={
            onCancel ? <Button label="Back to Dashboard" variant="ghost" size="sm" onClick={onCancel} /> : undefined
          }
        />
      }
      content={
        <LayoutContent padding={0} isScrollable>
          <Center axis="both" padding={6} minHeight="100%">
            <Card padding={0} width="100%" maxWidth={720} elevation="low">
              <Section variant="muted" paddingInline={6} paddingBlock={4} dividers={['bottom']}>
                <Stepper
                  activeStep={step}
                  orientation="horizontal"
                  indicatorPosition="on-track"
                  density="compact"
                  onStepClick={(idx) => {
                    if (idx <= step) setStep(idx);
                  }}
                  label="Outlet setup progress"
                  horizontalOptions={{ minimumStepWidth: 112, collapsedVariant: 'withLabel' }}
                >
                  {STEPS.map((s, idx) => (
                    <Step key={s.label} step={idx} label={s.label} indicator="number" isDisabled={idx > step} />
                  ))}
                </Stepper>
              </Section>

              <Section variant="transparent" padding={6}>
                <VStack gap={5} width="100%">
                  {error && <Banner status="error" container="card" title="Check Details" description={error} />}

                  {step === 0 && (
                    <VStack gap={5} width="100%">
                      <VStack gap={1}>
                        <Heading level={2} weight="bold">Outlet format</Heading>
                        <Text color="secondary">
                          Tailors order channels and table setup. Each outlet owns its own editable menu.
                        </Text>
                      </VStack>

                      <FormLayout direction="vertical">
                        <Selector
                          label="Outlet Format"
                          value={outletType}
                          onChange={handleOutletTypeChange}
                          options={OUTLET_TYPE_OPTIONS.map((o) => ({
                            value: o.value,
                            label: o.label,
                            description: o.description,
                          }))}
                          width="100%"
                        />

                        {otherOutlets.length > 0 && (
                          <VStack gap={2} width="100%">
                            <Selector
                              label="Duplicate menu & settings from an existing outlet (optional)"
                              hasClear
                              placeholder="Keep current menu & defaults"
                              value={cloneSourceId || null}
                              onChange={(v) => setCloneSourceId(v || '')}
                              options={otherOutlets.map((o) => ({
                                value: o.id,
                                label: `${o.trade_name} (${o.outlet_code})`,
                              }))}
                              width="100%"
                            />
                            {cloneSourceId && typeMeta.recommendsTables && (
                              <CheckboxInput
                                label="Also copy dining areas & tables from that outlet"
                                value={cloneFloorplan}
                                onChange={setCloneFloorplan}
                              />
                            )}
                          </VStack>
                        )}
                      </FormLayout>
                    </VStack>
                  )}

                  {step === 1 && (
                    <VStack gap={5} width="100%">
                      <VStack gap={1}>
                        <Heading level={2} weight="bold">Outlet profile &amp; compliance</Heading>
                        <Text color="secondary">
                          Printed on customer bills. Legal Name and GSTIN lock after setup completes.
                        </Text>
                      </VStack>

                      <FormLayout direction="vertical">
                        <Grid columns={{ minWidth: 220, max: 2, repeat: 'fit' }} gap={3}>
                          <TextInput label="Trade Name" isRequired value={tradeName} onChange={setTradeName} width="100%" />
                          <TextInput
                            label="Legal Name"
                            value={legalName}
                            onChange={setLegalName}
                            isReadOnly={!canEditCompliance}
                            width="100%"
                          />
                          <TextInput
                            label="GSTIN"
                            isOptional
                            value={gstin}
                            isReadOnly={!canEditCompliance}
                            onChange={(v) => {
                              const c = v.toUpperCase();
                              setGstin(c);
                              if (INDIA_GST_STATES[c.slice(0, 2)]) setStateName(INDIA_GST_STATES[c.slice(0, 2)]);
                            }}
                            placeholder="29ABCDE1234F1Z5"
                            width="100%"
                          />
                          <TextInput label="FSSAI (14 digits)" isOptional value={fssai} onChange={setFssai} width="100%" />
                        </Grid>
                        <TextInput label="Street Address" isRequired value={address} onChange={setAddress} width="100%" />
                        <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                          <TextInput label="City" isRequired value={city} onChange={setCity} width="100%" />
                          <TextInput label="State" isRequired value={stateName} onChange={setStateName} width="100%" />
                          <TextInput
                            label="Pincode"
                            isRequired
                            value={pincode}
                            onChange={(v) => setPincode(v.replace(/\D+/g, '').slice(0, 6))}
                            placeholder="560001"
                            width="100%"
                          />
                        </Grid>
                        <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                          <TextInput label="Outlet Phone" value={phone} onChange={setPhone} width="100%" />
                          <NumberInput
                            label="Business Day Cutoff Hour (AM IST)"
                            value={cutoffHour}
                            onChange={(v) => setCutoffHour(v ?? 4)}
                            min={0}
                            max={12}
                          />
                        </Grid>
                      </FormLayout>
                    </VStack>
                  )}

                  {step === 2 && (
                    <VStack gap={5} width="100%">
                      <VStack gap={1}>
                        <Heading level={2} weight="bold">Billing, GST &amp; channels</Heading>
                        <Text color="secondary">
                          All settings below apply only to {tradeName || outlet.trade_name}.
                        </Text>
                      </VStack>

                      <FormLayout direction="vertical">
                        <RadioList label="GST Registration Type" value={gstType} onChange={setGstType}>
                          <RadioListItem value="REGULAR" label="Regular GST" description="Charges CGST + SGST on tax invoices." />
                          <RadioListItem value="COMPOSITION" label="Composition Scheme" description="Issues Bill of Supply without collecting GST." />
                          <RadioListItem value="UNREGISTERED" label="Unregistered" description="Issues simple Bills of Supply (₹0 tax)." />
                        </RadioList>

                        <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                          <Selector
                            label="Tax Pricing Mode"
                            options={[
                              { value: 'EXCLUSIVE', label: 'Tax Exclusive' },
                              { value: 'INCLUSIVE', label: 'Tax Inclusive' },
                            ]}
                            value={taxMode}
                            onChange={(v) => v && setTaxMode(v)}
                            width="100%"
                          />
                          <Selector
                            label="Round-Off Mode"
                            options={[
                              { value: 'NEAREST_WHOLE', label: 'Nearest Rupee (₹1)' },
                              { value: 'NEAREST_HALF', label: 'Nearest ₹0.50' },
                              { value: 'NONE', label: 'Exact Paise' },
                            ]}
                            value={roundOff}
                            onChange={(v) => v && setRoundOff(v)}
                            width="100%"
                          />
                          <TextInput label="Invoice Template" isRequired value={invoiceTemplate} onChange={setInvoiceTemplate} width="100%" />
                          <TextInput label="KOT Prefix" value={kotPrefix} onChange={setKotPrefix} width="100%" />
                        </Grid>

                        <VStack gap={2} width="100%">
                          <Text type="label" weight="semibold">Enabled Order Channels</Text>
                          <HStack gap={5} wrap="wrap">
                            <CheckboxInput label="Dine-In" value={chDineIn} onChange={setChDineIn} />
                            <CheckboxInput label="Takeaway" value={chTakeaway} onChange={setChTakeaway} />
                            <CheckboxInput label="Delivery" value={chDelivery} onChange={setChDelivery} />
                          </HStack>
                        </VStack>

                        <Switch
                          label="Require Manager Approval to cancel / void KOT items"
                          value={approvalForCancel}
                          onChange={setApprovalForCancel}
                        />
                        <Switch
                          label="Require Manager Approval for duplicate bill reprints"
                          value={approvalForReprint}
                          onChange={setApprovalForReprint}
                        />
                      </FormLayout>
                    </VStack>
                  )}

                  {step === 3 && (
                    <VStack gap={4} width="100%">
                      <VStack gap={1}>
                        <Heading level={2} weight="bold">Review &amp; launch outlet</Heading>
                        <Text color="secondary">
                          Confirm details before saving. Settings sync live to this outlet’s Master Station.
                        </Text>
                      </VStack>

                      <MetadataList columns="single" label={{ position: 'start', width: 170 }}>
                        <MetadataListItem label="Outlet">{tradeName} ({outlet.outlet_code})</MetadataListItem>
                        <MetadataListItem label="Format">{typeMeta.label}</MetadataListItem>
                        {cloneSourceId && (
                          <MetadataListItem label="Duplicated From">
                            {otherOutlets.find((o) => o.id === cloneSourceId)?.trade_name || 'Selected outlet'}
                          </MetadataListItem>
                        )}
                        <MetadataListItem label="Location">{city}, {stateName} ({pincode})</MetadataListItem>
                        <MetadataListItem label="GSTIN">{gstin || 'Unregistered / Optional'}</MetadataListItem>
                        <MetadataListItem label="Billing">{gstType} · {taxMode} · {invoiceTemplate}</MetadataListItem>
                        <MetadataListItem label="Order Channels">
                          {enabledChannels
                            .map((ch) =>
                              ch === 'DINE_IN' ? 'Dine-In' : ch === 'TAKEAWAY' ? 'Takeaway' : ch === 'DELIVERY' ? 'Delivery' : ch,
                            )
                            .join(', ')}
                        </MetadataListItem>
                      </MetadataList>
                    </VStack>
                  )}
                </VStack>
              </Section>

              <Section variant="muted" paddingInline={6} paddingBlock={4} dividers={['top']}>
                <HStack justify="between" vAlign="center" width="100%">
                  <Button
                    label="Back"
                    variant="ghost"
                    isDisabled={step === 0 || busy}
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                  />
                  <Button
                    label={step === STEPS.length - 1 ? 'Complete Outlet Setup' : 'Continue'}
                    variant="primary"
                    isLoading={busy}
                    onClick={handleNext}
                  />
                </HStack>
              </Section>
            </Card>
          </Center>
        </LayoutContent>
      }
    />
  );
}
