import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Edit3, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type CatalogBundleDto,
  type RasavaApiClient,
  type VariationGroupDto,
} from '../../../lib/index.ts';

export function VariationLibraryTab({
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
  const [editing, setEditing] = useState<VariationGroupDto | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VariationGroupDto | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [optionsText, setOptionsText] = useState('');

  function openCreate() {
    setEditing(null);
    setName('');
    setOptionsText('');
    setDialogOpen(true);
  }

  function openEdit(g: VariationGroupDto) {
    const opts = bundle.variation_group_options
      .filter((o) => o.group_id === g.id)
      .sort((a, b) => a.display_order - b.display_order)
      .map((o) => o.name)
      .join(', ');
    setEditing(g);
    setName(g.name);
    setOptionsText(opts);
    setDialogOpen(true);
  }

  async function saveTemplate() {
    if (name.trim().length < 2) {
      toast({ type: 'error', body: 'Template name must be at least 2 characters.' });
      return;
    }
    const options = optionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (options.length === 0) {
      toast({ type: 'error', body: 'Add at least one option (comma-separated).' });
      return;
    }
    setBusy(true);
    try {
      const path = editing
        ? `/api/v1/variation-groups/${editing.id}`
        : `/api/v1/outlets/${outletId}/variation-groups`;
      await api.request(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({ name: name.trim(), options }),
      });
      setDialogOpen(false);
      toast({ type: 'info', body: editing ? 'Variation template updated.' : 'Variation template created.' });
      await onReload();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/variation-groups/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      toast({ type: 'info', body: 'Variation template deleted.' });
      await onReload();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <VStack gap={4} width="100%">
      <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={2}>
        <VStack gap={0.5}>
          <Heading level={4}>Variation Templates</Heading>
          <Text size="sm" color="secondary">
            Save common option sets like Size (Regular, Medium, Large) or Portion (Half, Full) to apply quickly on dishes.
          </Text>
        </VStack>
        <Button
          label="New Template"
          variant="primary"
          size="sm"
          icon={<Icon icon={Plus} size="sm" />}
          onClick={openCreate}
        />
      </HStack>

      {bundle.variation_groups.length === 0 ? (
        <EmptyState
          title="No variation templates yet"
          description="Create reusable sets like Size, Portion, or Weight to speed up menu entry."
          icon={<Icon icon={SlidersHorizontal} size="lg" />}
          actions={<Button label="Create Template" variant="primary" onClick={openCreate} />}
        />
      ) : (
        <Grid columns={{ minWidth: 280, max: 3, repeat: 'fit' }} gap={3} width="100%">
          {bundle.variation_groups.map((g) => {
            const opts = bundle.variation_group_options
              .filter((o) => o.group_id === g.id)
              .sort((a, b) => a.display_order - b.display_order);
            return (
              <Card key={g.id} padding={4}>
                <VStack gap={2} width="100%">
                  <HStack justify="between" vAlign="center" width="100%">
                    <Heading level={5}>{g.name}</Heading>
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
                  <Text size="sm" color="secondary">
                    {opts.map((o) => o.name).join(' · ') || 'No options'}
                  </Text>
                </VStack>
              </Card>
            );
          })}
        </Grid>
      )}

      <FormDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New Variation Template'}
        subtitle="Enter comma-separated labels to apply quickly when editing dishes."
        width={480}
        submitLabel={editing ? 'Save Changes' : 'Create Template'}
        isSubmitting={busy}
        onSubmit={() => void saveTemplate()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <TextInput
              label="Template Name"
              isRequired
              placeholder="e.g. Portion, Pizza Size"
              value={name}
              onChange={setName}
            />
            <TextInput
              label="Options (comma-separated)"
              isRequired
              placeholder="e.g. Half, Full"
              value={optionsText}
              onChange={setOptionsText}
            />
          </VStack>
        </FormLayout>
      </FormDialog>

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description="Existing dish variations created from this template will remain untouched."
        actionLabel="Delete Template"
        actionVariant="destructive"
        isActionLoading={busy}
        onAction={() => void confirmDelete()}
      />
    </VStack>
  );
}
