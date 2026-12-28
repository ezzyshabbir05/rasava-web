import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
} from '@astryxdesign/core/DropdownMenu';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  BookOpenText,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UtensilsCrossed,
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
  type KitchenStationDto,
  type MenuCategoryDto,
  type MenuItemDto,
  type OutletDto,
  type RasavaApiClient,
  type TablesBundleDto,
  type TaxGroupDto,
} from '../../lib/index.ts';
import { CategoryEditorDialog } from './menu/CategoryEditorDialog.tsx';
import { ItemEditorDialog } from './menu/ItemEditorDialog.tsx';
import { presetToIso, type AutoRestorePreset } from './menu/menu-utils.tsx';

type StockFilter = 'all' | 'in' | 'out' | 'hidden';

type PendingDelete =
  | { kind: 'category'; target: MenuCategoryDto }
  | { kind: 'item'; target: MenuItemDto };

const ALL_CATEGORIES_ID = '__ALL__';

const EMPTY_BUNDLE: CatalogBundleDto = {
  categories: [],
  addon_groups: [],
  addon_items: [],
  items: [],
  menu_item_variations: [],
  menu_item_combo_groups: [],
  menu_item_combo_options: [],
  price_overrides: [],
};

function MenuSkeleton() {
  return (
    <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
      <Card padding={4}>
        <VStack gap={3}>
          <Skeleton width="45%" height={16} />
          <Skeleton width="100%" height={40} />
          <Skeleton width="100%" height={40} />
          <Skeleton width="100%" height={40} />
        </VStack>
      </Card>
      <Card padding={5}>
        <VStack gap={3}>
          <Skeleton width="35%" height={20} />
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
        </VStack>
      </Card>
    </Grid>
  );
}

function formatDietaryLabel(diet: string): string {
  if (diet === 'NON_VEG') return 'Non-Veg';
  if (diet === 'EGG') return 'Egg';
  return 'Veg';
}

