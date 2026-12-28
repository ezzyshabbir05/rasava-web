import { useEffect, useState } from 'react';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type MenuCategoryDto,
  type MenuScheduleWindow,
  type RasavaApiClient,
} from '../../../lib/index.ts';
import { ALL_SCHEDULE_DAYS, normalizeScheduleForSave, ScheduleWindowsEditor } from './menu-utils.tsx';

export function CategoryEditorDialog({
  api,
  outletId,
  isOpen,
  editing,
  allCategories,
  onClose,
  onSaved,
}: {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  editing: MenuCategoryDto | null;
  allCategories: MenuCategoryDto[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [windows, setWindows] = useState<MenuScheduleWindow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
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
    } else {
      setName('');
      setDescription('');
      setImageUrl('');
      setDisplayOrder(allCategories.length + 1);
      setWindows([]);
    }
  }, [isOpen, editing, allCategories.length]);

  async function handleSave() {
    if (name.trim().length < 2) {
      toast({ type: 'error', body: 'Category name must be at least 2 characters.' });
      return;
    }
    const { schedule, error: schedError } = normalizeScheduleForSave(windows);
    if (schedError) {
      toast({ type: 'error', body: schedError });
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
          display_order: Math.max(0, displayOrder),
          availability_schedule: schedule,
        }),
      });
      toast({ type: 'info', body: editing ? 'Category updated.' : 'Category created.' });
      onClose();
      await onSaved();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'New Category'}
      subtitle="Flat 1-level menu category and optional schedule hours."
      width={520}
      submitLabel={editing ? 'Save Changes' : 'Create Category'}
      isSubmitting={busy}
      onSubmit={() => void handleSave()}
    >
      <FormLayout>
        <VStack gap={3} width="100%">
          <TextInput
            label="Category Name"
            isRequired
            placeholder="e.g. Starters, South Indian, Beverages"
            value={name}
            onChange={setName}
          />
          <NumberInput
            label="Display Order"
            value={displayOrder}
            min={0}
            onChange={(v) => setDisplayOrder(v ?? 1)}
          />
          <ScheduleWindowsEditor
            windows={windows}
            onChange={setWindows}
            subtitle="Leave empty for all day."
          />
          <Collapsible
            trigger={<Text size="sm" weight="medium">Optional display details</Text>}
            defaultIsOpen={Boolean(description.trim() || imageUrl.trim())}
          >
            <VStack gap={2} width="100%">
              <TextInput label="Description" isOptional value={description} onChange={setDescription} />
              <TextInput label="Image URL" isOptional placeholder="https://..." value={imageUrl} onChange={setImageUrl} />
            </VStack>
          </Collapsible>
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
