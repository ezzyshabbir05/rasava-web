import { AlertCircleIcon } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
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
  type BulkCreateTablesResponse,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
} from '@/lib/index';
import {
  CAPACITY_PRESETS,
  buildBulkPreview,
  nextSuggestedStartNumber,
  suggestPrefixForArea,
} from './floorplan-utils.ts';

export interface BulkTablesDialogProps {
  api: RasavaApiClient;
  outletId: string;
  open: boolean;
  sections: FloorSectionDto[];
  existingTables: DiningTableDto[];
  defaultSectionId: string | null;
  onOpenChange: (open: boolean) => void;
  onCreated: (res: BulkCreateTablesResponse, sectionName: string) => Promise<void>;
}

export function BulkTablesDialog({
  api,
  outletId,
  open,
  sections,
  existingTables,
  defaultSectionId,
  onOpenChange,
  onCreated,
}: BulkTablesDialogProps) {
  const [sectionId, setSectionId] = useState('');
  const [prefix, setPrefix] = useState('T');
  const [startRaw, setStartRaw] = useState('1');
  const [endRaw, setEndRaw] = useState('6');
  const [seatCapRaw, setSeatCapRaw] = useState('4');
  const [zeroPad, setZeroPad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const initialSec =
      sections.find((s) => s.id === defaultSectionId) ??
      sections.find((s) => s.is_active) ??
      sections[0];
    const suggestedPrefix = initialSec ? suggestPrefixForArea(initialSec.name) : 'T';
    const nextStart = nextSuggestedStartNumber(existingTables, suggestedPrefix);
    setSectionId(initialSec?.id ?? '');
    setPrefix(suggestedPrefix);
    setStartRaw(String(nextStart));
    setEndRaw(String(Math.min(999, nextStart + 5)));
    setSeatCapRaw('4');
    setZeroPad(false);
    setServerError(null);
  }, [open, defaultSectionId, sections, existingTables]);

  const startNum = startRaw.trim() === '' ? Number.NaN : Number(startRaw);
  const endNum = endRaw.trim() === '' ? Number.NaN : Number(endRaw);
  const seatCapacity = seatCapRaw.trim() === '' ? Number.NaN : Number(seatCapRaw);

  const existingCodes = useMemo(
    () => new Set(existingTables.map((t) => t.table_code.toUpperCase())),
    [existingTables],
  );

  const preview = useMemo(
    () => buildBulkPreview(prefix, startNum, endNum, zeroPad, existingCodes),
    [prefix, startNum, endNum, zeroPad, existingCodes],
  );

  const invalidCap =
    !Number.isInteger(seatCapacity) || seatCapacity < 1 || seatCapacity > 50;
  const selectedSection = sections.find((s) => s.id === sectionId) ?? null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedSection || preview.error || invalidCap || preview.newCodes.length === 0) return;
    setBusy(true);
    setServerError(null);
    try {
      const res = await api.request<BulkCreateTablesResponse>(
        `/api/v1/outlets/${outletId}/tables/bulk`,
        {
          method: 'POST',
          body: JSON.stringify({
            section_id: selectedSection.id,
            prefix: prefix.trim().toUpperCase(),
            start_num: startNum,
            end_num: endNum,
            seat_capacity: seatCapacity,
            zero_pad: zeroPad,
          }),
        },
      );
      await onCreated(res, selectedSection.name);
      onOpenChange(false);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Unable to create tables.'));
    } finally {
      setBusy(false);
    }
  }

  const displayedNewCodes = preview.newCodes.slice(0, 12);
  const extraNewCount = Math.max(0, preview.newCodes.length - displayedNewCodes.length);

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Batch Add Tables</DialogTitle>
          <DialogDescription>
            Generate sequentially numbered tables in one step with conflict detection.
          </DialogDescription>
        </DialogHeader>

        <form id="bulk-tables-form" onSubmit={handleSubmit} className="space-y-4">
          {serverError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label>Target Floor Area</Label>
            <Select
              value={sectionId}
              onValueChange={(val) => {
                setSectionId(val);
                const sec = sections.find((s) => s.id === val);
                if (sec) {
                  const sug = suggestPrefixForArea(sec.name);
                  const nextStart = nextSuggestedStartNumber(existingTables, sug);
                  setPrefix(sug);
                  setStartRaw(String(nextStart));
                  setEndRaw(String(Math.min(999, nextStart + 5)));
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select target area" />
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="bulk-prefix">Prefix</Label>
              <Input
                id="bulk-prefix"
                placeholder="e.g., T, AC"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulk-start">Start #</Label>
              <Input
                id="bulk-start"
                type="number"
                min={1}
                max={999}
                value={startRaw}
                onChange={(e) => setStartRaw(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulk-end">End #</Label>
              <Input
                id="bulk-end"
                type="number"
                min={1}
                max={999}
                value={endRaw}
                onChange={(e) => setEndRaw(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulk-seats">Seats</Label>
              <Input
                id="bulk-seats"
                type="number"
                min={1}
                max={50}
                value={seatCapRaw}
                aria-invalid={invalidCap}
                onChange={(e) => setSeatCapRaw(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground text-xs">Quick seats:</span>
            {CAPACITY_PRESETS.slice(0, 5).map((cap) => (
              <Button
                key={cap}
                type="button"
                size="xs"
                variant={seatCapacity === cap ? 'default' : 'outline'}
                onClick={() => setSeatCapRaw(String(cap))}
              >
                {cap}
              </Button>
            ))}
          </div>

          <label className="bg-muted/20 flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Zero-pad table numbers (e.g., T01, T02)</p>
              <p className="text-muted-foreground text-xs">
                Helps keep table codes aligned when sorting numerically.
              </p>
            </div>
            <Switch checked={zeroPad} onCheckedChange={setZeroPad} />
          </label>

          {preview.error ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Invalid range</AlertTitle>
              <AlertDescription>{preview.error}</AlertDescription>
            </Alert>
          ) : (
            <div className="bg-muted/30 space-y-2.5 rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Preview</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={preview.newCodes.length > 0 ? 'default' : 'secondary'}>
                    {preview.newCodes.length} new ·{' '}
                    {Number.isInteger(seatCapacity) && seatCapacity > 0
                      ? `${preview.newCodes.length * seatCapacity} seats`
                      : '— seats'}
                  </Badge>
                  {preview.conflicts.length > 0 ? (
                    <Badge variant="outline" className="text-amber-600 dark:text-amber-400">
                      {preview.conflicts.length} existing (skipped)
                    </Badge>
                  ) : null}
                </div>
              </div>

              {preview.newCodes.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  All generated table codes already exist in this outlet. Adjust the prefix or start
                  number.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {displayedNewCodes.map((code) => (
                    <Badge key={code} variant="secondary" className="font-mono text-xs">
                      {code}
                    </Badge>
                  ))}
                  {extraNewCount > 0 ? (
                    <span className="text-muted-foreground self-center text-xs">
                      +{extraNewCount} more
                    </span>
                  ) : null}
                </div>
              )}

              {preview.conflicts.length > 0 ? (
                <p className="text-muted-foreground text-xs">
                  Skipping existing: {preview.conflicts.slice(0, 8).join(', ')}
                  {preview.conflicts.length > 8 ? '…' : ''}
                </p>
              ) : null}
            </div>
          )}
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="submit"
            form="bulk-tables-form"
            disabled={
              busy || !selectedSection || Boolean(preview.error) || invalidCap || preview.newCodes.length === 0
            }
          >
            {busy
              ? 'Adding…'
              : preview.newCodes.length > 0
                ? `Add ${preview.newCodes.length} Table${preview.newCodes.length === 1 ? '' : 's'}`
                : 'Add Tables'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
