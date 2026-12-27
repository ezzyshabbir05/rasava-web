import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Plus, Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type MenuCategoryDto,
  type MenuScheduleWindow,
  type RasavaApiClient,
} from '../../../lib/index.ts';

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
  const [parentId, setParentId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [windows, setWindows] = useState<MenuScheduleWindow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setParentId(editing.parent_id ?? '');
      setImageUrl(editing.image_url ?? '');
      setDisplayOrder(editing.display_order);
      setWindows(editing.schedule_json?.windows ?? []);
    } else {
      setName('');
      setDescription('');
      setParentId('');
      setImageUrl('');
      setDisplayOrder(allCategories.length + 1);
      setWindows([]);
    }
  }, [isOpen, editing, allCategories.length]);

  const topLevelOptions = allCategories.filter(
    (c) => !c.parent_id && c.id !== editing?.id,
  );

  async function handleSave() {
    if (name.trim().length < 2) {
      toast({ type: 'error', body: 'Category name must be at least 2 characters.' });
      return;
    }
    const cleanWindows = windows.filter((w) => w.start && w.end);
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
          parent_id: parentId || null,
          image_url: imageUrl.trim() || null,
          display_order: Math.max(0, displayOrder),
          schedule_json: cleanWindows.length > 0 ? { windows: cleanWindows } : null,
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
      subtitle="Supports 2-level hierarchy (Category → Subcategory) and dayparting hours."
      width={520}
      submitLabel={editing ? 'Save Changes' : 'Create Category'}
      isSubmitting={busy}
      onSubmit={() => void handleSave()}
    >
      <FormLayout>
        <VStack gap={3} width="100%">
          <TextInput label="Category Name" isRequired placeholder="e.g. Starters, South Indian" value={name} onChange={setName} />
          <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
            <Selector
              label="Parent Category"
              options={[
                { value: '', label: 'None (Top-level)' },
                ...topLevelOptions.map((c) => ({ value: c.id, label: c.name })),
              ]}
              value={parentId}
              onChange={(v) => setParentId(v ?? '')}
            />
            <NumberInput label="Display Order" value={displayOrder} min={0} onChange={(v) => setDisplayOrder(v ?? 1)} />
          </Grid>
          <TextInput label="Description" isOptional value={description} onChange={setDescription} />
          <TextInput label="Image URL" isOptional placeholder="https://..." value={imageUrl} onChange={setImageUrl} />

          <VStack gap={2} width="100%">
            <HStack justify="between" vAlign="center" width="100%">
              <VStack gap={0}>
                <Text weight="semibold" size="sm">Serving Hours (Optional)</Text>
                <Text size="xsm" color="secondary">Leave empty to show all day (HH:MM 24h).</Text>
              </VStack>
              <Button
                label="Add Window"
                size="sm"
                variant="secondary"
                icon={<Icon icon={Plus} size="sm" />}
                onClick={() => setWindows((prev) => [...prev, { start: '07:00', end: '11:30' }])}
              />
            </HStack>
            {windows.map((w, idx) => (
              <HStack key={idx} gap={2} vAlign="end" width="100%">
                <TextInput
                  label="Start"
                  isLabelHidden={idx > 0}
                  placeholder="07:00"
                  value={w.start}
                  onChange={(val) => setWindows((prev) => prev.map((x, i) => (i === idx ? { ...x, start: val } : x)))}
                />
                <TextInput
                  label="End"
                  isLabelHidden={idx > 0}
                  placeholder="11:30"
                  value={w.end}
                  onChange={(val) => setWindows((prev) => prev.map((x, i) => (i === idx ? { ...x, end: val } : x)))}
                />
                <IconButton
                  icon={<Icon icon={Trash2} size="sm" />}
                  label="Remove window"
                  variant="ghost"
                  size="sm"
                  onClick={() => setWindows((prev) => prev.filter((_, i) => i !== idx))}
                />
              </HStack>
            ))}
          </VStack>
        </VStack>
      </FormLayout>
    </FormDialog>
  );
}
