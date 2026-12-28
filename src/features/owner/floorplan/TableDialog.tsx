import { AlertCircleIcon, AlertTriangleIcon, Trash2Icon } from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import {
  getErrorMessage,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
} from '@/lib/index';
import { CAPACITY_PRESETS, validateTableCode } from './floorplan-utils.ts';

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
  const [sectionId, setSectionId] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [seatCapacityRaw, setSeatCapacityRaw] = useState('4');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSectionId(editing.section_id);
      setTableCode(editing.table_code);
      setSeatCapacityRaw(String(editing.seat_capacity));
      setIsActive(editing.is_active);
    } else {
      const initialSec =
        sections.find((s) => s.id === defaultSectionId) ??
        sections.find((s) => s.is_active) ??
        sections[0];
      setSectionId(initialSec?.id ?? '');
      setTableCode('');
      setSeatCapacityRaw('4');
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
  const seatCapacity = seatCapacityRaw.trim() === '' ? Number.NaN : Number(seatCapacityRaw);
  const invalidCap =
    !Number.isInteger(seatCapacity) || seatCapacity < 1 || seatCapacity > 50;
  const isInvalid = Boolean(!sectionId || codeFormatErr || duplicateErr || invalidCap);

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
            {editing ? `Edit Table — ${editing.table_code}` : 'Add Dining Table'}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? 'Changes sync immediately to linked POS terminals.'
              : 'Create a single table such as VIP1, BAR3, or T12.'}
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
                Deletion is locked while open or billed orders are attached. Close the bill first or
                deactivate temporarily.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label>Floor Area</Label>
            <Select value={sectionId} onValueChange={setSectionId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select floor area" />
              </SelectTrigger>
              <SelectContent>
                {sections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.is_active ? s.name : `${s.name} (Inactive)`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="table-code">Table Code</Label>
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
              <Label htmlFor="table-seats">Seat Capacity</Label>
              <Input
                id="table-seats"
                type="number"
                min={1}
                max={50}
                value={seatCapacityRaw}
                aria-invalid={invalidCap}
                onChange={(e) => setSeatCapacityRaw(e.target.value)}
              />
              {invalidCap ? <p className="text-destructive text-xs">Whole number 1–50.</p> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Quick seats:</span>
            {CAPACITY_PRESETS.map((cap) => (
              <Button
                key={cap}
                type="button"
                size="xs"
                variant={seatCapacity === cap ? 'default' : 'outline'}
                onClick={() => setSeatCapacityRaw(String(cap))}
              >
                {cap}
              </Button>
            ))}
          </div>

          {editing ? (
            <label className="bg-muted/20 flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Available on POS Terminal</p>
                <p className="text-muted-foreground text-xs">
                  Turn off to temporarily close this table (e.g., maintenance or reserved event).
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </label>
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
              {busy ? 'Saving…' : editing ? 'Save Table' : 'Add Table'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
