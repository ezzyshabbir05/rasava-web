import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type BulkCreateTablesResponse,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
} from '../../../lib/index.ts';
import {
  CAPACITY_PRESETS,
  buildBulkPreview,
  nextSuggestedStartNumber,
  suggestPrefixForArea,
} from './floorplan-utils.ts';

export interface BulkTablesDialogProps {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  sections: FloorSectionDto[];
  existingTables: DiningTableDto[];
  defaultSectionId: string | null;
  onClose: () => void;
  onCreated: (res: BulkCreateTablesResponse, sectionName: string) => Promise<void>;
}

export function BulkTablesDialog({
  api,
  outletId,
  isOpen,
  sections,
  existingTables,
  defaultSectionId,
  onClose,
  onCreated,
}: BulkTablesDialogProps) {
  const [sectionId, setSectionId] = useState('');
  const [prefix, setPrefix] = useState('T');
  const [startNum, setStartNum] = useState(1);
  const [endNum, setEndNum] = useState(6);
  const [seatCapacity, setSeatCapacity] = useState(4);
  const [zeroPad, setZeroPad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const initialSec =
      sections.find((s) => s.id === defaultSectionId) ?? sections.find((s) => s.is_active) ?? sections[0];
    const suggestedPrefix = initialSec ? suggestPrefixForArea(initialSec.name) : 'T';
    const nextStart = nextSuggestedStartNumber(existingTables, suggestedPrefix);
    setSectionId(initialSec?.id ?? '');
    setPrefix(suggestedPrefix);
    setStartNum(nextStart);
    setEndNum(Math.min(999, nextStart + 5));
    setSeatCapacity(4);
    setZeroPad(false);
    setServerError(null);
  }, [isOpen, defaultSectionId, sections, existingTables]);

  const existingCodes = useMemo(
    () => new Set(existingTables.map((t) => t.table_code.toUpperCase())),
    [existingTables],
  );

  const preview = useMemo(
    () => buildBulkPreview(prefix, startNum, endNum, zeroPad, existingCodes),
    [prefix, startNum, endNum, zeroPad, existingCodes],
  );

  const invalidCap = seatCapacity < 1 || seatCapacity > 50 || Number.isNaN(seatCapacity);
  const selectedSection = sections.find((s) => s.id === sectionId) ?? null;

  async function handleSubmit() {
    if (!selectedSection || preview.error || invalidCap || preview.newCodes.length === 0) return;
    setBusy(true);
    setServerError(null);
    try {
      const res = await api.request<BulkCreateTablesResponse>(`/api/v1/outlets/${outletId}/tables/bulk`, {
        method: 'POST',
        body: JSON.stringify({
          section_id: selectedSection.id,
          prefix: prefix.trim().toUpperCase(),
          start_num: startNum,
          end_num: endNum,
          seat_capacity: seatCapacity,
          zero_pad: zeroPad,
        }),
      });
      await onCreated(res, selectedSection.name);
      onClose();
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to create tables.');
    } finally {
      setBusy(false);
    }
  }

  const displayedNewCodes = preview.newCodes.slice(0, 12);
  const extraNewCount = Math.max(0, preview.newCodes.length - displayedNewCodes.length);

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Batch Add Tables"
      subtitle="Generate sequentially numbered tables in one step with conflict detection."
      width={500}
      submitLabel={
        preview.newCodes.length > 0
          ? `Add ${preview.newCodes.length} Table${preview.newCodes.length === 1 ? '' : 's'}`
          : 'Add Tables'
      }
      isSubmitting={busy}
      isSubmitDisabled={Boolean(!selectedSection || preview.error || invalidCap || preview.newCodes.length === 0)}
      errorMessage={serverError}
      onDismissError={() => setServerError(null)}
      onSubmit={() => void handleSubmit()}
    >
      <FormLayout>
        <VStack gap={4} width="100%">
          <Selector
            label="Target Floor Area"
            isRequired
            value={sectionId}
            options={sections.map((s) => ({
              value: s.id,
              label: s.is_active ? s.name : `${s.name} (Inactive)`,
            }))}
            onChange={(val) => {
              if (!val) return;
              setSectionId(val);
              const sec = sections.find((s) => s.id === val);
              if (sec) {
                const sug = suggestPrefixForArea(sec.name);
                const nextStart = nextSuggestedStartNumber(existingTables, sug);
                setPrefix(sug);
                setStartNum(nextStart);
                setEndNum(Math.min(999, nextStart + 5));
              }
            }}
          />

          <Grid columns={{ minWidth: 140, max: 2, repeat: 'fit' }} gap={3}>
            <TextInput
              label="Code Prefix"
              isOptional
              value={prefix}
              onChange={(v) => setPrefix(v.toUpperCase())}
              placeholder="e.g., T, AC, R"
            />
            <NumberInput
              label="Seats per Table"
              value={seatCapacity}
              onChange={(v) => setSeatCapacity(v ?? 4)}
              min={1}
              max={50}
              status={invalidCap ? { type: 'error', message: 'Must be 1–50.' } : undefined}
            />
            <NumberInput
              label="Start Number"
              value={startNum}
              onChange={(v) => setStartNum(v ?? 1)}
              min={1}
              max={999}
            />
            <NumberInput
              label="End Number"
              value={endNum}
              onChange={(v) => setEndNum(v ?? startNum)}
              min={1}
              max={999}
            />
          </Grid>

          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Text type="supporting" size="xsm" color="secondary">
              Quick seats:
            </Text>
            {CAPACITY_PRESETS.slice(0, 5).map((cap) => (
              <Button
                key={cap}
                label={`${cap}`}
                size="sm"
                variant={seatCapacity === cap ? 'primary' : 'secondary'}
                onClick={() => setSeatCapacity(cap)}
              />
            ))}
          </HStack>

          <Switch
            label="Zero-pad table numbers (e.g., T01, T02)"
            description="Helps keep table codes aligned when sorting numerically."
            value={zeroPad}
            onChange={setZeroPad}
            labelSpacing="spread"
          />

          {preview.error ? (
            <Banner status="error" title="Invalid range" description={preview.error} />
          ) : (
            <Section variant="muted" padding={3}>
              <VStack gap={2} width="100%">
                <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <Text size="sm" weight="semibold">
                    Preview
                  </Text>
                  <HStack gap={2} vAlign="center">
                    <Badge
                      label={`${preview.newCodes.length} new · ${preview.newCodes.length * seatCapacity} seats`}
                      variant={preview.newCodes.length > 0 ? 'success' : 'neutral'}
                    />
                    {preview.conflicts.length > 0 && (
                      <Badge label={`${preview.conflicts.length} existing (skipped)`} variant="warning" />
                    )}
                  </HStack>
                </HStack>

                {preview.newCodes.length === 0 ? (
                  <Text size="sm" color="secondary">
                    All generated table codes already exist in this outlet. Adjust the prefix or start number.
                  </Text>
                ) : (
                  <HStack gap={1.5} wrap="wrap">
                    {displayedNewCodes.map((code) => (
                      <Text key={code} type="code" size="sm">
                        {code}
                      </Text>
                    ))}
                    {extraNewCount > 0 && (
                      <Text size="xsm" color="secondary">
                        +{extraNewCount} more
                      </Text>
                    )}
                  </HStack>
                )}

                {preview.conflicts.length > 0 && (
                  <Text type="supporting" size="xsm" color="secondary">
                    Skipping existing: {preview.conflicts.slice(0, 8).join(', ')}
                    {preview.conflicts.length > 8 ? '…' : ''}
                  </Text>
                )}
              </VStack>
            </Section>
          )}
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
