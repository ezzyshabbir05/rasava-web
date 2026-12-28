import { useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
} from '../../../lib/index.ts';
import { CAPACITY_PRESETS, validateTableCode } from './floorplan-utils.ts';

export interface TableDialogProps {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  editing: DiningTableDto | null;
  sections: FloorSectionDto[];
  existingTables: DiningTableDto[];
  defaultSectionId: string | null;
  activeOrderCount?: number;
  onClose: () => void;
  onSaved: (table: DiningTableDto, isNew: boolean) => Promise<void>;
  onRequestDelete?: (table: DiningTableDto) => void;
}

export function TableDialog({
  api,
  outletId,
  isOpen,
  editing,
  sections,
  existingTables,
  defaultSectionId,
  activeOrderCount = 0,
  onClose,
  onSaved,
  onRequestDelete,
}: TableDialogProps) {
  const [sectionId, setSectionId] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [seatCapacity, setSeatCapacity] = useState(4);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setSectionId(editing.section_id);
      setTableCode(editing.table_code);
      setSeatCapacity(editing.seat_capacity);
      setIsActive(editing.is_active);
    } else {
      const initialSec =
        sections.find((s) => s.id === defaultSectionId) ?? sections.find((s) => s.is_active) ?? sections[0];
      setSectionId(initialSec?.id ?? '');
      setTableCode('');
      setSeatCapacity(4);
      setIsActive(true);
    }
    setTouched(false);
    setServerError(null);
  }, [isOpen, editing, defaultSectionId, sections]);

  const normalizedCode = tableCode.trim().toUpperCase();
  const codeErr = validateTableCode(tableCode);
  const dupErr = existingTables.some(
    (t) => t.table_code.toUpperCase() === normalizedCode && (!editing || t.id !== editing.id),
  )
    ? `Table code "${normalizedCode}" is already used in this outlet.`
    : null;
  const visibleCodeError = touched ? (codeErr ?? dupErr) : dupErr;
  const invalidCap = seatCapacity < 1 || seatCapacity > 50 || Number.isNaN(seatCapacity);
  const isInvalid = Boolean(!sectionId || codeErr || dupErr || invalidCap);

  async function handleSubmit() {
    setTouched(true);
    setServerError(null);
    if (isInvalid) return;

    setBusy(true);
    try {
      if (editing) {
        const updated = await api.request<DiningTableDto>(`/api/v1/tables/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            section_id: sectionId,
            table_code: normalizedCode,
            seat_capacity: seatCapacity,
            is_active: isActive,
            expected_version: editing.version,
          }),
        });
        await onSaved(updated, false);
      } else {
        const created = await api.request<DiningTableDto>(`/api/v1/outlets/${outletId}/tables`, {
          method: 'POST',
          body: JSON.stringify({
            section_id: sectionId,
            table_code: normalizedCode,
            seat_capacity: seatCapacity,
            is_active: true,
          }),
        });
        await onSaved(created, true);
      }
      onClose();
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to save table.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit Table — ${editing.table_code}` : 'Add Dining Table'}
      subtitle={
        editing
          ? 'Changes sync immediately to linked POS terminals.'
          : 'Create a single table such as VIP1, BAR3, or T12.'
      }
      width={440}
      errorMessage={serverError}
      onDismissError={() => setServerError(null)}
      footer={
        <HStack justify={editing && onRequestDelete ? 'between' : 'end'} width="100%" gap={2}>
          {editing && onRequestDelete && (
            <Button
              label="Delete"
              variant="ghost"
              icon={<Icon icon={Trash2} size="sm" />}
              isDisabled={activeOrderCount > 0}
              onClick={() => {
                onClose();
                onRequestDelete(editing);
              }}
            />
          )}
          <HStack gap={2}>
            <Button label="Cancel" variant="ghost" onClick={onClose} />
            <Button
              label={editing ? 'Save Table' : 'Add Table'}
              variant="primary"
              isLoading={busy}
              isDisabled={isInvalid && touched}
              onClick={() => void handleSubmit()}
            />
          </HStack>
        </HStack>
      }
    >
      <FormLayout>
        <VStack gap={4} width="100%">
          {editing && activeOrderCount > 0 && (
            <Banner
              status="warning"
              title={`${activeOrderCount} active order${activeOrderCount === 1 ? '' : 's'} on this table`}
              description="Deletion is locked while open or billed orders are attached. Close the bill first or deactivate temporarily."
            />
          )}

          <Selector
            label="Floor Area"
            isRequired
            value={sectionId}
            options={sections.map((s) => ({
              value: s.id,
              label: s.is_active ? s.name : `${s.name} (Inactive)`,
            }))}
            onChange={(val) => val && setSectionId(val)}
          />

          <Grid columns={{ minWidth: 140, max: 2, repeat: 'fit' }} gap={3}>
            <TextInput
              label="Table Code"
              isRequired
              hasAutoFocus
              value={tableCode}
              onChange={(v) => {
                setTableCode(v.toUpperCase());
                setServerError(null);
              }}
              placeholder="e.g., T1, VIP1"
              status={visibleCodeError ? { type: 'error', message: visibleCodeError } : undefined}
            />
            <NumberInput
              label="Seat Capacity"
              value={seatCapacity}
              onChange={(v) => setSeatCapacity(v ?? 4)}
              min={1}
              max={50}
              status={invalidCap ? { type: 'error', message: 'Must be 1–50.' } : undefined}
            />
          </Grid>

          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Text type="supporting" size="xsm" color="secondary">
              Quick seats:
            </Text>
            {CAPACITY_PRESETS.map((cap) => (
              <Button
                key={cap}
                label={`${cap}`}
                size="sm"
                variant={seatCapacity === cap ? 'primary' : 'secondary'}
                onClick={() => setSeatCapacity(cap)}
              />
            ))}
          </HStack>

          {editing && (
            <Switch
              label="Available on POS Terminal"
              description="Turn off to temporarily close this table (e.g., maintenance or reserved event)."
              value={isActive}
              onChange={setIsActive}
              labelSpacing="spread"
            />
          )}
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
