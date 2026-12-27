import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
} from '@astryxdesign/core/DropdownMenu';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  BookOpenText,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  ApiError,
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  ORDER_TYPE_OPTIONS,
  formatINR,
  type CatalogBundleDto,
  type FloorSectionDto,
  type MenuCategoryDto,
  type MenuItemDto,
  type OutletDto,
  type RasavaApiClient,
  type TablesBundleDto,
  type TaxGroupDto,
} from '../../lib/index.ts';
import { AddonLibraryTab } from './menu/AddonLibraryTab.tsx';
import { CategoryEditorDialog } from './menu/CategoryEditorDialog.tsx';
import { ItemEditorDialog } from './menu/ItemEditorDialog.tsx';
import { VariationLibraryTab } from './menu/VariationLibraryTab.tsx';

type MenuTab = 'dishes' | 'addons' | 'variations';

type PendingDelete =
  | { kind: 'category'; target: MenuCategoryDto }
  | { kind: 'item'; target: MenuItemDto };

const EMPTY_BUNDLE: CatalogBundleDto = {
  categories: [],
  variation_groups: [],
  variation_group_options: [],
  addon_groups: [],
  addon_items: [],
  items: [],
  item_variations: [],
  item_addon_groups: [],
  item_variation_addon_groups: [],
  combo_groups: [],
  combo_group_items: [],
  price_overrides: [],
};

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

