import { useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import { ApiError, type FloorSectionDto, type RasavaApiClient } from '../../../lib/index.ts';
import { AREA_NAME_PRESETS, validateSectionName } from './floorplan-utils.ts';

export interface SectionDialogProps {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  editing: FloorSectionDto | null;
  existingNames: string[];
  priceOverrideCount?: number;
  onClose: () => void;
  onSaved: (section: FloorSectionDto, isNew: boolean) => Promise<void>;
}

export function SectionDialog({
  api,
  outletId,
  isOpen,
  editing,
  existingNames,
  priceOverrideCount = 0,
  onClose,
  onSaved,
}: SectionDialogProps) {
  const [name, setName] = useState('');
  const [scEnabled, setScEnabled] = useState(false);
  const [scPct, setScPct] = useState(5);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(editing?.name ?? '');
    setScEnabled(editing?.service_charge_enabled ?? false);
    setScPct(editing ? (editing.service_charge_bps > 0 ? editing.service_charge_bps / 100 : 5) : 5);
    setIsActive(editing?.is_active ?? true);
    setTouched(false);
    setServerError(null);
  }, [isOpen, editing]);

  const normalized = name.trim().replace(/\s+/g, ' ');
  const nameErr = validateSectionName(name);
  const duplicateErr = existingNames.some(
    (n) =>
      n.trim().toLowerCase() === normalized.toLowerCase() &&
      (!editing || n.trim().toLowerCase() !== editing.name.trim().toLowerCase()),
  )
    ? `An area named "${normalized}" already exists.`
    : null;
  const visibleNameError = touched ? (nameErr ?? duplicateErr) : duplicateErr;

  const scOutOfRange = scEnabled && (scPct < 0 || scPct > 25 || Number.isNaN(scPct));
  const isInvalid = Boolean(nameErr || duplicateErr || scOutOfRange);

  const unusedPresets = AREA_NAME_PRESETS.filter(
    (p) => !existingNames.some((n) => n.trim().toLowerCase() === p.toLowerCase()),
  );

  async function handleSubmit() {
    setTouched(true);
    setServerError(null);
    if (isInvalid) return;

    setBusy(true);
    try {
      const scBps = scEnabled ? Math.round(Math.min(25, Math.max(0, scPct)) * 100) : 0;
      if (editing) {
        const updated = await api.request<FloorSectionDto>(`/api/v1/sections/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: normalized,
            service_charge_enabled: scEnabled,
            service_charge_bps: scBps,
            is_active: isActive,
            expected_version: editing.version,
          }),
        });
        await onSaved(updated, false);
      } else {
        const created = await api.request<FloorSectionDto>(`/api/v1/outlets/${outletId}/sections`, {
          method: 'POST',
          body: JSON.stringify({
            name: normalized,
            service_charge_enabled: scEnabled,
            service_charge_bps: scBps,
            is_active: true,
          }),
        });
        await onSaved(created, true);
      }
      onClose();
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to save floor area.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit Area — ${editing.name}` : 'Add Floor Area'}
      subtitle="Organize dining zones such as AC Dining, Rooftop, or Garden."
      width={480}
      submitLabel={editing ? 'Save Changes' : 'Create Area'}
      isSubmitting={busy}
      isSubmitDisabled={isInvalid && touched}
      errorMessage={serverError}
      onDismissError={() => setServerError(null)}
      onSubmit={() => void handleSubmit()}
    >
      <FormLayout>
        <VStack gap={4} width="100%">
          <VStack gap={2} width="100%">
            <TextInput
              label="Area Name"
              isRequired
              hasAutoFocus
              value={name}
              onChange={(val) => {
                setName(val);
                setServerError(null);
              }}
              placeholder="e.g., AC Dining, Rooftop, Garden"
              status={visibleNameError ? { type: 'error', message: visibleNameError } : undefined}
            />
            {!editing && unusedPresets.length > 0 && (
              <VStack gap={1.5} width="100%">
                <Text type="supporting" size="xsm" color="secondary">
                  Quick suggestions
                </Text>
                <HStack gap={1.5} wrap="wrap">
                  {unusedPresets.slice(0, 6).map((preset) => (
                    <Button
                      key={preset}
                      label={preset}
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setName(preset);
                        setTouched(false);
                        setServerError(null);
                      }}
                    />
                  ))}
                </HStack>
              </VStack>
            )}
          </VStack>

          <Divider />

          <Section variant="muted" padding={3}>
            <VStack gap={3} width="100%">
              <Switch
                label="Area Service Charge"
                description="Automatically applied to dine-in bills placed in this area."
                value={scEnabled}
                onChange={setScEnabled}
                labelSpacing="spread"
              />
              {scEnabled && (
                <VStack gap={2} width="100%">
                  <NumberInput
                    label="Service Charge (%)"
                    value={scPct}
                    onChange={(v) => setScPct(v ?? 0)}
                    min={0}
                    max={25}
                    step={0.5}
                    status={
                      scOutOfRange
                        ? { type: 'error', message: 'Enter a value between 0% and 25%.' }
                        : undefined
                    }
                  />
                  <HStack gap={1.5} wrap="wrap">
                    {[2.5, 5, 7.5, 10].map((pct) => (
                      <Button
                        key={pct}
                        label={`${pct}%`}
                        size="sm"
                        variant={scPct === pct ? 'primary' : 'secondary'}
                        onClick={() => setScPct(pct)}
                      />
                    ))}
                  </HStack>
                </VStack>
              )}
            </VStack>
          </Section>

          {editing && (
            <>
              <Switch
                label="Active on POS Terminal"
                description="Inactive areas stay hidden on POS screens without deleting tables or menu price overrides."
                value={isActive}
                onChange={setIsActive}
                labelSpacing="spread"
              />
              {priceOverrideCount > 0 && (
                <Banner
                  status="info"
                  title={`${priceOverrideCount} menu price override${priceOverrideCount === 1 ? '' : 's'} linked`}
                  description="Deactivating keeps these area-specific menu prices intact for when you reopen the area."
                />
              )}
            </>
          )}
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