function formatRestoreHint(iso: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return `Back ${dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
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
  const isWide = useMediaQuery('(min-width: 1024px)', true);

  const [bundle, setBundle] = useState<CatalogBundleDto>(EMPTY_BUNDLE);
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [kitchenStations, setKitchenStations] = useState<KitchenStationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation & filter state
  const [selectedCatId, setSelectedCatId] = useState<string>(ALL_CATEGORIES_ID);
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Dialog state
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

  const loadAll = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const [menuRes, tgRes, floorRes, stationRes] = await Promise.all([
          api.request<CatalogBundleDto>(`/api/v1/outlets/${outletId}/menu`),
          api.request<TaxGroupDto[]>('/api/v1/tax-groups').catch(() => [] as TaxGroupDto[]),
          api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/tables`).catch(() => ({ sections: [], tables: [] })),
          api.request<KitchenStationDto[]>(`/api/v1/outlets/${outletId}/kitchen-stations`).catch(() => [] as KitchenStationDto[]),
        ]);
        setBundle(menuRes);
        setTaxGroups(tgRes);
        setSections(floorRes.sections ?? []);
        setKitchenStations(stationRes);
      } catch (e) {
        setLoadError(e instanceof ApiError ? e.message : 'Failed to load outlet menu.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [api, outletId],
  );

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  // Derived metrics & category counts
  const summary = useMemo(() => {
    let outCount = 0;
    let hiddenCount = 0;
    for (const item of bundle.items) {
      if (!item.is_active) hiddenCount += 1;
      else if (!item.is_available) outCount += 1;
    }
    return {
      totalDishes: bundle.items.length,
      totalCategories: bundle.categories.length,
      outCount,
      hiddenCount,
    };
  }, [bundle.categories.length, bundle.items]);

  const itemCountByCat = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of bundle.items) {
      counts.set(i.category_id, (counts.get(i.category_id) ?? 0) + 1);
    }
    return counts;
  }, [bundle.items]);

  const varCountByItem = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of bundle.menu_item_variations) {
      if (!v.is_active) continue;
      counts.set(v.menu_item_id, (counts.get(v.menu_item_id) ?? 0) + 1);
    }
    return counts;
  }, [bundle.menu_item_variations]);

  const addonCountByItem = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of bundle.addon_groups) {
      if (!g.is_active) continue;
      counts.set(g.menu_item_id, (counts.get(g.menu_item_id) ?? 0) + 1);
    }
    return counts;
  }, [bundle.addon_groups]);

  const selectedCategory = useMemo(
    () =>
      selectedCatId === ALL_CATEGORIES_ID
        ? null
        : (bundle.categories.find((c) => c.id === selectedCatId) ?? null),
    [bundle.categories, selectedCatId],
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    dietFilter !== 'all' ||
    tagFilter !== 'all' ||
    orderTypeFilter !== 'all' ||
    stockFilter !== 'all';

  function clearFilters() {
    setSearch('');
    setDietFilter('all');
    setTagFilter('all');
    setOrderTypeFilter('all');
    setStockFilter('all');
    setPage(1);
  }

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.items.filter((i) => {
      if (selectedCatId !== ALL_CATEGORIES_ID && i.category_id !== selectedCatId) return false;
      if (dietFilter !== 'all' && i.dietary_type !== dietFilter) return false;
      if (tagFilter !== 'all' && !(i.tags ?? []).includes(tagFilter)) return false;
      if (orderTypeFilter !== 'all' && !(i.order_types ?? []).includes(orderTypeFilter)) return false;
      if (stockFilter === 'in' && (!i.is_active || !i.is_available)) return false;
      if (stockFilter === 'out' && (!i.is_active || i.is_available)) return false;
      if (stockFilter === 'hidden' && i.is_active) return false;
      if (!q) return true;
      const varMatch = bundle.menu_item_variations.some(
        (v) =>
          v.menu_item_id === i.id &&
          (v.short_code?.toLowerCase().includes(q) || v.name.toLowerCase().includes(q)),
      );
      return (
        i.name.toLowerCase().includes(q) ||
        (i.short_code?.toLowerCase().includes(q) ?? false) ||
        i.category_name.toLowerCase().includes(q) ||
        varMatch
      );
    });
  }, [bundle.items, bundle.menu_item_variations, dietFilter, orderTypeFilter, search, selectedCatId, stockFilter, tagFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filteredItems.length / pageSize)));
  const pagedItems = useMemo(
    () => paginateData(filteredItems, safePage, pageSize),
    [filteredItems, pageSize, safePage],
  );

  function priceDisplay(item: MenuItemDto): string {
    if (item.is_open_price) return 'Open price';
    if (item.has_variations) {
      const vars = bundle.menu_item_variations.filter((v) => v.menu_item_id === item.id && v.is_active);
      if (vars.length > 0) {
        const min = Math.min(...vars.map((v) => v.price_minor));
        const max = Math.max(...vars.map((v) => v.price_minor));
        return min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}`;
      }
    }
    return formatINR(item.base_price_minor);
  }

  async function setAvailability(item: MenuItemDto, nextAvail: boolean, preset: AutoRestorePreset) {
    try {
      await api.request(`/api/v1/outlets/${outletId}/items/${item.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          is_available: nextAvail,
          auto_turn_on_at: nextAvail ? null : presetToIso(preset),
        }),
      });
      toast({
        type: 'info',
        body: nextAvail ? `${item.name} is back in stock.` : `${item.name} marked unavailable.`,
      });
      await loadAll(true);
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
      toast({
        type: 'info',
        body: item.is_active ? `${item.name} hidden from POS.` : `${item.name} restored to POS.`,
      });
      await loadAll(true);
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Update failed' });
    }
  }

  async function duplicateItem(item: MenuItemDto) {
    try {
      await api.request(`/api/v1/items/${item.id}/duplicate`, { method: 'POST' });
      toast({ type: 'info', body: `Duplicated ${item.name}.` });
      await loadAll(true);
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
        if (selectedCatId === pendingDelete.target.id) setSelectedCatId(ALL_CATEGORIES_ID);
        toast({ type: 'info', body: 'Category deleted.' });
      } else {
        await api.request(`/api/v1/items/${pendingDelete.target.id}`, { method: 'DELETE' });
        toast({ type: 'info', body: 'Dish deleted.' });
      }
      setPendingDelete(null);
      await loadAll(true);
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
      await loadAll(true);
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
      width: proportional(2.2, { minWidth: 230 }),
      renderCell: (item) => {
        const varCount = varCountByItem.get(item.id) ?? 0;
        const addonCount = addonCountByItem.get(item.id) ?? 0;
        const meta: string[] = [formatDietaryLabel(item.dietary_type), item.kitchen_station];
        if (item.item_type === 'COMBO') meta.push('Combo');
        if (varCount > 0) meta.push(`${varCount} variant${varCount === 1 ? '' : 's'}`);
        if (addonCount > 0) meta.push(`${addonCount} add-on${addonCount === 1 ? '' : 's'}`);
        return (
          <VStack gap={0}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text
                weight="medium"
                size="sm"
                color={item.is_active ? 'primary' : 'secondary'}
              >
                {item.name}
              </Text>
              {item.short_code && (
                <Text type="code" size="xsm" color="secondary">
                  #{item.short_code}
                </Text>
              )}
            </HStack>
            <Text size="xsm" color="secondary">
              {meta.join(' · ')}
            </Text>
          </VStack>
        );
      },
    },
    ...(selectedCategory
      ? []
      : [
          {
            key: 'category_name',
            header: 'Category',
            width: pixel(140),
            renderCell: (item: MenuItemDto) => (
              <Text size="sm" color="secondary" maxLines={1}>
                {item.category_name}
              </Text>
            ),
          },
        ]),
    {
      key: 'base_price_minor',
      header: 'Price',
      width: pixel(135),
      align: 'end',
      renderCell: (item) => (
        <Text size="sm" weight="semibold" hasTabularNumbers>
          {priceDisplay(item)}
        </Text>
      ),
    },
    {
      key: 'is_available',
      header: 'Status',
      width: pixel(135),
      renderCell: (item) => {
        const restoreHint = !item.is_available ? formatRestoreHint(item.auto_turn_on_at) : null;
        return (
          <VStack gap={0}>
            <Text
              size="sm"
              color={!item.is_active ? 'secondary' : 'primary'}
              weight={!item.is_available && item.is_active ? 'semibold' : 'normal'}
            >
              {!item.is_active ? 'Hidden' : item.is_available ? 'In Stock' : '86 / Out'}
            </Text>
            {restoreHint && (
              <Text size="xsm" color="secondary">
                {restoreHint}
              </Text>
            )}
          </VStack>
        );
      },
    },
    {
      key: 'id',
      header: 'Actions',
      width: pixel(108),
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
                <DropdownMenuItem label="Pause 2 hours" onClick={() => void setAvailability(item, false, '2h')} />
                <DropdownMenuItem label="Pause 4 hours" onClick={() => void setAvailability(item, false, '4h')} />
                <DropdownMenuItem label="Until tomorrow 6 AM" onClick={() => void setAvailability(item, false, 'tomorrow6am')} />
                <DropdownMenuItem label="Mark unavailable" onClick={() => void setAvailability(item, false, 'manual')} />
              </>
            ) : (
              <DropdownMenuItem label="Mark back in stock" onClick={() => void setAvailability(item, true, 'manual')} />
            )}
            <DropdownMenuDivider />
            <DropdownMenuItem label="Duplicate dish" icon={Copy} onClick={() => void duplicateItem(item)} />
            <DropdownMenuItem
              label={item.is_active ? 'Hide from POS' : 'Show on POS'}
              icon={item.is_active ? EyeOff : Eye}
              onClick={() => void toggleVisibility(item)}
            />
            <DropdownMenuDivider />
            <DropdownMenuItem
              label="Delete dish"
              icon={Trash2}
              variant="destructive"
              onClick={() => setPendingDelete({ kind: 'item', target: item })}
            />
          </DropdownMenu>
        </HStack>
      ),
    },
  ];

  const categoriesRail = (
    <Card padding={4}>
      <VStack gap={3} width="100%">
        <HStack justify="between" vAlign="center" width="100%">
          <Heading level={5}>Categories</Heading>
          <IconButton
            icon={<Icon icon={Plus} size="sm" />}
            label="Add category"
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingCat(null);
              setCatDialogOpen(true);
            }}
          />
        </HStack>

        {bundle.categories.length === 0 ? (
          <VStack gap={2} width="100%">
            <Text size="sm" color="secondary">
              No categories yet. Create one to organize your dishes.
            </Text>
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
          </VStack>
        ) : (
          <List density="compact" hasDividers>
            <ListItem
              isSelected={selectedCatId === ALL_CATEGORIES_ID}
              onClick={() => {
                setSelectedCatId(ALL_CATEGORIES_ID);
                setPage(1);
              }}
              label={
                <Text
                  size="sm"
                  weight={selectedCatId === ALL_CATEGORIES_ID ? 'semibold' : 'medium'}
                >
                  All Dishes
                </Text>
              }
              endContent={
                <Text size="xsm" color="secondary" hasTabularNumbers>
                  {bundle.items.length}
                </Text>
              }
            />
            {bundle.categories.map((cat) => {
              const count = itemCountByCat.get(cat.id) ?? 0;
              const isSelected = selectedCatId === cat.id;
              const isScheduled = (cat.availability_schedule?.windows?.length ?? 0) > 0;
              return (
                <ListItem
                  key={cat.id}
                  isSelected={isSelected}
                  onClick={() => {
                    setSelectedCatId(cat.id);
                    setPage(1);
                  }}
                  label={
                    <HStack gap={1.5} vAlign="center">
                      <Text size="sm" weight={isSelected ? 'semibold' : 'medium'} maxLines={1}>
                        {cat.name}
                      </Text>
                      {isScheduled && (
                        <Icon icon={Clock} size="xsm" color="secondary" />
                      )}
                    </HStack>
                  }
                  description={`${count} dish${count === 1 ? '' : 'es'}${isScheduled ? ' · Scheduled' : ''}`}
                  endContent={
                    <DropdownMenu
                      placement="below"
                      alignment="end"
                      renderTrigger={(triggerProps) => (
                        <IconButton
                          icon={<Icon icon={MoreHorizontal} size="sm" />}
                          label={`Actions for ${cat.name}`}
                          size="sm"
                          variant="ghost"
                          {...triggerProps}
                        />
                      )}
                    >
                      <DropdownMenuItem
                        label="Edit category"
                        icon={Edit3}
                        onClick={() => {
                          setEditingCat(cat);
                          setCatDialogOpen(true);
                        }}
                      />
                      <DropdownMenuDivider />
                      <DropdownMenuItem
                        label="Delete category"
                        icon={Trash2}
                        variant="destructive"
                        onClick={() => setPendingDelete({ kind: 'category', target: cat })}
                      />
                    </DropdownMenu>
                  }
                />
              );
            })}
          </List>
        )}
      </VStack>
    </Card>
  );

  const dishesWorkspace = (
    <Card padding={0}>
      <VStack gap={0} width="100%">
        {/* Workspace Header & Stock Filter */}
        <VStack gap={3} padding={4} width="100%">
          <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={3}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Heading level={5}>
                {selectedCategory ? selectedCategory.name : 'All Dishes'}
              </Heading>
              <Text size="sm" color="secondary" hasTabularNumbers>
                {filteredItems.length}
              </Text>
              {selectedCategory && (
                <Button
                  label="Edit"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={Edit3} size="xsm" />}
                  onClick={() => {
                    setEditingCat(selectedCategory);
                    setCatDialogOpen(true);
                  }}
                />
              )}
            </HStack>

            <SegmentedControl
              label="Filter by availability"
              value={stockFilter}
              onChange={(v) => {
                setStockFilter(v as StockFilter);
                setPage(1);
              }}
            >
              <SegmentedControlItem value="all" label="All" />
              <SegmentedControlItem value="in" label="In Stock" />
              <SegmentedControlItem value="out" label={`86 (${summary.outCount})`} />
              <SegmentedControlItem value="hidden" label="Hidden" />
            </SegmentedControl>
          </HStack>

          <HStack gap={2} vAlign="center" width="100%" wrap="wrap">
            <StackItem size="fill">
              <TextInput
                label="Search dishes"
                isLabelHidden
                type="search"
                placeholder="Search dish, variant, or short code..."
                startIcon={Search}
                hasClear
                value={search}
                onChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
              />
            </StackItem>
            <Selector
              label="Diet"
              isLabelHidden
              options={[{ value: 'all', label: 'All Diets' }, ...DIETARY_OPTIONS]}
              value={dietFilter}
              onChange={(v) => {
                setDietFilter(v || 'all');
                setPage(1);
              }}
            />
            <Selector
              label="Channel"
              isLabelHidden
              options={[{ value: 'all', label: 'All Channels' }, ...ORDER_TYPE_OPTIONS]}
              value={orderTypeFilter}
              onChange={(v) => {
                setOrderTypeFilter(v || 'all');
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
            {hasActiveFilters && (
              <Button label="Clear" size="sm" variant="ghost" onClick={clearFilters} />
            )}
          </HStack>
        </VStack>

        <Divider />

        {/* Table or Contextual Empty State */}
        {bundle.items.length === 0 ? (
          <VStack padding={6} width="100%">
            <EmptyState
              title="This outlet menu is empty"
              description={
                otherOutlets.length > 0
                  ? 'Create categories and dishes from scratch, or copy an independent snapshot from another outlet.'
                  : 'Create your first category, then add dishes with optional variants, add-ons, and combos.'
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
                    label={bundle.categories.length === 0 ? 'Add Category' : 'Add Dish'}
                    variant="primary"
                    onClick={() => {
                      if (bundle.categories.length === 0) {
                        setEditingCat(null);
                        setCatDialogOpen(true);
                      } else {
                        setEditingItem(null);
                        setItemDialogOpen(true);
                      }
                    }}
                  />
                </HStack>
              }
            />
          </VStack>
        ) : filteredItems.length === 0 ? (
          <VStack padding={6} width="100%">
            <EmptyState
              title={hasActiveFilters ? 'No matching dishes' : `No dishes in ${selectedCategory?.name ?? 'this category'}`}
              description={
                hasActiveFilters
                  ? 'Try adjusting or clearing your search and filters.'
                  : 'Add your first dish to this category.'
              }
              icon={<Icon icon={UtensilsCrossed} size="lg" />}
              actions={
                hasActiveFilters ? (
                  <Button label="Clear Filters" variant="secondary" onClick={clearFilters} />
                ) : (
                  <Button
                    label="Add Dish"
                    variant="primary"
                    onClick={() => {
                      setEditingItem(null);
                      setItemDialogOpen(true);
                    }}
                  />
                )
              }
            />
          </VStack>
        ) : (
          <VStack gap={0} width="100%">
            <Table<MenuItemDto> data={pagedItems} columns={columns} idKey="id" hasHover />
            <Divider />
            <VStack padding={3} width="100%">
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
            </VStack>
          </VStack>
        )}
      </VStack>
    </Card>
  );

  return (
    <VStack gap={5} width="100%">
      {/* Page Header */}
      <HStack justify="between" vAlign="center" width="100%" wrap="wrap" gap={3}>
        <VStack gap={0}>
          <Heading level={4}>Menu</Heading>
          <Text size="sm" color="secondary">
            {summary.totalDishes} dish{summary.totalDishes === 1 ? '' : 'es'} · {summary.totalCategories} categor{summary.totalCategories === 1 ? 'y' : 'ies'}
            {summary.outCount > 0 ? ` · ${summary.outCount} unavailable` : ''}
            {summary.hiddenCount > 0 ? ` · ${summary.hiddenCount} hidden` : ''}
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <IconButton
            icon={<Icon icon={RefreshCw} size="sm" />}
            label="Refresh menu"
            variant="ghost"
            size="sm"
            isDisabled={loading || refreshing}
            onClick={() => void loadAll(true)}
          />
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

      {loadError && (
        <Banner
          status="error"
          title="Could not load menu"
          description={loadError}
          endContent={
            <Button label="Retry" size="sm" variant="secondary" onClick={() => void loadAll(false)} />
          }
        />
      )}

      {loading ? (
        <MenuSkeleton />
      ) : isWide ? (
        <Grid columns={4} gap={4}>
          <GridSpan columns={1}>{categoriesRail}</GridSpan>
          <GridSpan columns={3}>{dishesWorkspace}</GridSpan>
        </Grid>
      ) : (
        <Grid columns={1} gap={4}>
          {categoriesRail}
          {dishesWorkspace}
        </Grid>
      )}

      <CategoryEditorDialog
        api={api}
        outletId={outletId}
        isOpen={catDialogOpen}
        editing={editingCat}
        allCategories={bundle.categories}
        onClose={() => setCatDialogOpen(false)}
        onSaved={() => loadAll(true)}
      />

      <ItemEditorDialog
        api={api}
        outletId={outletId}
        isOpen={itemDialogOpen}
        editing={editingItem}
        defaultCategoryId={selectedCategory?.id}
        bundle={bundle}
        taxGroups={taxGroups}
        sections={sections}
        kitchenStations={kitchenStations}
        onClose={() => setItemDialogOpen(false)}
        onSaved={() => loadAll(true)}
      />

      <FormDialog
        isOpen={copyDialogOpen}
        onClose={() => setCopyDialogOpen(false)}
        title="Copy Menu from Another Outlet"
        subtitle="Copies categories, dishes, variants, add-ons, and prices to this outlet."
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
            ? 'Move or delete dishes inside this category before removing it.'
            : 'This permanently removes the dish, its variants, and its add-ons from this outlet menu.'
        }
        actionLabel="Delete"
        actionVariant="destructive"
        isActionLoading={busy}
        onAction={() => void confirmDelete()}
      />
    </VStack>
  );
}
