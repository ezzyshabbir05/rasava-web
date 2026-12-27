import { useMemo, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Edit3, Layers, Plus, Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  DIETARY_OPTIONS,
  formatINR,
  type AddonGroupDto,
  type AddonItemDto,
  type CatalogBundleDto,
  type RasavaApiClient,
} from '../../../lib/index.ts';

interface EditableAddonItem {
  id?: string;
  name: string;
  dietary_type: 'VEG' | 'NON_VEG' | 'EGG';
  price_rupees: number;
  is_default: boolean;
  is_available: boolean;
}

function presetToIso(preset: '2h' | '4h' | 'tomorrow6am' | 'manual'): string | null {
  if (preset === 'manual') return null;
  const now = new Date();
  if (preset === '2h') return new Date(now.getTime() + 2 * 3600_000).toISOString();
  if (preset === '4h') return new Date(now.getTime() + 4 * 3600_000).toISOString();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  ist.setUTCDate(ist.getUTCDate() + 1);
  ist.setUTCHours(6, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600_000).toISOString();
}

export function AddonLibraryTab({
  api,
  outletId,
  bundle,
  onReload,
}: {
  api: RasavaApiClient;
  outletId: string;
  bundle: CatalogBundleDto;
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<AddonGroupDto | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AddonGroupDto | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [minSelect, setMinSelect] = useState(0);
  const [maxSelect, setMaxSelect] = useState(1);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [maxQtyPerOption, setMaxQtyPerOption] = useState(3);
  const [items, setItems] = useState<EditableAddonItem[]>([]);

  const usageByGroup = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of bundle.item_addon_groups) {
      counts[l.addon_group_id] = (counts[l.addon_group_id] ?? 0) + 1;
    }
    for (const l of bundle.item_variation_addon_groups) {
      counts[l.addon_group_id] = (counts[l.addon_group_id] ?? 0) + 1;
    }
    return counts;
  }, [bundle.item_addon_groups, bundle.item_variation_addon_groups]);

  function openCreate() {
    setEditing(null);
    setName('');
    setMinSelect(0);
    setMaxSelect(1);
    setAllowMultiple(false);
    setMaxQtyPerOption(3);
    setItems([{ name: '', dietary_type: 'VEG', price_rupees: 0, is_default: false, is_available: true }]);
    setDialogOpen(true);
  }

  function openEdit(g: AddonGroupDto) {
    const existing = bundle.addon_items
      .filter((a) => a.group_id === g.id)
      .sort((a, b) => a.display_order - b.display_order);
    setEditing(g);
    setName(g.name);
    setMinSelect(g.min_select);
    setMaxSelect(g.max_select);
    setAllowMultiple(g.allow_multiple_per_option);
    setMaxQtyPerOption(Math.max(1, g.max_qty_per_option));
    setItems(
      existing.length > 0
        ? existing.map((a) => ({
            id: a.id,
            name: a.name,
            dietary_type: a.dietary_type,
            price_rupees: a.price_minor / 100,
            is_default: a.is_default,
            is_available: a.is_available,
          }))
        : [{ name: '', dietary_type: 'VEG', price_rupees: 0, is_default: false, is_available: true }],
    );
    setDialogOpen(true);
  }

  async function saveGroup() {
    if (name.trim().length < 2) {
      toast({ type: 'error', body: 'Add-on group name must be at least 2 characters.' });
      return;
    }
    const cleanItems = items
      .filter((it) => it.name.trim().length > 0)
      .map((it, idx) => ({
        id: it.id,
        name: it.name.trim(),
        dietary_type: it.dietary_type,
        price_minor: Math.max(0, Math.round((Number(it.price_rupees) || 0) * 100)),
        is_default: it.is_default,
        is_available: it.is_available,
        display_order: idx + 1,
      }));
    setBusy(true);
    try {
      const path = editing
        ? `/api/v1/addon-groups/${editing.id}`
        : `/api/v1/outlets/${outletId}/addon-groups`;
      await api.request(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({
          name: name.trim(),
          min_select: Math.max(0, minSelect),
          max_select: Math.max(0, maxSelect),
          allow_multiple_per_option: allowMultiple,
          max_qty_per_option: allowMultiple ? Math.max(1, maxQtyPerOption) : 1,
          items: cleanItems,
        }),
      });
      setDialogOpen(false);
      toast({ type: 'info', body: editing ? 'Add-on group updated.' : 'Add-on group created.' });
      await onReload();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Failed to save add-on group' });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/addon-groups/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      toast({ type: 'info', body: 'Add-on group deleted.' });
      await onReload();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  async function toggleAddonStock(ai: AddonItemDto, nextAvail: boolean, preset: '2h' | '4h' | 'tomorrow6am' | 'manual' = 'manual') {
    try {
      await api.request(`/api/v1/outlets/${outletId}/addon-items/${ai.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          is_available: nextAvail,
          auto_turn_on_at: nextAvail ? null : presetToIso(preset),
        }),
      });
      await onReload();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Stock update failed' });
    }
  }

  return (
    <VStack gap={4} width="100%">
      <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={2}>
        <VStack gap={0.5}>
          <Heading level={4}>Add-on Groups</Heading>
          <Text size="sm" color="secondary">
            Build reusable groups like Toppings, Crust, or Extra Dips and link them to dishes or specific variations.
          </Text>
        </VStack>
        <Button
          label="New Add-on Group"
          variant="primary"
          size="sm"
          icon={<Icon icon={Plus} size="sm" />}
          onClick={openCreate}
        />
      </HStack>

      {bundle.addon_groups.length === 0 ? (
        <EmptyState
          title="No add-on groups yet"
          description="Create reusable add-on groups such as Extra Toppings, Sauces, or Beverage Upgrades."
          icon={<Icon icon={Layers} size="lg" />}
          actions={<Button label="Create Add-on Group" variant="primary" onClick={openCreate} />}
        />
      ) : (
        <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={3} width="100%">
          {bundle.addon_groups.map((g) => {
            const groupItems = bundle.addon_items
              .filter((a) => a.group_id === g.id)
              .sort((a, b) => a.display_order - b.display_order);
            const usedCount = usageByGroup[g.id] ?? 0;
            return (
              <Card key={g.id} padding={4}>
                <VStack gap={3} width="100%">
                  <HStack justify="between" vAlign="start" width="100%" gap={2}>
                    <VStack gap={0.5}>
                      <Heading level={5}>{g.name}</Heading>
                      <Text size="xsm" color="secondary">
                        {g.min_select > 0 ? `Min ${g.min_select}` : 'Optional'}
                        {g.max_select > 0 ? ` · Max ${g.max_select}` : ' · Unlimited'}
                        {g.allow_multiple_per_option ? ` · Qty up to ${g.max_qty_per_option}` : ''}
                        {usedCount > 0 ? ` · Linked (${usedCount})` : ''}
                      </Text>
                    </VStack>
                    <HStack gap={1}>
                      <IconButton
                        icon={<Icon icon={Edit3} size="sm" />}
                        label={`Edit ${g.name}`}
                        size="sm"
                        variant="ghost"
                        onClick={() => openEdit(g)}
                      />
                      <IconButton
                        icon={<Icon icon={Trash2} size="sm" />}
                        label={`Delete ${g.name}`}
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteTarget(g)}
                      />
                    </HStack>
                  </HStack>

                  {groupItems.length === 0 ? (
                    <Text size="sm" color="secondary">No options added yet.</Text>
                  ) : (
                    <VStack gap={2} width="100%">
                      {groupItems.map((ai) => (
                        <HStack key={ai.id} justify="between" vAlign="center" width="100%" gap={2}>
                          <HStack gap={2} vAlign="center">
                            <StatusDot
                              variant={ai.dietary_type === 'VEG' ? 'success' : ai.dietary_type === 'EGG' ? 'warning' : 'error'}
                              label={ai.dietary_type}
                            />
                            <Text size="sm" color={ai.is_available ? 'primary' : 'secondary'}>
                              {ai.name}{ai.is_default ? ' (Default)' : ''}
                            </Text>
                          </HStack>
                          <HStack gap={2} vAlign="center">
                            <Text size="sm" hasTabularNumbers>
                              {ai.price_minor > 0 ? `+${formatINR(ai.price_minor)}` : 'Free'}
                            </Text>
                            <Switch
                              label={ai.is_available ? 'In stock' : '86'}
                              isLabelHidden
                              value={ai.is_available}
                              onChange={(checked) => void toggleAddonStock(ai, checked, 'manual')}
                            />
                          </HStack>
                        </HStack>
                      ))}
                    </VStack>
                  )}
                </VStack>
              </Card>
            );
          })}
        </Grid>
      )}

      <FormDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New Add-on Group'}
        subtitle="Configure selection rules and reusable add-on items."
        width={680}
        submitLabel={editing ? 'Save Changes' : 'Create Group'}
        isSubmitting={busy}
        onSubmit={() => void saveGroup()}
      >
        <FormLayout>
          <VStack gap={4} width="100%">
            <TextInput
              label="Group Name"
              isRequired
              placeholder="e.g. Pizza Toppings, Choice of Dip"
              value={name}
              onChange={setName}
            />
            <Grid columns={{ minWidth: 130, max: 3, repeat: 'fit' }} gap={3}>
              <NumberInput label="Min Select" value={minSelect} min={0} max={20} onChange={(v) => setMinSelect(v ?? 0)} />
              <NumberInput label="Max Select (0 = ∞)" value={maxSelect} min={0} max={50} onChange={(v) => setMaxSelect(v ?? 0)} />
              {allowMultiple && (
                <NumberInput label="Max Qty / Option" value={maxQtyPerOption} min={1} max={20} onChange={(v) => setMaxQtyPerOption(v ?? 1)} />
              )}
            </Grid>
            <CheckboxInput
              label="Allow multiple quantities of the same add-on (e.g. 2× Extra Cheese)"
              value={allowMultiple}
              onChange={setAllowMultiple}
            />

            <VStack gap={2} width="100%">
              <HStack justify="between" vAlign="center" width="100%">
                <Text weight="semibold" size="sm">Add-on Items</Text>
                <Button
                  label="Add Option"
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={Plus} size="sm" />}
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      { name: '', dietary_type: 'VEG', price_rupees: 0, is_default: false, is_available: true },
                    ])
                  }
                />
              </HStack>
              {items.map((row, idx) => (
                <HStack key={idx} gap={2} vAlign="end" width="100%" wrap="wrap">
                  <StackItem size="fill">
                    <TextInput
                      label="Option Name"
                      isLabelHidden={idx > 0}
                      placeholder="e.g. Extra Cheese"
                      value={row.name}
                      onChange={(val) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, name: val } : r)))}
                    />
                  </StackItem>
                  <Selector
                    label="Type"
                    isLabelHidden={idx > 0}
                    options={DIETARY_OPTIONS}
                    value={row.dietary_type}
                    onChange={(val) =>
                      val &&
                      setItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, dietary_type: val as 'VEG' | 'NON_VEG' | 'EGG' } : r)),
                      )
                    }
                  />
                  <NumberInput
                    label="Price (₹)"
                    isLabelHidden={idx > 0}
                    value={row.price_rupees}
                    min={0}
                    onChange={(val) =>
                      setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, price_rupees: val ?? 0 } : r)))
                    }
                  />
                  <CheckboxInput
                    label="Default"
                    value={row.is_default}
                    onChange={(val) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, is_default: val } : r)))}
                  />
                  <IconButton
                    icon={<Icon icon={Trash2} size="sm" />}
                    label="Remove option"
                    variant="ghost"
                    size="sm"
                    isDisabled={items.length <= 1}
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  />
                </HStack>
              ))}
            </VStack>
          </VStack>
        </FormLayout>
      </FormDialog>

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description="This removes the add-on group and unlinks it from all dishes and variations in this outlet."
        actionLabel="Delete Group"
        actionVariant="destructive"
        isActionLoading={busy}
        onAction={() => void confirmDelete()}
      />
    </VStack>
  );
}
