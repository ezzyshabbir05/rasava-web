import { AlertCircleIcon, InfoIcon } from '@/components/icons';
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
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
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
  const isInvalid = Boolean(nameErr || duplicateErr);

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
      if (editing) {
        const updated = await api.request<FloorSectionDto>(`/api/v1/sections/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: normalized,
            expected_version: editing.version,
          }),
        });
        await onSaved(updated, false);
      } else {
        const created = await api.request<FloorSectionDto>(`/api/v1/outlets/${outletId}/sections`, {
          method: 'POST',
          body: JSON.stringify({
            name: normalized,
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
          <DialogTitle>{editing ? `Edit Area — ${editing.name}` : 'Add Area'}</DialogTitle>
          <DialogDescription>
            Organize dining zones such as Main Hall, AC Dining, or Rooftop.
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
            <Label htmlFor="area-name">Area name</Label>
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

          {editing && priceOverrideCount > 0 ? (
            <Alert>
              <InfoIcon />
              <AlertTitle>
                {priceOverrideCount} menu price override{priceOverrideCount === 1 ? '' : 's'} linked
              </AlertTitle>
              <AlertDescription>
                Renaming keeps these area-specific menu prices intact.
              </AlertDescription>
            </Alert>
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
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create area'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
