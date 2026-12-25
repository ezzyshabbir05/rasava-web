import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Edit3, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import {
  ApiError,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
  type TablesBundleDto,
} from '../../lib/index.ts';

type PendingDelete =
  | { kind: 'section'; target: FloorSectionDto; tableCount: number }
  | { kind: 'table'; target: DiningTableDto };

export function FloorplanPanel({ api, outletId }: { api: RasavaApiClient; outletId: string }) {
  const toast = useToast();
  const [data, setData] = useState<TablesBundleDto>({ sections: [], tables: [] });
  const [busy, setBusy] = useState(false);

  // Add/Edit Section modal
  const [secOpen, setSecOpen] = useState(false);
  const [editingSec, setEditingSec] = useState<FloorSectionDto | null>(null);
  const [secName, setSecName] = useState('');
  const [secScEnabled, setSecScEnabled] = useState(false);
  const [secScPct, setSecScPct] = useState(5);

  // Bulk Add Tables modal
  const [bulkSec, setBulkSec] = useState<FloorSectionDto | null>(null);
  const [prefix, setPrefix] = useState('T');
  const [startNum, setStartNum] = useState(1);
  const [endNum, setEndNum] = useState(6);
  const [capacity, setCapacity] = useState(4);

  // Edit Table modal
  const [editingTable, setEditingTable] = useState<DiningTableDto | null>(null);
  const [tableSecId, setTableSecId] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [tableCap, setTableCap] = useState(4);

  // Delete Confirmation modal
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`);
      setData(res);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load floorplan' });
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    setEditingSec(null);
    setEditingTable(null);
    setBulkSec(null);
    setPendingDelete(null);
    void load();
  }, [load, outletId]);

  function openNewSection() {
    setEditingSec(null);
    setSecName('');
    setSecScEnabled(false);
    setSecScPct(5);
    setSecOpen(true);
  }

  function openEditSection(sec: FloorSectionDto) {
    setEditingSec(sec);
    setSecName(sec.name);
    setSecScEnabled(sec.service_charge_enabled);
    setSecScPct(sec.service_charge_bps / 100);
    setSecOpen(true);
  }

  function openEditTable(table: DiningTableDto) {
    setEditingTable(table);
    setTableSecId(table.section_id);
    setTableCode(table.table_code);
    setTableCap(table.capacity);
  }

  async function handleSaveSection(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: secName.trim(),
        service_charge_enabled: secScEnabled,
        service_charge_bps: secScEnabled ? Math.round(secScPct * 100) : 0,
        display_order: editingSec ? editingSec.display_order : data.sections.length + 1,
        is_active: true,
      };
      if (editingSec) {
        await api.request(`/api/v1/sections/${editingSec.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await api.request(`/api/v1/outlets/${outletId}/sections`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setSecOpen(false);
      setEditingSec(null);
      setSecName('');
      await load();
      toast({ type: 'info', body: editingSec ? 'Floor area updated & synced to POS.' : 'Floor area added & synced to POS.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Failed to save area' });
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkTables(e: FormEvent) {
    e.preventDefault();
    if (!bulkSec) return;
    setBusy(true);
    try {
      const res = await api.request<{ created: number }>(`/api/v1/outlets/${outletId}/tables/bulk`, {
        method: 'POST',
        body: JSON.stringify({
          section_id: bulkSec.id,
          prefix: prefix.trim().toUpperCase(),
          start_num: startNum,
          end_num: endNum,
          capacity,
        }),
      });
      setBulkSec(null);
      await load();
      toast({ type: 'info', body: `Added ${res.created} table(s) to ${bulkSec.name}.` });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Bulk add failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTable(e: FormEvent) {
    e.preventDefault();
    if (!editingTable) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/tables/${editingTable.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          section_id: tableSecId,
          table_code: tableCode.trim().toUpperCase(),
          capacity: tableCap,
          display_order: editingTable.display_order,
          is_active: true,
        }),
      });
      setEditingTable(null);
      await load();
      toast({ type: 'info', body: `Table ${tableCode.trim().toUpperCase()} updated & synced.` });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Failed to update table' });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      if (pendingDelete.kind === 'section') {
        await api.request(`/api/v1/sections/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: `Deleted floor area "${pendingDelete.target.name}".` });
      } else {
        await api.request(`/api/v1/tables/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: `Deleted table "${pendingDelete.target.table_code}".` });
      }
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <VStack gap={4}>
      <Section variant="section" padding={4}>
        <HStack justify="between" vAlign="center" wrap="wrap" gap={3}>
          <VStack gap={0.5}>
            <Heading level={4}>Areas & Dining Tables ({data.tables.length} tables)</Heading>
            <Text size="sm" color="secondary">
              Configure AC Dining, Rooftop, or Garden areas. Syncs instantly over SSE to the POS floor screen.
            </Text>
          </VStack>
          <Button
            label="Add Floor Area"
            variant="primary"
            size="sm"
            icon={<Icon icon={Plus} size="sm" />}
            onClick={openNewSection}
          />
        </HStack>
      </Section>

      {data.sections.length === 0 ? (
        <EmptyState
          title="No Floor Areas Configured"
          description="Add your first dining area (e.g. AC Dining, Rooftop) and batch-create tables."
          icon={<Icon icon={UtensilsCrossed} size="lg" />}
          actions={<Button label="Add First Area" variant="primary" onClick={openNewSection} />}
        />
      ) : (
        data.sections.map((sec) => {
          const secTables = data.tables.filter((t) => t.section_id === sec.id);
          return (
            <Section key={sec.id} variant="section" padding={4}>
              <VStack gap={3}>
                <HStack justify="between" vAlign="center" wrap="wrap" gap={2}>
                  <HStack gap={2} vAlign="center">
                    <Heading level={4}>{sec.name}</Heading>
                    <Badge label={`${secTables.length} tables`} variant="neutral" />
                    {sec.service_charge_enabled && (
                      <Badge label={`Service Chg ${(sec.service_charge_bps / 100).toFixed(1)}%`} variant="info" />
                    )}
                  </HStack>
                  <HStack gap={2} wrap="wrap">
                    <Button
                      label="Edit Area"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Edit3} size="sm" />}
                      onClick={() => openEditSection(sec)}
                    />
                    <Button
                      label="Quick Add Tables"
                      size="sm"
                      variant="secondary"
                      icon={<Icon icon={Plus} size="sm" />}
                      onClick={() => {
                        setBulkSec(sec);
                        setPrefix(sec.name.slice(0, 1).toUpperCase() || 'T');
                        setStartNum(1);
                        setEndNum(6);
                        setCapacity(4);
                      }}
                    />
                    <Button
                      label="Delete Area"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Trash2} size="sm" />}
                      onClick={() => setPendingDelete({ kind: 'section', target: sec, tableCount: secTables.length })}
                    />
                  </HStack>
                </HStack>

                <Grid columns={{ minWidth: 140, max: 6, repeat: 'fill' }} gap={2}>
                  {secTables.map((t) => (
                    <Card key={t.id} variant="muted" padding={3}>
                      <HStack justify="between" vAlign="center">
                        <VStack gap={0.5}>
                          <Text weight="bold">{t.table_code}</Text>
                          <Text type="supporting" color="secondary">{t.capacity} seats</Text>
                        </VStack>
                        <HStack gap={0.5}>
                          <Button
                            label=""
                            size="sm"
                            variant="ghost"
                            icon={<Icon icon={Edit3} size="sm" />}
                            onClick={() => openEditTable(t)}
                          />
                          <Button
                            label=""
                            size="sm"
                            variant="ghost"
                            icon={<Icon icon={Trash2} size="sm" />}
                            onClick={() => setPendingDelete({ kind: 'table', target: t })}
                          />
                        </HStack>
                      </HStack>
                    </Card>
                  ))}
                </Grid>
              </VStack>
            </Section>
          );
        })
      )}

      {/* Add / Edit Area Modal */}
      <Dialog isOpen={secOpen} onOpenChange={setSecOpen} width={420} purpose="form">
        <form onSubmit={handleSaveSection}>
          <FormLayout>
            <VStack gap={3}>
              <DialogHeader title={editingSec ? 'Edit Floor Area' : 'Add Floor Area'} onOpenChange={setSecOpen} />
              <TextInput label="Area Name" isRequired value={secName} onChange={setSecName} placeholder="AC Dining / Rooftop" />
              <Switch label="Enable Service Charge in this Area" value={secScEnabled} onChange={setSecScEnabled} />
              {secScEnabled && (
                <NumberInput label="Service Charge (%)" value={secScPct} onChange={(v) => setSecScPct(v ?? 0)} min={0} max={25} />
              )}
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setSecOpen(false)} />
                <Button type="submit" label={editingSec ? 'Save Changes' : 'Create Area'} variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      {/* Bulk Add Tables Modal */}
      <Dialog isOpen={Boolean(bulkSec)} onOpenChange={(o) => !o && setBulkSec(null)} width={420} purpose="form">
        <form onSubmit={handleBulkTables}>
          <FormLayout>
            <VStack gap={3}>
              <DialogHeader title={`Quick Add Tables — ${bulkSec?.name || ''}`} onOpenChange={(o) => !o && setBulkSec(null)} />
              <Grid columns={{ minWidth: 120, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput label="Prefix" value={prefix} onChange={(v) => setPrefix(v.toUpperCase())} placeholder="T" />
                <NumberInput label="Seats per Table" value={capacity} onChange={(v) => setCapacity(v ?? 4)} min={1} max={50} />
                <NumberInput label="Start Number" value={startNum} onChange={(v) => setStartNum(v ?? 1)} min={1} max={999} />
                <NumberInput label="End Number" value={endNum} onChange={(v) => setEndNum(v ?? 6)} min={1} max={999} />
              </Grid>
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setBulkSec(null)} />
                <Button type="submit" label="Add Tables" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      {/* Edit Table Modal */}
      <Dialog isOpen={Boolean(editingTable)} onOpenChange={(o) => !o && setEditingTable(null)} width={420} purpose="form">
        <form onSubmit={handleSaveTable}>
          <FormLayout>
            <VStack gap={3}>
              <DialogHeader title={`Edit Table — ${editingTable?.table_code || ''}`} onOpenChange={(o) => !o && setEditingTable(null)} />
              <Selector
                label="Floor Area"
                options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                value={tableSecId}
                onChange={(v) => v && setTableSecId(v)}
              />
              <Grid columns={{ minWidth: 120, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput label="Table Code" isRequired value={tableCode} onChange={(v) => setTableCode(v.toUpperCase())} />
                <NumberInput label="Seats" value={tableCap} onChange={(v) => setTableCap(v ?? 4)} min={1} max={50} />
              </Grid>
              <HStack justify="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setEditingTable(null)} />
                <Button type="submit" label="Save Table" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog isOpen={Boolean(pendingDelete)} onOpenChange={(o) => !o && setPendingDelete(null)} width={420} purpose="form">
        <VStack gap={3}>
          <DialogHeader
            title={pendingDelete?.kind === 'section' ? 'Delete Floor Area?' : 'Delete Dining Table?'}
            onOpenChange={(o) => !o && setPendingDelete(null)}
          />
          <Text size="sm" color="secondary">
            {pendingDelete?.kind === 'section'
              ? `Deleting "${pendingDelete.target.name}" will permanently delete all ${pendingDelete.tableCount} table(s) inside it and update linked POS terminals.`
              : `Permanently delete table "${pendingDelete?.target.table_code || ''}" and update linked POS terminals?`}
          </Text>
          <HStack justify="end" gap={2}>
            <Button label="Cancel" variant="secondary" onClick={() => setPendingDelete(null)} />
            <Button label="Delete" variant="primary" isLoading={busy} onClick={() => void handleConfirmDelete()} />
          </HStack>
        </VStack>
      </Dialog>
    </VStack>
  );
}
