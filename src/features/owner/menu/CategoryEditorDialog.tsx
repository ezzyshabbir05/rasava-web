import { ChevronDownIcon } from '@/components/icons';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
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
import { Textarea } from '@/components/ui/textarea';
import {
  getErrorMessage,
  type MenuCategoryDto,
  type MenuScheduleWindow,
  type RasavaApiClient,
} from '@/lib/index';
import { ALL_SCHEDULE_DAYS, normalizeScheduleForSave, ScheduleWindowsEditor } from './menu-utils.tsx';

export function CategoryEditorDialog({
  api,
  outletId,
  open,
  editing,
  allCategories,
  onOpenChange,
  onSaved,
}: {
  api: RasavaApiClient;
  outletId: string;
  open: boolean;
  editing: MenuCategoryDto | null;
  allCategories: MenuCategoryDto[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [windows, setWindows] = useState<MenuScheduleWindow[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setImageUrl(editing.image_url ?? '');
      setDisplayOrder(editing.display_order);
      setWindows(
        (editing.availability_schedule?.windows ?? []).map((w) => ({
          ...w,
          days: Array.isArray(w.days) && w.days.length > 0 ? w.days : [...ALL_SCHEDULE_DAYS],
        })),
      );
      setDetailsOpen(Boolean(editing.description.trim() || editing.image_url?.trim()));
    } else {
      setName('');
      setDescription('');
      setImageUrl('');
      setDisplayOrder(allCategories.length + 1);
      setWindows([]);
      setDetailsOpen(false);
    }
  }, [open, editing, allCategories.length]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Category name must be at least 2 characters.');
      return;
    }
    const { schedule, error: schedError } = normalizeScheduleForSave(windows);
    if (schedError) {
      toast.error(schedError);
      return;
    }
    setBusy(true);
    try {
      const path = editing
        ? `/api/v1/categories/${editing.id}`
        : `/api/v1/outlets/${outletId}/categories`;
      await api.request(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          image_url: imageUrl.trim() || null,
          display_order: Math.max(0, Number.isFinite(displayOrder) ? displayOrder : 1),
          availability_schedule: schedule,
        }),
      });
      toast.success(editing ? 'Category updated.' : 'Category created.');
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save category.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : 'New Category'}</DialogTitle>
          <DialogDescription>
            Flat 1-level menu category and optional serving schedule hours.
          </DialogDescription>
        </DialogHeader>

        <form id="category-editor-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                required
                placeholder="e.g. Starters, South Indian, Beverages"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-order">Display Order</Label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
          </div>

          <ScheduleWindowsEditor
            windows={windows}
            onChange={setWindows}
            subtitle="Leave empty for all day."
          />

          <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="-ml-2 gap-1.5">
                <ChevronDownIcon
                  className={`size-4 transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
                />
                Optional display details
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Description</Label>
                <Textarea
                  id="cat-desc"
                  rows={2}
                  placeholder="Optional description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-img">Image URL</Label>
                <Input
                  id="cat-img"
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" form="category-editor-form" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
