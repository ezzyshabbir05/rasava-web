import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { BookOpenText, Edit3, Plus, Search, Send, Trash2 } from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  ApiError,
  formatINR,
  type CatalogBundleDto,
  type FloorSectionDto,
  type MenuCategoryDto,
  type ModifierGroupDto,
  type OutletMergedMenuItemDto,
  type RasavaApiClient,
  type TablesBundleDto,
  type TaxGroupDto,
} from '../../lib/index.ts';

const DIETARY_OPTIONS = [
  { value: 'VEG', label: 'Vegetarian (VEG)' },
  { value: 'NON_VEG', label: 'Non-Vegetarian (NON-VEG)' },
  { value: 'EGG', label: 'Egg (EGG)' },
];

const OVERRIDE_CHANNELS = [
  { code: 'TAKEAWAY', label: 'Takeaway / Parcel' },
  { code: 'DELIVERY', label: 'Delivery' },
];

type PendingDelete =
  | { kind: 'category'; target: MenuCategoryDto }
  | { kind: 'item'; target: OutletMergedMenuItemDto };

export function MenuPanel({ api, outletId }: { api: RasavaApiClient; outletId: string }) {
  const toast = useToast();
  const [bundle, setBundle] = useState<CatalogBundleDto>({ categories: [], items: [], price_overrides: [] });
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [busy, setBusy] = useState(false);

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategoryDto | null>(null);
  const [catName, setCatName] = useState('');
  const [catOrder, setCatOrder] = useState(1);

  // Item modal
  const [itemOpen, setItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<OutletMergedMenuItemDto | null>(null);
  const [itemCatId, setItemCatId] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [itemDietary, setItemDietary] = useState('VEG');
  const [itemPriceRs, setItemPriceRs] = useState('0');
  const [itemContainerRs, setItemContainerRs] = useState('0');
  const [itemHsn, setItemHsn] = useState('');
  const [itemStation, setItemStation] = useState('KITCHEN');
  const [itemTaxId, setItemTaxId] = useState('');
  const [itemModifiers, setItemModifiers] = useState<ModifierGroupDto[]>([]);

  // Outlet Override + Area & Channel Pricing modal
  const [overrideItem, setOverrideItem] = useState<OutletMergedMenuItemDto | null>(null);
  const [ovPriceRs, setOvPriceRs] = useState('');
  const [ovTaxId, setOvTaxId] = useState('');
  const [ovStation, setOvStation] = useState('');
  const [ovAvailable, setOvAvailable] = useState(true);
  const [sectionPrices, setSectionPrices] = useState<Record<string, string>>({});
  const [channelPrices, setChannelPrices] = useState<Record<string, string>>({});

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const load = useCallback(async () => {
    try {
      const [menuRes, tgRes, flRes] = await Promise.all([
        api.request<CatalogBundleDto>(`/api/v1/outlets/${outletId}/menu`),
        api.request<TaxGroupDto[]>('/api/v1/tax-groups'),
        api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`),
      ]);
      setBundle(menuRes);
      setTaxGroups(tgRes);
      setSections(flRes.sections);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load menu catalog' });
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    setOverrideItem(null);
    void load();
  }, [load, outletId]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.items.filter((i) => {
      if (selectedCat !== 'all' && i.category_id !== selectedCat) return false;
      if (stockFilter === 'in' && !i.is_available) return false;
      if (stockFilter === 'out' && i.is_available) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        (i.short_code?.toLowerCase().includes(q) ?? false) ||
        i.category_name.toLowerCase().includes(q)
      );
    });
  }, [bundle.items, search, selectedCat, stockFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filteredItems.length / pageSize)));
  const pagedItems = useMemo(
    () => paginateData(filteredItems, safePage, pageSize),
    [filteredItems, safePage, pageSize],
  );

  function openNewCategory() {
    setEditingCat(null);
    setCatName('');
    setCatOrder(bundle.categories.length + 1);
    setCatOpen(true);
  }

  function openEditCategory(cat: MenuCategoryDto) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatOrder(cat.display_order);
    setCatOpen(true);
  }

  function openNewItem() {
    setEditingItem(null);
    setItemCatId(selectedCat !== 'all' ? selectedCat : bundle.categories[0]?.id ?? '');
    setItemName('');
    setItemCode('');
    setItemDietary('VEG');
    setItemPriceRs('0');
    setItemContainerRs('0');
    setItemHsn('');
    setItemStation('KITCHEN');
    setItemTaxId(taxGroups.find((t) => t.is_default)?.id ?? taxGroups[0]?.id ?? '');
    setItemModifiers([]);
    setItemOpen(true);
  }

  function openEditItem(item: OutletMergedMenuItemDto) {
    setEditingItem(item);
    setItemCatId(item.category_id);
    setItemName(item.name);
    setItemCode(item.short_code || '');
    setItemDietary(item.dietary_type);
    setItemPriceRs((item.base_price_minor / 100).toFixed(2));
    setItemContainerRs((item.container_charge_minor / 100).toFixed(2));
    setItemHsn(item.hsn_sac_code || '');
    setItemStation(item.kitchen_station);
    setItemTaxId(item.tax_group_id || '');
    setItemModifiers(item.modifiers_json || []);
    setItemOpen(true);
  }

  function openOverride(item: OutletMergedMenuItemDto) {
    setOverrideItem(item);
    setOvPriceRs(item.effective_price_minor !== item.base_price_minor ? (item.effective_price_minor / 100).toFixed(2) : '');
    setOvTaxId('');
    setOvStation('');
    setOvAvailable(item.is_available);
    const secMap: Record<string, string> = {};
    const chMap: Record<string, string> = {};
    for (const po of bundle.price_overrides) {
      if (po.item_id !== item.id) continue;
      if (po.section_id) {
        secMap[po.section_id] = (po.price_minor / 100).toFixed(2);
      } else if (po.channel_code) {
        chMap[po.channel_code.toUpperCase()] = (po.price_minor / 100).toFixed(2);
      }
    }
    setSectionPrices(secMap);
    setChannelPrices(chMap);
  }

  function updateModifierGroup(gi: number, patch: Partial<ModifierGroupDto>) {
    setItemModifiers((prev) => prev.map((g, idx) => (idx === gi ? { ...g, ...patch } : g)));
  }

  function addModifierOption(gi: number) {
    setItemModifiers((prev) =>
      prev.map((g, idx) =>
        idx === gi ? { ...g, options: [...g.options, { name: '', price_delta_minor: 0 }] } : g,
      ),
    );
  }

  function updateModifierOption(gi: number, oi: number, name: string, priceRs: string) {
    const deltaMinor = Math.max(0, Math.round((Number(priceRs) || 0) * 100));
    setItemModifiers((prev) =>
      prev.map((g, idx) =>
        idx === gi
          ? {
              ...g,
              options: g.options.map((opt, oidx) =>
                oidx === oi ? { ...opt, name, price_delta_minor: deltaMinor } : opt,
              ),
            }
          : g,
      ),
    );
  }

  function removeModifierOption(gi: number, oi: number) {
    setItemModifiers((prev) =>
      prev.map((g, idx) =>
        idx === gi ? { ...g, options: g.options.filter((_, oidx) => oidx !== oi) } : g,
      ),
    );
  }

  async function handleSaveCategory() {
    setBusy(true);
    try {
      const body = JSON.stringify({ name: catName.trim(), display_order: catOrder, is_active: true });
      if (editingCat) {
        await api.request(`/api/v1/catalog/categories/${editingCat.id}`, { method: 'PATCH', body });
      } else {
        await api.request('/api/v1/catalog/categories', { method: 'POST', body });
      }
      setCatOpen(false);
      setEditingCat(null);
      setCatName('');
      await load();
      toast({ type: 'info', body: 'Category saved & pushed to outlets.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveItem() {
    setBusy(true);
    try {
      const sanitizedModifiers = itemModifiers
        .filter((g) => g.name.trim() !== '')
        .map((g) => {
          const minSelect = Math.max(0, g.min_select || 0);
          const maxSelect = Math.max(minSelect || 1, g.max_select || 1);
          return {
            name: g.name.trim(),
            min_select: minSelect,
            max_select: maxSelect,
            options: g.options
              .filter((o) => o.name.trim() !== '')
              .map((o) => ({ name: o.name.trim(), price_delta_minor: Math.max(0, o.price_delta_minor || 0) })),
          };
        });
      const body = JSON.stringify({
        category_id: itemCatId,
        name: itemName.trim(),
        short_code: itemCode.trim() || null,
        dietary_type: itemDietary,
        base_price_minor: Math.max(0, Math.round((Number(itemPriceRs) || 0) * 100)),
        container_charge_minor: Math.max(0, Math.round((Number(itemContainerRs) || 0) * 100)),
        tax_group_id: itemTaxId || null,
        hsn_sac_code: itemHsn.trim() || null,
        kitchen_station: itemStation.trim() || 'KITCHEN',
        modifiers_json: sanitizedModifiers,
        is_active: true,
      });
      if (editingItem) {
        await api.request(`/api/v1/catalog/items/${editingItem.id}`, { method: 'PATCH', body });
      } else {
        await api.request('/api/v1/catalog/items', { method: 'POST', body });
      }
      setItemOpen(false);
      await load();
      toast({ type: 'info', body: editingItem ? 'Menu item updated & synced.' : 'Menu item added & synced.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveOverrides() {
    if (!overrideItem) return;
    setBusy(true);
    try {
      const hasPrice = ovPriceRs.trim() !== '';
      const hasTax = ovTaxId !== '';
      const hasStation = ovStation.trim() !== '';
      await api.request(`/api/v1/outlets/${outletId}/items/${overrideItem.id}/override`, {
        method: 'PUT',
        body: JSON.stringify({
          price_minor: hasPrice ? Math.max(0, Math.round(Number(ovPriceRs) * 100)) : undefined,
          clear_price: !hasPrice,
          tax_group_id: hasTax ? ovTaxId : undefined,
          clear_tax_group: !hasTax,
          kitchen_station: hasStation ? ovStation.trim() : undefined,
          clear_station: !hasStation,
          is_available: ovAvailable,
        }),
      });
      const sectionOverrides = Object.entries(sectionPrices)
        .filter(([, val]) => val.trim() !== '' && !Number.isNaN(Number(val)))
        .map(([section_id, val]) => ({
          section_id,
          price_minor: Math.max(0, Math.round(Number(val) * 100)),
        }));
      const channelOverrides = Object.entries(channelPrices)
        .filter(([, val]) => val.trim() !== '' && !Number.isNaN(Number(val)))
        .map(([channel_code, val]) => ({
          channel_code,
          price_minor: Math.max(0, Math.round(Number(val) * 100)),
        }));
      await api.request(`/api/v1/outlets/${outletId}/items/${overrideItem.id}/prices`, {
        method: 'PUT',
        body: JSON.stringify({ overrides: [...sectionOverrides, ...channelOverrides] }),
      });
      setOverrideItem(null);
      await load();
      toast({ type: 'info', body: 'Outlet overrides saved & synced.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Override save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      if (pendingDelete.kind === 'category') {
        await api.request(`/api/v1/catalog/categories/${pendingDelete.target.id}`, { method: 'DELETE' });
        if (selectedCat === pendingDelete.target.id) {
          setSelectedCat('all');
        }
        toast({ type: 'info', body: `Deleted category "${pendingDelete.target.name}".` });
      } else {
        await api.request(`/api/v1/catalog/items/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: `Deleted "${pendingDelete.target.name}".` });
      }
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle86(item: OutletMergedMenuItemDto, nextAvail: boolean) {
    try {
      await api.request(`/api/v1/outlets/${outletId}/items/${item.id}/override`, {
        method: 'PUT',
        body: JSON.stringify({ is_available: nextAvail }),
      });
      await load();
      toast({ type: 'info', body: `${item.name} marked ${nextAvail ? 'In Stock' : 'Out of Stock (86)'}.` });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Toggle failed' });
    }
  }

  const columns: TableColumn<OutletMergedMenuItemDto>[] = [
    {
      key: 'name',
      header: 'Dish',
      width: proportional(1.4, { minWidth: 200 }),
      renderCell: (i) => (
        <VStack gap={0.5}>
          <HStack gap={1.5} vAlign="center">
            <Badge
              label={i.dietary_type === 'NON_VEG' ? 'NV' : i.dietary_type === 'EGG' ? 'EGG' : 'VEG'}
              variant={i.dietary_type === 'NON_VEG' ? 'error' : i.dietary_type === 'EGG' ? 'warning' : 'success'}
            />
            <Text weight="semibold">{i.name}</Text>
            {i.short_code && <Text type="code" size="sm">#{i.short_code}</Text>}
          </HStack>
          <Text type="supporting" color="secondary">{i.category_name} · {i.kitchen_station}</Text>
        </VStack>
      ),
    },
    {
      key: 'effective_price_minor',
      header: 'Price',
      width: pixel(135),
      renderCell: (i) => (
        <VStack gap={0.5}>
          <Text weight="semibold">{formatINR(i.effective_price_minor)}</Text>
          {i.effective_price_minor !== i.base_price_minor && (
            <Token label={`Base ${formatINR(i.base_price_minor)}`} color="blue" size="sm" />
          )}
        </VStack>
      ),
    },
    {
      key: 'is_available',
      header: 'Stock (86)',
      width: pixel(120),
      renderCell: (i) => (
        <Switch
          label={i.is_available ? 'In' : '86'}
          value={i.is_available}
          onChange={(checked) => void handleToggle86(i, checked)}
        />
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      width: pixel(210),
      align: 'end',
      renderCell: (i) => (
        <HStack gap={1} justify="end" vAlign="center">
          <Button label="Edit" size="sm" variant="ghost" icon={<Icon icon={Edit3} size="sm" />} onClick={() => openEditItem(i)} />
          <Button label="Overrides" size="sm" variant="secondary" onClick={() => openOverride(i)} />
          <IconButton
            label={`Delete ${i.name}`}
            size="sm"
            variant="ghost"
            icon={<Icon icon={Trash2} size="sm" />}
            onClick={() => setPendingDelete({ kind: 'item', target: i })}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <VStack gap={0.5}>
          <HStack gap={2} vAlign="center">
            <Heading level={4}>Master Menu Catalog</Heading>
            <Badge label={`${bundle.items.length} items`} variant="neutral" />
          </HStack>
          <Text size="sm" color="secondary">
            Changes push in real time over SSE to every linked Master Station.
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button
            label="Push to All Outlets"
            variant="secondary"
            size="sm"
            icon={<Icon icon={Send} size="sm" />}
            clickAction={async () => {
              const res = await api.request<{ pushed_outlets: number }>('/api/v1/catalog/bulk-push', {
                method: 'POST',
                body: '{}',
              });
              toast({ type: 'info', body: `Pushed menu to ${res.pushed_outlets} outlet(s).` });
            }}
          />
          <Button
            label="Add Category"
            variant="secondary"
            size="sm"
            icon={<Icon icon={Plus} size="sm" />}
            onClick={openNewCategory}
          />
          <Button
            label="Add Dish"
            variant="primary"
            size="sm"
            icon={<Icon icon={Plus} size="sm" />}
            isDisabled={bundle.categories.length === 0}
            onClick={openNewItem}
          />
        </HStack>
      </HStack>

      {bundle.categories.length > 0 && (
        <Section variant="section" padding={4}>
          <VStack gap={2}>
            <Text weight="semibold" size="sm">Categories ({bundle.categories.length})</Text>
            <HStack gap={2} wrap="wrap">
              {bundle.categories.map((cat) => (
                <Card key={cat.id} variant="muted" padding={2}>
                  <HStack gap={1} vAlign="center">
                    <Button
                      label={cat.name}
                      size="sm"
                      variant={selectedCat === cat.id ? 'primary' : 'ghost'}
                      onClick={() => {
                        setSelectedCat(selectedCat === cat.id ? 'all' : cat.id);
                        setPage(1);
                      }}
                    />
                    <IconButton
                      label={`Edit ${cat.name}`}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Edit3} size="sm" />}
                      onClick={() => openEditCategory(cat)}
                    />
                    <IconButton
                      label={`Delete ${cat.name}`}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Trash2} size="sm" />}
                      onClick={() => setPendingDelete({ kind: 'category', target: cat })}
                    />
                  </HStack>
                </Card>
              ))}
            </HStack>
          </VStack>
        </Section>
      )}

      <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <SegmentedControl
          label="Stock filter"
          size="sm"
          value={stockFilter}
          onChange={(v) => {
            setStockFilter(v as 'all' | 'in' | 'out');
            setPage(1);
          }}
        >
          <SegmentedControlItem label="All" value="all" />
          <SegmentedControlItem label="In Stock" value="in" />
          <SegmentedControlItem label="86'd" value="out" />
        </SegmentedControl>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Selector
            label="Category"
            isLabelHidden
            size="sm"
            options={[
              { value: 'all', label: `All Categories (${bundle.categories.length})` },
              ...bundle.categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={selectedCat}
            onChange={(v) => {
              setSelectedCat(v || 'all');
              setPage(1);
            }}
          />
          <TextInput
            label="Search dishes"
            isLabelHidden
            type="search"
            size="sm"
            startIcon={Search}
            hasClear
            width={220}
            placeholder="Dish name or #code"
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
          />
        </HStack>
      </HStack>

      {bundle.categories.length === 0 ? (
        <EmptyState
          title="No Menu Categories Yet"
          description="Create your first category (e.g. Starters, Main Course, Beverages) to start building your Master Menu."
          icon={<Icon icon={BookOpenText} size="lg" />}
          actions={<Button label="Create First Category" variant="primary" onClick={openNewCategory} />}
        />
      ) : (
        <Section variant="section" padding={0}>
          <Table<OutletMergedMenuItemDto> data={pagedItems} columns={columns} idKey="id" hasHover />
          <TablePagination
            page={safePage}
            pageSize={pageSize}
            totalItems={filteredItems.length}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        </Section>
      )}

      {/* Category Modal */}
      <FormDialog
        isOpen={catOpen}
        onClose={() => setCatOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Category'}
        width={400}
        submitLabel="Save"
        isSubmitting={busy}
        onSubmit={() => void handleSaveCategory()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <TextInput label="Category Name" isRequired value={catName} onChange={setCatName} placeholder="Starters" />
            <NumberInput label="Display Order" value={catOrder} onChange={(v) => setCatOrder(v ?? 1)} min={0} max={999} />
          </VStack>
        </FormLayout>
      </FormDialog>

      {/* Item Modal */}
      <FormDialog
        isOpen={itemOpen}
        onClose={() => setItemOpen(false)}
        title={editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
        width={640}
        submitLabel="Save Dish"
        isSubmitting={busy}
        onSubmit={() => void handleSaveItem()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
              <Selector
                label="Category"
                options={bundle.categories.map((c) => ({ value: c.id, label: c.name }))}
                value={itemCatId}
                onChange={(v) => v && setItemCatId(v)}
              />
              <Selector label="Dietary Type" options={DIETARY_OPTIONS} value={itemDietary} onChange={(v) => v && setItemDietary(v)} />
              <TextInput label="Dish Name" isRequired value={itemName} onChange={setItemName} placeholder="Paneer Tikka" />
              <TextInput label="Short Code (e.g. 101)" isOptional value={itemCode} onChange={setItemCode} />
              <TextInput label="Base Price (₹)" isRequired value={itemPriceRs} onChange={setItemPriceRs} placeholder="0.00" />
              <TextInput label="Container Charge (₹)" isOptional value={itemContainerRs} onChange={setItemContainerRs} placeholder="0.00" />
              <TextInput label="Kitchen Station" value={itemStation} onChange={setItemStation} placeholder="KITCHEN / TANDOOR / BAR" />
              <TextInput label="HSN / SAC Code" isOptional value={itemHsn} onChange={setItemHsn} />
            </Grid>
            <Selector
              label="Tax Group"
              options={[
                { value: '', label: 'None / Default' },
                ...taxGroups.map((t) => ({ value: t.id, label: `${t.name} (${t.tax_regime})` })),
              ]}
              value={itemTaxId}
              onChange={(v) => setItemTaxId(v || '')}
            />
            <Divider />
            <HStack justify="between" vAlign="center" width="100%">
              <Text weight="semibold" size="sm">Variations / Add-on Groups ({itemModifiers.length})</Text>
              <Button
                label="Add Group"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setItemModifiers([
                    ...itemModifiers,
                    { name: 'Portion Size', min_select: 0, max_select: 1, options: [{ name: 'Regular', price_delta_minor: 0 }] },
                  ])
                }
              />
            </HStack>
            {itemModifiers.map((g, gi) => (
              <Card key={gi} variant="muted" padding={3}>
                <VStack gap={2}>
                  <HStack justify="between" vAlign="end" gap={2} wrap="wrap">
                    <TextInput
                      label="Group Name"
                      value={g.name}
                      onChange={(v) => updateModifierGroup(gi, { name: v })}
                    />
                    <NumberInput
                      label="Min"
                      value={g.min_select}
                      onChange={(v) => updateModifierGroup(gi, { min_select: Math.max(0, v ?? 0) })}
                      min={0}
                      max={20}
                    />
                    <NumberInput
                      label="Max"
                      value={g.max_select}
                      onChange={(v) => updateModifierGroup(gi, { max_select: Math.max(1, v ?? 1) })}
                      min={1}
                      max={20}
                    />
                    <Button
                      label="Remove Group"
                      size="sm"
                      variant="ghost"
                      onClick={() => setItemModifiers(itemModifiers.filter((_, idx) => idx !== gi))}
                    />
                  </HStack>
                  <VStack gap={1.5}>
                    {g.options.map((opt, oi) => (
                      <HStack key={oi} gap={2} vAlign="end" wrap="wrap">
                        <TextInput
                          label={`Option ${oi + 1}`}
                          placeholder="Half / Full / Extra Cheese"
                          value={opt.name}
                          onChange={(v) => updateModifierOption(gi, oi, v, (opt.price_delta_minor / 100).toFixed(2))}
                        />
                        <TextInput
                          label="Price Δ (₹)"
                          placeholder="0.00"
                          value={(opt.price_delta_minor / 100).toFixed(2)}
                          onChange={(v) => updateModifierOption(gi, oi, opt.name, v)}
                        />
                        <IconButton
                          label={`Remove option ${oi + 1}`}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={Trash2} size="sm" />}
                          onClick={() => removeModifierOption(gi, oi)}
                        />
                      </HStack>
                    ))}
                    <HStack justify="start">
                      <Button
                        label="Add Option"
                        size="sm"
                        variant="secondary"
                        icon={<Icon icon={Plus} size="sm" />}
                        onClick={() => addModifierOption(gi)}
                      />
                    </HStack>
                  </VStack>
                </VStack>
              </Card>
            ))}
          </VStack>
        </FormLayout>
      </FormDialog>

      {/* Outlet Override, Area & Channel Pricing Modal */}
      <FormDialog
        isOpen={Boolean(overrideItem)}
        onClose={() => setOverrideItem(null)}
        title={`Outlet Overrides — ${overrideItem?.name || ''}`}
        subtitle="Leave fields blank to clear override and inherit the Master Menu default."
        width={520}
        submitLabel="Save Overrides"
        isSubmitting={busy}
        onSubmit={() => void handleSaveOverrides()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <TextInput label="Custom Outlet Price (₹)" isOptional value={ovPriceRs} onChange={setOvPriceRs} placeholder="Inherit master price" />
            <Selector
              label="Tax Group Override"
              options={[
                { value: '', label: 'Inherit Master Tax Group' },
                ...taxGroups.map((t) => ({ value: t.id, label: `${t.name} (${t.tax_regime})` })),
              ]}
              value={ovTaxId}
              onChange={(v) => setOvTaxId(v || '')}
            />
            <TextInput label="Kitchen Station Override" isOptional value={ovStation} onChange={setOvStation} placeholder="Inherit master station" />
            <Switch label="Available in Stock (uncheck to 86)" value={ovAvailable} onChange={setOvAvailable} />
            {sections.length > 0 && (
              <>
                <Divider />
                <Text weight="semibold" size="sm">Area / Section Price Overrides (₹)</Text>
                <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={2}>
                  {sections.map((s) => (
                    <TextInput
                      key={s.id}
                      label={s.name}
                      isOptional
                      value={sectionPrices[s.id] || ''}
                      onChange={(v) => setSectionPrices({ ...sectionPrices, [s.id]: v })}
                      placeholder="Default"
                    />
                  ))}
                </Grid>
              </>
            )}
            <Divider />
            <Text weight="semibold" size="sm">Channel Price Overrides (₹)</Text>
            <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={2}>
              {OVERRIDE_CHANNELS.map((ch) => (
                <TextInput
                  key={ch.code}
                  label={ch.label}
                  isOptional
                  value={channelPrices[ch.code] || ''}
                  onChange={(v) => setChannelPrices({ ...channelPrices, [ch.code]: v })}
                  placeholder="Default"
                />
              ))}
            </Grid>
          </VStack>
        </FormLayout>
      </FormDialog>

      {/* Delete Confirmation Dialog */}
      <FormDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title={pendingDelete?.kind === 'category' ? 'Delete Category?' : 'Delete Menu Item?'}
        width={400}
        submitLabel="Delete"
        submitVariant="destructive"
        isSubmitting={busy}
        onSubmit={() => void handleConfirmDelete()}
      >
        <Text size="sm" color="secondary">
          {pendingDelete?.kind === 'category'
            ? `Remove "${pendingDelete.target.name}" from the Master Menu? Only empty categories can be deleted.`
            : `Permanently delete "${pendingDelete?.target.name || ''}" and sync the removal to linked POS terminals?`}
        </Text>
      </FormDialog>
    </VStack>
  );
}
