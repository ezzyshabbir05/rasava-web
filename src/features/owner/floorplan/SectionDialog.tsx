import { AlertCircleIcon, InfoIcon } from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import { getErrorMessage, type FloorSectionDto, type RasavaApiClient } from '@/lib/index';
import { AREA_NAME_PRESETS, validateSectionName } from './floorplan-utils.ts';

export interface SectionDialogProps {
  api: RasavaApiClient;
  outletId: string;
  open: boolean;
  editing: FloorSectionDto | null;
  existingNames: string[];
  priceOverrideCount?: number;
  onOpenChange: (open: boolean) => void;
  onSaved: (section: FloorSectionDto, isNew: boolean) => Promise<void>;
}

const SERVICE_CHARGE_PRESETS = [2.5, 5, 7.5, 10];

export function SectionDialog({
  api,
  outletId,
  open,
  editing,
  existingNames,
  priceOverrideCount = 0,
  onOpenChange,
  onSaved,
}: SectionDialogProps) {
  const [name, setName] = useState('');
  const [scEnabled, setScEnabled] = useState(false);
  const [scPctRaw, setScPctRaw] = useState('5');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setScEnabled(editing?.service_charge_enabled ?? false);
    setScPctRaw(
      String(editing ? (editing.service_charge_bps > 0 ? editing.service_charge_bps / 100 : 5) : 5),
    );
    setIsActive(editing?.is_active ?? true);
    setTouched(false);
    setServerError(null);
  }, [open, editing]);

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

  const scPct = scPctRaw.trim() === '' ? Number.NaN : Number(scPctRaw);
  const scOutOfRange = scEnabled && (scPct < 0 || scPct > 25 || !Number.isFinite(scPct));
  const isInvalid = Boolean(nameErr || duplicateErr || scOutOfRange);

  const unusedPresets = AREA_NAME_PRESETS.filter(
    (p) => !existingNames.some((n) => n.trim().toLowerCase() === p.toLowerCase()),
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
      onOpenChange(false);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Unable to save floor area.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit Area — ${editing.name}` : 'Add Floor Area'}</DialogTitle>
          <DialogDescription>
            Organize dining zones such as AC Dining, Rooftop, or Garden.
          </DialogDescription>
        </DialogHeader>

        <form id="section-editor-form" onSubmit={handleSubmit} className="space-y-4">
          {serverError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="area-name">Area Name</Label>
            <Input
              id="area-name"
              autoFocus
              required
              placeholder="e.g., AC Dining, Rooftop, Garden"
              value={name}
              aria-invalid={Boolean(visibleNameError)}
              onChange={(e) => {
                setName(e.target.value);
                setServerError(null);
              }}
            />
            {visibleNameError ? (
              <p className="text-destructive text-xs">{visibleNameError}</p>
            ) : null}

            {!editing && unusedPresets.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-muted-foreground text-xs">Quick suggestions</p>
                <div className="flex flex-wrap gap-1.5">
                  {unusedPresets.slice(0, 6).map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        setName(preset);
                        setTouched(false);
                        setServerError(null);
                      }}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="bg-muted/20 space-y-3 rounded-lg border p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Area Service Charge</p>
                <p className="text-muted-foreground text-xs">
                  Automatically applied to dine-in bills placed in this area.
                </p>
              </div>
              <Switch checked={scEnabled} onCheckedChange={setScEnabled} />
            </label>

            {scEnabled ? (
              <div className="space-y-2 border-t pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="area-sc-pct" className="text-xs">
                    Service Charge (%)
                  </Label>
                  <Input
                    id="area-sc-pct"
                    type="number"
                    min={0}
                    max={25}
                    step="0.5"
                    value={scPctRaw}
                    aria-invalid={scOutOfRange}
                    onChange={(e) => setScPctRaw(e.target.value)}
                  />
                  {scOutOfRange ? (
                    <p className="text-destructive text-xs">
                      Enter a value between 0% and 25%.
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_CHARGE_PRESETS.map((pct) => (
                    <Button
                      key={pct}
                      type="button"
                      size="xs"
                      variant={scPct === pct ? 'default' : 'outline'}
                      onClick={() => setScPctRaw(String(pct))}
                    >
                      {pct}%
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {editing ? (
            <>
              <label className="bg-muted/20 flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Active on POS Terminal</p>
                  <p className="text-muted-foreground text-xs">
                    Inactive areas stay hidden on POS screens without deleting tables or menu price
                    overrides.
                  </p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </label>

              {priceOverrideCount > 0 ? (
                <Alert>
                  <InfoIcon />
                  <AlertTitle>
                    {priceOverrideCount} menu price override{priceOverrideCount === 1 ? '' : 's'}{' '}
                    linked
                  </AlertTitle>
                  <AlertDescription>
                    Deactivating keeps these area-specific menu prices intact for when you reopen
                    the area.
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="submit"
            form="section-editor-form"
            disabled={busy || (isInvalid && touched)}
          >
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Area'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
