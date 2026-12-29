import { AlertCircleIcon, AlertTriangleIcon, Trash2Icon } from '@/components/icons';
import { type FormEvent, useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import {
  getErrorMessage,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
} from '@/lib/index';
import {
  CAPACITY_PRESETS,
  validateOptionalSeatCapacity,
  validateTableCode,
} from './floorplan-utils.ts';

const NO_AREA_VALUE = '__NO_AREA__';

export interface TableDialogProps {
  api: RasavaApiClient;
  outletId: string;
  open: boolean;
  editing: DiningTableDto | null;
  sections: FloorSectionDto[];
  existingTables: DiningTableDto[];
  defaultSectionId: string | null;
  activeOrderCount?: number;
  onOpenChange: (open: boolean) => void;
  onSaved: (table: DiningTableDto, isNew: boolean) => Promise<void>;
  onRequestDelete?: (table: DiningTableDto) => void;
}

export function TableDialog({
  api,
  outletId,
  open,
  editing,
  sections,
  existingTables,
  defaultSectionId,
  activeOrderCount = 0,
  onOpenChange,
  onSaved,
  onRequestDelete,
}: TableDialogProps) {
  const [sectionValue, setSectionValue] = useState<string>(NO_AREA_VALUE);
  const [tableCode, setTableCode] = useState('');
  const [seatCapacityRaw, setSeatCapacityRaw] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSectionValue(editing.section_id ?? NO_AREA_VALUE);
      setTableCode(editing.table_code);
      setSeatCapacityRaw(editing.seat_capacity !== null ? String(editing.seat_capacity) : '');
      setIsActive(editing.is_active);
    } else {
      setSectionValue(
        defaultSectionId && sections.some((s) => s.id === defaultSectionId)
          ? defaultSectionId
          : NO_AREA_VALUE,
      );
      setTableCode('');
      setSeatCapacityRaw('');
      setIsActive(true);
    }
    setTouched(false);
    setServerError(null);
  }, [open, editing, defaultSectionId, sections]);

  const normalizedCode = tableCode.trim().toUpperCase();
  const codeFormatErr = validateTableCode(tableCode);
  const duplicateErr = existingTables.some(
    (t) => t.table_code.toUpperCase() === normalizedCode && t.id !== editing?.id,
  )
    ? `Table "${normalizedCode}" already exists in this outlet.`
    : null;
  const visibleCodeError = touched ? (codeFormatErr ?? duplicateErr) : duplicateErr;

  const { value: seatCapacity, error: capError } = validateOptionalSeatCapacity(seatCapacityRaw);
  const sectionId = sectionValue === NO_AREA_VALUE ? null : sectionValue;
  const isInvalid = Boolean(codeFormatErr || duplicateErr || capError);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
      onOpenChange(false);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Unable to save table.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? `Edit table — ${editing.table_code}` : 'Add table'}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? 'Updates sync immediately to linked POS terminals.'
              : 'Area and number of persons are optional.'}
          </DialogDescription>
        </DialogHeader>

        <form id="table-editor-form" onSubmit={handleSubmit} className="space-y-4">
          {serverError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}

          {editing && activeOrderCount > 0 ? (
            <Alert>
              <AlertTriangleIcon />
              <AlertTitle>
                {activeOrderCount} active order{activeOrderCount === 1 ? '' : 's'} on this table
              </AlertTitle>
              <AlertDescription>
                Close the open bill before deleting this table.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="table-area">Area (optional)</Label>
            <Select value={sectionValue} onValueChange={setSectionValue}>
              <SelectTrigger id="table-area" className="w-full">
                <SelectValue placeholder="No area" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_AREA_VALUE}>No area</SelectItem>
                {sections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="table-code">Table code</Label>
              <Input
                id="table-code"
                autoFocus
                required
                placeholder="e.g., T1, VIP1"
                value={tableCode}
                aria-invalid={Boolean(visibleCodeError)}
                onChange={(e) => {
                  setTableCode(e.target.value.toUpperCase());
                  setServerError(null);
                }}
              />
              {visibleCodeError ? (
                <p className="text-destructive text-xs">{visibleCodeError}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="table-seats">No. of persons (optional)</Label>
              <Input
                id="table-seats"
                type="number"
                min={1}
                max={50}
                placeholder="Optional"
                value={seatCapacityRaw}
                aria-invalid={Boolean(capError)}
                onChange={(e) => setSeatCapacityRaw(e.target.value)}
              />
              {capError ? <p className="text-destructive text-xs">{capError}</p> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Quick:</span>
            {CAPACITY_PRESETS.map((cap) => (
              <Button
                key={cap}
                type="button"
                size="xs"
                variant={seatCapacity === cap ? 'default' : 'outline'}
                onClick={() =>
                  setSeatCapacityRaw(seatCapacity === cap ? '' : String(cap))
                }
              >
                {cap}
              </Button>
            ))}
          </div>

          {editing ? (
            <>
              <Separator />
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="table-active">Active table</Label>
                  <p className="text-muted-foreground text-xs">
                    Inactive tables stay hidden on POS without being deleted.
                  </p>
                </div>
                <Switch
                  id="table-active"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
              </div>
            </>
          ) : null}
        </form>

        <DialogFooter className={editing && onRequestDelete ? 'sm:justify-between' : undefined}>
          {editing && onRequestDelete ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy || activeOrderCount > 0}
              className="text-destructive hover:text-destructive"
              onClick={() => {
                onOpenChange(false);
                onRequestDelete(editing);
              }}
            >
              <Trash2Icon />
              Delete
            </Button>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="table-editor-form"
              disabled={busy || (isInvalid && touched)}
            >
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add table'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