export function MenuPanel({
  api,
  outletId,
  outlets,
}: {
  api: RasavaApiClient;
  outletId: string;
  outlets: OutletDto[];
}) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<MenuTab>('dishes');
  const [bundle, setBundle] = useState<CatalogBundleDto>(EMPTY_BUNDLE);
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [dietFilter, setDietFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'out' | 'hidden'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Dialog states
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategoryDto | null>(null);
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDto | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copySourceOutletId, setCopySourceOutletId] = useState('');
  const [busy, setBusy] = useState(false);

  const otherOutlets = useMemo(
    () => outlets.filter((o) => o.id !== outletId),
    [outlets, outletId],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [menuRes, tgRes, floorRes] = await Promise.all([
        api.request<CatalogBundleDto>(`/api/v1/outlets/${outletId}/menu`),
        api.request<TaxGroupDto[]>('/api/v1/tax-groups').catch(() => [] as TaxGroupDto[]),
        api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/tables`).catch(() => ({ sections: [], tables: [] })),
      ]);
      setBundle(menuRes);
      setTaxGroups(tgRes);
      setSections(floorRes.sections ?? []);
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Failed to load outlet menu' });
    } finally {
      setLoading(false);
    }
  }, [api, outletId, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const categoryOptions = useMemo(() => {
    const out: Array<{ value: string; label: string }> = [
      { value: 'all', label: `All Categories (${bundle.categories.length})` },
    ];
    for (const c of bundle.categories) {
      const parent = c.parent_id ? bundle.categories.find((p) => p.id === c.parent_id) : undefined;
      out.push({ value: c.id, label: parent ? `${parent.name} → ${c.name}` : c.name });
    }
    return out;
  }, [bundle.categories]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.items.filter((i) => {
      if (catFilter !== 'all' && i.category_id !== catFilter) {
        const cat = bundle.categories.find((c) => c.id === i.category_id);
        if (cat?.parent_id !== catFilter) return false;
      }
      if (dietFilter !== 'all' && i.dietary_type !== dietFilter) return false;
      if (tagFilter !== 'all' && !(i.tags ?? []).includes(tagFilter)) return false;
      if (orderTypeFilter !== 'all' && !(i.order_types ?? []).includes(orderTypeFilter)) return false;
      if (stockFilter === 'in' && (!i.is_active || !i.is_available)) return false;
      if (stockFilter === 'out' && (!i.is_active || i.is_available)) return false;
      if (stockFilter === 'hidden' && i.is_active) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        (i.short_code?.toLowerCase().includes(q) ?? false) ||
        i.category_name.toLowerCase().includes(q)
      );
    });
  }, [bundle.categories, bundle.items, catFilter, dietFilter, orderTypeFilter, search, stockFilter, tagFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filteredItems.length / pageSize)));
  const pagedItems = useMemo(
    () => paginateData(filteredItems, safePage, pageSize),
    [filteredItems, pageSize, safePage],
  );

  function priceDisplay(item: MenuItemDto): string {
    if (item.is_open_price) return 'Open price';
    if (item.has_variations) {
      const vars = bundle.item_variations.filter((v) => v.item_id === item.id && v.is_active);
      if (vars.length > 0) {
        const min = Math.min(...vars.map((v) => v.price_minor));
        const max = Math.max(...vars.map((v) => v.price_minor));
        return min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}`;
      }
    }
    return formatINR(item.base_price_minor);
  }

  async function setAvailability(item: MenuItemDto, nextAvail: boolean, preset: '2h' | '4h' | 'tomorrow6am' | 'manual') {
    try {
      await api.request(`/api/v1/outlets/${outletId}/items/${item.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          is_available: nextAvail,
          auto_turn_on_at: nextAvail ? null : presetToIso(preset),
        }),
      });
      await loadAll();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Stock update failed' });
    }
  }

  async function toggleVisibility(item: MenuItemDto) {
    try {
      await api.request(`/api/v1/outlets/${outletId}/menu/visibility`, {
        method: 'PUT',
        body: JSON.stringify({ item_ids: [item.id], is_active: !item.is_active }),
      });
      toast({ type: 'info', body: item.is_active ? `${item.name} hidden from POS.` : `${item.name} restored to POS.` });
      await loadAll();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Update failed' });
    }
  }

  async function duplicateItem(item: MenuItemDto) {
    try {
      await api.request(`/api/v1/items/${item.id}/duplicate`, { method: 'POST' });
      toast({ type: 'info', body: `Duplicated ${item.name}.` });
      await loadAll();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Duplicate failed' });
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      if (pendingDelete.kind === 'category') {
        await api.request(`/api/v1/categories/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: 'Category deleted.' });
      } else {
        await api.request(`/api/v1/items/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: 'Dish deleted.' });
      }
      setPendingDelete(null);
      await loadAll();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyFromOutlet() {
    if (!copySourceOutletId) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/menu/copy-from/${copySourceOutletId}`, {
        method: 'POST',
      });
      setCopyDialogOpen(false);
      toast({ type: 'info', body: 'Menu copied as an independent snapshot for this outlet.' });
      await loadAll();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Copy failed' });
    } finally {
      setBusy(false);
    }
  }

  const columns: TableColumn<MenuItemDto>[] = [
    {
      key: 'name',
      header: 'Dish',
      width: proportional(1.8, { minWidth: 240 }),
      renderCell: (item) => {
        const varCount = bundle.item_variations.filter((v) => v.item_id === item.id && v.is_active).length;
        const addonCount = bundle.item_addon_groups.filter((l) => l.item_id === item.id).length;
        const metaParts = [item.kitchen_station];
        if (item.item_type === 'COMBO') metaParts.push('Combo');
        if (varCount > 0) metaParts.push(`${varCount} var`);
        if (addonCount > 0) metaParts.push(`${addonCount} add-on`);
        if ((item.tags ?? []).length > 0) metaParts.push(item.tags.slice(0, 2).join(', '));
        return (
          <HStack gap={2} vAlign="start">
            <StatusDot
              variant={item.dietary_type === 'VEG' ? 'success' : item.dietary_type === 'EGG' ? 'warning' : 'error'}
              label={item.dietary_type}
            />
            <VStack gap={0.5}>
              <HStack gap={1.5} vAlign="center">
                <Text weight="medium" size="sm" color={item.is_active ? 'primary' : 'secondary'}>
                  {item.name}
                </Text>
                {item.short_code && (
                  <Text type="code" size="xsm">{item.short_code}</Text>
                )}
              </HStack>
              <Text type="supporting" color="secondary" size="xsm">
                {metaParts.join(' · ')}
              </Text>
            </VStack>
          </HStack>
        );
      },
    },
    {
      key: 'category_name',
      header: 'Category',
      width: pixel(150),
      renderCell: (item) => <Text size="sm" color="secondary" maxLines={1}>{item.category_name}</Text>,
    },
    {
      key: 'base_price_minor',
      header: 'Price',
      width: pixel(145),
      renderCell: (item) => (
        <Text size="sm" weight="semibold" hasTabularNumbers>{priceDisplay(item)}</Text>
      ),
    },
    {
      key: 'is_available',
      header: 'Status',
      width: pixel(140),
      renderCell: (item) => (
        <HStack gap={1.5} vAlign="center">
          <StatusDot
            variant={!item.is_active ? 'neutral' : item.is_available ? 'success' : 'warning'}
            label={!item.is_active ? 'Hidden' : item.is_available ? 'In Stock' : '86'}
          />
          <Text size="sm">
            {!item.is_active ? 'Hidden' : item.is_available ? 'In Stock' : '86 / Out'}
          </Text>
        </HStack>
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      width: pixel(120),
      align: 'end',
      renderCell: (item) => (
        <HStack gap={1} justify="end">
          <Button
            label="Edit"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingItem(item);
              setItemDialogOpen(true);
            }}
          />
          <DropdownMenu
            placement="below"
            alignment="end"
            renderTrigger={(triggerProps) => (
              <IconButton
                icon={<Icon icon={MoreHorizontal} size="sm" />}
                label={`More actions for ${item.name}`}
                variant="ghost"
                size="sm"
                {...triggerProps}
              />
            )}
          >
            {item.is_available ? (
              <>
                <DropdownMenuItem label="86 for 2 hours" onClick={() => void setAvailability(item, false, '2h')} />
                <DropdownMenuItem label="86 for 4 hours" onClick={() => void setAvailability(item, false, '4h')} />
                <DropdownMenuItem label="86 until Tomorrow 6 AM" onClick={() => void setAvailability(item, false, 'tomorrow6am')} />
                <DropdownMenuItem label="86 Manually" onClick={() => void setAvailability(item, false, 'manual')} />
              </>
            ) : (
              <DropdownMenuItem label="Mark Back In Stock" onClick={() => void setAvailability(item, true, 'manual')} />
            )}
            <DropdownMenuDivider />
            <DropdownMenuItem
              label="Duplicate"
              icon={Copy}
              onClick={() => void duplicateItem(item)}
            />
            <DropdownMenuItem
              label={item.is_active ? 'Hide from POS' : 'Show on POS'}
              icon={item.is_active ? EyeOff : Eye}
              onClick={() => void toggleVisibility(item)}
            />
            <DropdownMenuDivider />
            <DropdownMenuItem
              label="Delete Dish"
              icon={Trash2}
              variant="destructive"
              onClick={() => setPendingDelete({ kind: 'item', target: item })}
            />
          </DropdownMenu>
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={4} width="100%">
      <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={3}>
        <VStack gap={0.5}>
          <Heading level={4}>Outlet Menu</Heading>
          <Text size="sm" color="secondary">
            {bundle.items.length} dishes · {bundle.categories.length} categories · {bundle.addon_groups.length} add-on groups
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          {otherOutlets.length > 0 && (
            <Button
              label="Copy from Outlet"
              size="sm"
              variant="secondary"
              icon={<Icon icon={Copy} size="sm" />}
              onClick={() => {
                setCopySourceOutletId(otherOutlets[0]?.id ?? '');
                setCopyDialogOpen(true);
              }}
            />
          )}
          <Button
            label="Add Category"
            size="sm"
            variant="secondary"
            icon={<Icon icon={FolderPlus} size="sm" />}
            onClick={() => {
              setEditingCat(null);
              setCatDialogOpen(true);
            }}
          />
          <Button
            label="Add Dish"
            size="sm"
            variant="primary"
            icon={<Icon icon={Plus} size="sm" />}
            isDisabled={bundle.categories.length === 0}
            onClick={() => {
              setEditingItem(null);
              setItemDialogOpen(true);
            }}
          />
        </HStack>
      </HStack>

      <TabList value={activeTab} onChange={(v) => setActiveTab(v as MenuTab)} hasDivider>
        <Tab value="dishes" label="Dishes & Categories" />
        <Tab value="addons" label={`Add-on Groups (${bundle.addon_groups.length})`} />
        <Tab value="variations" label={`Variation Templates (${bundle.variation_groups.length})`} />
      </TabList>

      {activeTab === 'dishes' && (
        <VStack gap={4} width="100%">
          {bundle.categories.length > 0 && (
            <Grid columns={{ minWidth: 200, max: 4, repeat: 'fit' }} gap={2} width="100%">
              {bundle.categories.map((cat) => {
                const count = bundle.items.filter((i) => i.category_id === cat.id).length;
                const parent = cat.parent_id ? bundle.categories.find((p) => p.id === cat.parent_id) : undefined;
                return (
                  <Card key={cat.id} padding={3}>
                    <HStack justify="between" vAlign="center" width="100%" gap={2}>
                      <VStack gap={0}>
                        <Text size="sm" weight="semibold" maxLines={1}>
                          {parent ? `${parent.name} → ${cat.name}` : cat.name}
                        </Text>
                        <Text size="xsm" color="secondary">
                          {count} item(s){cat.schedule_json?.windows?.length ? ' · Scheduled' : ''}
                        </Text>
                      </VStack>
                      <HStack gap={0.5}>
                        <IconButton
                          icon={<Icon icon={Edit3} size="sm" />}
                          label={`Edit ${cat.name}`}
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatDialogOpen(true);
                          }}
                        />
                        <IconButton
                          icon={<Icon icon={Trash2} size="sm" />}
                          label={`Delete ${cat.name}`}
                          size="sm"
                          variant="ghost"
                          onClick={() => setPendingDelete({ kind: 'category', target: cat })}
                        />
                      </HStack>
                    </HStack>
                  </Card>
                );
              })}
            </Grid>
          )}

          <Grid columns={{ minWidth: 160, max: 6, repeat: 'fit' }} gap={2} width="100%">
            <TextInput
              label="Search"
              isLabelHidden
              type="search"
              placeholder="Search name or short code"
              startIcon={Search}
              hasClear
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
            />
            <Selector
              label="Category"
              isLabelHidden
              options={categoryOptions}
              value={catFilter}
              onChange={(v) => {
                setCatFilter(v || 'all');
                setPage(1);
              }}
            />
            <Selector
              label="Dietary"
              isLabelHidden
              options={[{ value: 'all', label: 'All Diets' }, ...DIETARY_OPTIONS]}
              value={dietFilter}
              onChange={(v) => {
                setDietFilter(v || 'all');
                setPage(1);
              }}
            />
            <Selector
              label="Tag"
              isLabelHidden
              options={[{ value: 'all', label: 'All Tags' }, ...MENU_TAG_OPTIONS]}
              value={tagFilter}
              onChange={(v) => {
                setTagFilter(v || 'all');
                setPage(1);
              }}
            />
            <Selector
              label="Order Type"
              isLabelHidden
              options={[{ value: 'all', label: 'All Channels' }, ...ORDER_TYPE_OPTIONS]}
              value={orderTypeFilter}
              onChange={(v) => {
                setOrderTypeFilter(v || 'all');
                setPage(1);
              }}
            />
            <Selector
              label="Availability"
              isLabelHidden
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'in', label: 'In Stock' },
                { value: 'out', label: '86 / Out' },
                { value: 'hidden', label: 'Hidden' },
              ]}
              value={stockFilter}
              onChange={(v) => {
                setStockFilter((v as 'all' | 'in' | 'out' | 'hidden') || 'all');
                setPage(1);
              }}
            />
          </Grid>

          {bundle.items.length === 0 && !loading ? (
            <EmptyState
              title="This outlet menu is empty"
              description={
                otherOutlets.length > 0
                  ? 'Add categories and dishes from scratch, or copy an independent snapshot from another outlet.'
                  : 'Create your first category, then add dishes with optional variations, add-ons, and combos.'
              }
              icon={<Icon icon={BookOpenText} size="lg" />}
              actions={
                <HStack gap={2}>
                  {otherOutlets.length > 0 && (
                    <Button
                      label="Copy from Outlet"
                      variant="secondary"
                      onClick={() => {
                        setCopySourceOutletId(otherOutlets[0]?.id ?? '');
                        setCopyDialogOpen(true);
                      }}
                    />
                  )}
                  <Button
                    label="Add Category"
                    variant="primary"
                    onClick={() => {
                      setEditingCat(null);
                      setCatDialogOpen(true);
                    }}
                  />
                </HStack>
              }
            />
          ) : (
            <Section variant="section" padding={0}>
              <Table<MenuItemDto> data={pagedItems} columns={columns} idKey="id" hasHover />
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
        </VStack>
      )}

      {activeTab === 'addons' && (
        <AddonLibraryTab api={api} outletId={outletId} bundle={bundle} onReload={loadAll} />
      )}

      {activeTab === 'variations' && (
        <VariationLibraryTab api={api} outletId={outletId} bundle={bundle} onReload={loadAll} />
      )}

      <CategoryEditorDialog
        api={api}
        outletId={outletId}
        isOpen={catDialogOpen}
        editing={editingCat}
        allCategories={bundle.categories}
        onClose={() => setCatDialogOpen(false)}
        onSaved={loadAll}
      />

      <ItemEditorDialog
        api={api}
        outletId={outletId}
        isOpen={itemDialogOpen}
        editing={editingItem}
        bundle={bundle}
        taxGroups={taxGroups}
        sections={sections}
        onClose={() => setItemDialogOpen(false)}
        onSaved={loadAll}
      />

      <FormDialog
        isOpen={copyDialogOpen}
        onClose={() => setCopyDialogOpen(false)}
        title="Copy Menu from Another Outlet"
        subtitle="Creates a one-time independent copy of categories, dishes, variations, add-ons, combos, and channel prices. Future edits stay separate."
        width={480}
        submitLabel="Copy Menu"
        isSubmitting={busy}
        onSubmit={() => void handleCopyFromOutlet()}
      >
        <Selector
          label="Source Outlet"
          options={otherOutlets.map((o) => ({ value: o.id, label: `${o.trade_name} (${o.outlet_code})` }))}
          value={copySourceOutletId}
          onChange={(v) => v && setCopySourceOutletId(v)}
        />
      </FormDialog>

      <AlertDialog
        isOpen={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={
          pendingDelete?.kind === 'category'
            ? `Delete category "${pendingDelete.target.name}"?`
            : `Delete dish "${pendingDelete?.target.name ?? ''}"?`
        }
        description={
          pendingDelete?.kind === 'category'
            ? 'Categories with active items or subcategories cannot be deleted until moved or removed.'
            : 'This permanently removes the dish and its variations from this outlet menu.'
        }
        actionLabel="Delete"
        actionVariant="destructive"
        isActionLoading={busy}
        onAction={() => void confirmDelete()}
      />
    </VStack>
  );
}
