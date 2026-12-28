import {
  AlertCircleIcon,
  BookOpenTextIcon,
  ChevronRightIcon,
  ClockIcon,
  CopyIcon,
  Edit3Icon,
  EyeIcon,
  EyeOffIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  StarIcon,
  StoreIcon,
  Trash2Icon,
  UtensilsCrossedIcon,
  XIcon,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  ORDER_TYPE_OPTIONS,
  formatINR,
  getErrorMessage,
  type CatalogBundleDto,
  type FloorSectionDto,
  type ItemVariationDto,
  type KitchenStationDto,
  type MenuCategoryDto,
  type MenuItemDto,
  type OutletDto,
  type RasavaApiClient,
  type TablesBundleDto,
  type TaxGroupDto,
} from '@/lib/index';
import { CategoryEditorDialog } from './menu/CategoryEditorDialog.tsx';
import { ItemEditorSheet, type ItemEditorTab } from './menu/ItemEditorSheet.tsx';
import {
  DietaryMark,
  formatDietaryLabel,
  formatRestoreHint,
  presetToIso,
  type AutoRestorePreset,
} from './menu/menu-utils.tsx';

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
    <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-28" />
        </CardHeader>
        <CardContent className="space-y-2.5">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-9 w-full" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export function MenuPage({
  api,
  outlet,
  outlets,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
  outlets: OutletDto[];
}) {
  const outletId = outlet?.id ?? '';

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

  // Row selection & inline variant expansion
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Dialog & Sheet state
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategoryDto | null>(null);
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDto | null>(null);
  const [itemSheetTab, setItemSheetTab] = useState<ItemEditorTab>('basic');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copySourceOutletId, setCopySourceOutletId] = useState('');
  const [busy, setBusy] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const otherOutlets = useMemo(
    () => outlets.filter((o) => o.id !== outletId),
    [outlets, outletId],
  );

  const loadAll = useCallback(
    async (silent = false) => {
      abortRef.current?.abort();
      if (!outletId) {
        setLoading(false);
        return;
      }
      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const [menuRes, tgRes, floorRes, stationRes] = await Promise.all([
          api.request<CatalogBundleDto>(`/api/v1/outlets/${outletId}/menu`, {
            signal: controller.signal,
          }),
          api
            .request<TaxGroupDto[]>('/api/v1/tax-groups', { signal: controller.signal })
            .catch(() => [] as TaxGroupDto[]),
          api
            .request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`, {
              signal: controller.signal,
            })
            .catch(() => ({ sections: [], tables: [] })),
          api
            .request<KitchenStationDto[]>(`/api/v1/outlets/${outletId}/kitchen-stations`, {
              signal: controller.signal,
            })
            .catch(() => [] as KitchenStationDto[]),
        ]);
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setBundle(menuRes);
        setTaxGroups(tgRes);
        setSections(floorRes.sections ?? []);
        setKitchenStations(stationRes);
        setSelectedCatId((prev) =>
          prev === ALL_CATEGORIES_ID || menuRes.categories.some((c) => c.id === prev)
            ? prev
            : ALL_CATEGORIES_ID,
        );
        const itemIds = new Set(menuRes.items.map((i) => i.id));
        setSelectedIds((prev) => {
          const next = new Set<string>();
          for (const id of prev) if (itemIds.has(id)) next.add(id);
          return next;
        });
        setExpandedIds((prev) => {
          const next = new Set<string>();
          for (const id of prev) if (itemIds.has(id)) next.add(id);
          return next;
        });
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load outlet menu.'));
        }
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [api, outletId],
  );

  useEffect(() => {
    setBundle(EMPTY_BUNDLE);
    setTaxGroups([]);
    setSections([]);
    setKitchenStations([]);
    setLoadError(null);
    setCatDialogOpen(false);
    setItemSheetOpen(false);
    setCopyDialogOpen(false);
    setPendingDelete(null);
    setEditingCat(null);
    setEditingItem(null);
    setSearch('');
    setDietFilter('all');
    setTagFilter('all');
    setOrderTypeFilter('all');
    setStockFilter('all');
  }, [outletId]);

  useEffect(() => {
    setSelectedCatId(ALL_CATEGORIES_ID);
    setSelectedIds(new Set());
    setExpandedIds(new Set());
    setPage(1);
    void loadAll(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [loadAll]);

  const sortedCategories = useMemo(
    () => [...bundle.categories].sort((a, b) => a.display_order - b.display_order),
    [bundle.categories],
  );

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

  const varsByItem = useMemo(() => {
    const map = new Map<string, ItemVariationDto[]>();
    for (const v of bundle.menu_item_variations) {
      if (!v.is_active) continue;
      const list = map.get(v.menu_item_id) ?? [];
      list.push(v);
      map.set(v.menu_item_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.display_order - b.display_order);
    }
    return map;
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
    return bundle.items
      .filter((i) => {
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
          (i.external_code?.toLowerCase().includes(q) ?? false) ||
          i.category_name.toLowerCase().includes(q) ||
          varMatch
        );
      })
      .sort((a, b) => a.display_order - b.display_order);
  }, [
    bundle.items,
    bundle.menu_item_variations,
    dietFilter,
    orderTypeFilter,
    search,
    selectedCatId,
    stockFilter,
    tagFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, pageSize, safePage]);

  const allPageSelected =
    pagedItems.length > 0 && pagedItems.every((item) => selectedIds.has(item.id));
  const somePageSelected =
    pagedItems.some((item) => selectedIds.has(item.id)) && !allPageSelected;

  function toggleRowSelection(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function togglePageSelection(checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of pagedItems) {
        if (checked) next.add(item.id);
        else next.delete(item.id);
      }
      return next;
    });
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openItemEditor(item: MenuItemDto | null, tab: ItemEditorTab = 'basic') {
    setEditingItem(item);
    setItemSheetTab(tab);
    setItemSheetOpen(true);
  }

  function priceDisplay(item: MenuItemDto): string {
    if (item.is_open_price) return 'Open price';
    if (item.has_variations) {
      const vars = varsByItem.get(item.id) ?? [];
      if (vars.length > 0) {
        const min = Math.min(...vars.map((v) => v.price_minor));
        const max = Math.max(...vars.map((v) => v.price_minor));
        return min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}`;
      }
    }
    return formatINR(item.base_price_minor);
  }

  async function setAvailability(item: MenuItemDto, nextAvail: boolean, preset: AutoRestorePreset) {
    setTogglingItemId(item.id);
    try {
      await api.request(`/api/v1/outlets/${outletId}/items/${item.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          is_available: nextAvail,
          auto_turn_on_at: nextAvail ? null : presetToIso(preset),
        }),
      });
      toast.success(nextAvail ? `${item.name} is back in stock.` : `${item.name} marked unavailable.`);
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Stock update failed.'));
    } finally {
      setTogglingItemId(null);
    }
  }

  async function toggleVisibility(item: MenuItemDto) {
    try {
      await api.request(`/api/v1/outlets/${outletId}/menu/visibility`, {
        method: 'PUT',
        body: JSON.stringify({ item_ids: [item.id], is_active: !item.is_active }),
      });
      toast.success(item.is_active ? `${item.name} hidden from POS.` : `${item.name} restored to POS.`);
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Visibility update failed.'));
    }
  }

  async function bulkSetVisibility(isActive: boolean) {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/menu/visibility`, {
        method: 'PUT',
        body: JSON.stringify({ item_ids: ids, is_active: isActive }),
      });
      toast.success(
        isActive
          ? `${ids.length} dish${ids.length === 1 ? '' : 'es'} shown on POS.`
          : `${ids.length} dish${ids.length === 1 ? '' : 'es'} hidden from POS.`,
      );
      setSelectedIds(new Set());
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Bulk visibility update failed.'));
    } finally {
      setBusy(false);
    }
  }

  async function duplicateItem(item: MenuItemDto) {
    try {
      await api.request(`/api/v1/items/${item.id}/duplicate`, { method: 'POST' });
      toast.success(`Duplicated ${item.name}.`);
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Duplicate failed.'));
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      if (pendingDelete.kind === 'category') {
        await api.request(`/api/v1/categories/${pendingDelete.target.id}`, { method: 'DELETE' });
        if (selectedCatId === pendingDelete.target.id) setSelectedCatId(ALL_CATEGORIES_ID);
        toast.success('Category deleted.');
      } else {
        await api.request(`/api/v1/items/${pendingDelete.target.id}`, { method: 'DELETE' });
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(pendingDelete.target.id);
          return next;
        });
        toast.success('Dish deleted.');
      }
      setPendingDelete(null);
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed.'));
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
      setSelectedCatId(ALL_CATEGORIES_ID);
      clearFilters();
      toast.success('Menu copied as an independent snapshot for this outlet.');
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Copy failed.'));
    } finally {
      setBusy(false);
    }
  }

  if (!outlet) {
    return (
      <Empty className="min-h-[60vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <StoreIcon />
          </EmptyMedia>
          <EmptyTitle>No outlet selected</EmptyTitle>
          <EmptyDescription>
            Select an outlet from the top switcher or create one to configure its menu.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const colCount = selectedCategory ? 5 : 6;
  const pageStart = filteredItems.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, filteredItems.length);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm tabular-nums">
          <span>
            {summary.totalDishes} dish{summary.totalDishes === 1 ? '' : 'es'}
          </span>
          <span>·</span>
          <span>
            {summary.totalCategories} categor{summary.totalCategories === 1 ? 'y' : 'ies'}
          </span>
          {summary.outCount > 0 ? (
            <>
              <span>·</span>
              <Badge variant="outline" className="text-amber-600 dark:text-amber-400">
                {summary.outCount} unavailable
              </Badge>
            </>
          ) : null}
          {summary.hiddenCount > 0 ? (
            <>
              <span>·</span>
              <Badge variant="secondary">{summary.hiddenCount} hidden</Badge>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Refresh menu"
                disabled={loading || refreshing}
                onClick={() => void loadAll(true)}
              >
                <RefreshCwIcon className={refreshing ? 'animate-spin' : ''} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh menu</TooltipContent>
          </Tooltip>

          {otherOutlets.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setCopySourceOutletId(otherOutlets[0]?.id ?? '');
                setCopyDialogOpen(true);
              }}
            >
              <CopyIcon />
              Copy from Outlet
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingCat(null);
              setCatDialogOpen(true);
            }}
          >
            <FolderPlusIcon />
            Add Category
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={bundle.categories.length === 0}
            onClick={() => openItemEditor(null, 'basic')}
          >
            <PlusIcon />
            Add Dish
          </Button>
        </div>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Could not load menu</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void loadAll(false)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loading ? (
        <MenuSkeleton />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* Categories Rail */}
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3.5 [.border-b]:pb-3.5">
              <CardTitle className="text-sm">Categories</CardTitle>
              <CardAction>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Add category"
                  onClick={() => {
                    setEditingCat(null);
                    setCatDialogOpen(true);
                  }}
                >
                  <PlusIcon />
                </Button>
              </CardAction>
            </CardHeader>

            <CardContent className="p-2">
              {sortedCategories.length === 0 ? (
                <div className="space-y-3 p-3 text-center">
                  <p className="text-muted-foreground text-xs">
                    No categories yet. Create one to organize your dishes.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setEditingCat(null);
                      setCatDialogOpen(true);
                    }}
                  >
                    <FolderPlusIcon />
                    Add Category
                  </Button>
                </div>
              ) : (
                <ScrollArea className="max-h-[560px]">
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCatId(ALL_CATEGORIES_ID);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        selectedCatId === ALL_CATEGORIES_ID
                          ? 'bg-accent text-accent-foreground font-medium'
                          : 'text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <span>All Dishes</span>
                      <Badge variant="secondary" className="tabular-nums">
                        {bundle.items.length}
                      </Badge>
                    </button>

                    <Separator className="my-1" />

                    {sortedCategories.map((cat) => {
                      const count = itemCountByCat.get(cat.id) ?? 0;
                      const isSelected = selectedCatId === cat.id;
                      const isScheduled = (cat.availability_schedule?.windows?.length ?? 0) > 0;
                      return (
                        <div
                          key={cat.id}
                          className={`group flex items-center gap-1 rounded-md pr-1 transition-colors ${
                            isSelected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCatId(cat.id);
                              setPage(1);
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`truncate text-sm ${isSelected ? 'font-medium' : ''}`}
                                >
                                  {cat.name}
                                </span>
                                {isScheduled ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <ClockIcon className="text-muted-foreground size-3.5 shrink-0" />
                                    </TooltipTrigger>
                                    <TooltipContent>Has scheduled serving hours</TooltipContent>
                                  </Tooltip>
                                ) : null}
                              </div>
                              <p className="text-muted-foreground text-xs tabular-nums">
                                {count} dish{count === 1 ? '' : 'es'}
                                {isScheduled ? ' · Scheduled' : ''}
                              </p>
                            </div>
                          </button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Actions for ${cat.name}`}
                                className="opacity-70 group-hover:opacity-100"
                              >
                                <MoreHorizontalIcon />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onSelect={() => {
                                  setEditingCat(cat);
                                  setCatDialogOpen(true);
                                }}
                              >
                                <Edit3Icon />
                                Edit category
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setPendingDelete({ kind: 'category', target: cat })}
                              >
                                <Trash2Icon />
                                Delete category
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          {/* Dishes Workspace */}
          <Card className="gap-0 py-0">
            <CardHeader className="gap-3 border-b px-5 py-4 [.border-b]:pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">
                    {selectedCategory ? selectedCategory.name : 'All Dishes'}
                  </CardTitle>
                  <Badge variant="secondary" className="tabular-nums">
                    {filteredItems.length}
                  </Badge>
                  {selectedCategory ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => {
                        setEditingCat(selectedCategory);
                        setCatDialogOpen(true);
                      }}
                    >
                      <Edit3Icon />
                      Edit
                    </Button>
                  ) : null}
                </div>

                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={stockFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setStockFilter(v as StockFilter);
                      setPage(1);
                    }
                  }}
                >
                  <ToggleGroupItem value="all">All</ToggleGroupItem>
                  <ToggleGroupItem value="in">In Stock</ToggleGroupItem>
                  <ToggleGroupItem value="out">Out ({summary.outCount})</ToggleGroupItem>
                  <ToggleGroupItem value="hidden">Hidden</ToggleGroupItem>
                </ToggleGroup>
              </div>

              {/* Search & Faceted Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    type="search"
                    aria-label="Search dishes"
                    placeholder="Search dish, variant, or short code..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className="pr-8 pl-9"
                  />
                  {search ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                      className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                    >
                      <XIcon className="size-4" />
                    </button>
                  ) : null}
                </div>

                <Select
                  value={dietFilter}
                  onValueChange={(v) => {
                    setDietFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Diets</SelectItem>
                    {DIETARY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={orderTypeFilter}
                  onValueChange={(v) => {
                    setOrderTypeFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-[145px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Channels</SelectItem>
                    {ORDER_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={tagFilter}
                  onValueChange={(v) => {
                    setTagFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Tags</SelectItem>
                    {MENU_TAG_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {hasActiveFilters ? (
                  <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                    Clear
                  </Button>
                ) : null}
              </div>

              {selectedIds.size > 0 ? (
                <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                  <span className="font-medium tabular-nums">
                    {selectedIds.size} dish{selectedIds.size === 1 ? '' : 'es'} selected
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void bulkSetVisibility(true)}
                    >
                      <EyeIcon />
                      Show on POS
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void bulkSetVisibility(false)}
                    >
                      <EyeOffIcon />
                      Hide from POS
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Deselect
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardHeader>

            <CardContent className="p-0">
              {bundle.items.length === 0 ? (
                <div className="p-8">
                  <Empty className="border-0 py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <BookOpenTextIcon />
                      </EmptyMedia>
                      <EmptyTitle>This outlet menu is empty</EmptyTitle>
                      <EmptyDescription>
                        {otherOutlets.length > 0
                          ? 'Create categories and dishes from scratch, or copy an independent snapshot from another outlet.'
                          : 'Create your first category, then add dishes with optional variants, add-ons, and combos.'}
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent className="flex-row flex-wrap justify-center">
                      {otherOutlets.length > 0 ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setCopySourceOutletId(otherOutlets[0]?.id ?? '');
                            setCopyDialogOpen(true);
                          }}
                        >
                          Copy from Outlet
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        onClick={() => {
                          if (bundle.categories.length === 0) {
                            setEditingCat(null);
                            setCatDialogOpen(true);
                          } else {
                            openItemEditor(null, 'basic');
                          }
                        }}
                      >
                        {bundle.categories.length === 0 ? 'Add Category' : 'Add Dish'}
                      </Button>
                    </EmptyContent>
                  </Empty>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="p-8">
                  <Empty className="border-0 py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <UtensilsCrossedIcon />
                      </EmptyMedia>
                      <EmptyTitle>
                        {hasActiveFilters
                          ? 'No matching dishes'
                          : `No dishes in ${selectedCategory?.name ?? 'this category'}`}
                      </EmptyTitle>
                      <EmptyDescription>
                        {hasActiveFilters
                          ? 'Try adjusting or clearing your search and filters.'
                          : 'Add your first dish to this category.'}
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      {hasActiveFilters ? (
                        <Button type="button" variant="outline" onClick={clearFilters}>
                          Clear Filters
                        </Button>
                      ) : (
                        <Button type="button" onClick={() => openItemEditor(null, 'basic')}>
                          Add Dish
                        </Button>
                      )}
                    </EmptyContent>
                  </Empty>
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10 pl-4">
                          <Checkbox
                            aria-label="Select all dishes on page"
                            checked={
                              allPageSelected ? true : somePageSelected ? 'indeterminate' : false
                            }
                            onCheckedChange={(v) => togglePageSelection(v === true)}
                          />
                        </TableHead>
                        <TableHead>Dish</TableHead>
                        {!selectedCategory ? <TableHead>Category</TableHead> : null}
                        <TableHead className="text-right">Price</TableHead>
                        <TableHead>Availability</TableHead>
                        <TableHead className="pr-4 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedItems.map((item) => {
                        const vars = varsByItem.get(item.id) ?? [];
                        const addonCount = addonCountByItem.get(item.id) ?? 0;
                        const isExpanded = expandedIds.has(item.id);
                        const restoreHint = !item.is_available
                          ? formatRestoreHint(item.auto_turn_on_at)
                          : null;

                        const meta: string[] = [
                          formatDietaryLabel(item.dietary_type),
                          item.kitchen_station,
                        ];
                        if (item.item_type === 'COMBO') meta.push('Combo');
                        if (vars.length > 0) {
                          meta.push(`${vars.length} variant${vars.length === 1 ? '' : 's'}`);
                        }
                        if (addonCount > 0) {
                          meta.push(`${addonCount} add-on${addonCount === 1 ? '' : 's'}`);
                        }

                        return (
                          <Fragment key={item.id}>
                            <TableRow data-state={selectedIds.has(item.id) ? 'selected' : undefined}>
                              <TableCell className="pl-4">
                                <Checkbox
                                  aria-label={`Select ${item.name}`}
                                  checked={selectedIds.has(item.id)}
                                  onCheckedChange={(v) => toggleRowSelection(item.id, v === true)}
                                />
                              </TableCell>

                              <TableCell className="whitespace-normal">
                                <div className="flex items-start gap-2">
                                  {item.has_variations && vars.length > 0 ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label={`Toggle variants for ${item.name}`}
                                      onClick={() => toggleExpanded(item.id)}
                                      className="mt-0.5 shrink-0"
                                    >
                                      <ChevronRightIcon
                                        className={`size-3.5 transition-transform ${
                                          isExpanded ? 'rotate-90' : ''
                                        }`}
                                      />
                                    </Button>
                                  ) : (
                                    <span className="w-6 shrink-0" />
                                  )}

                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <DietaryMark type={item.dietary_type} />
                                      <button
                                        type="button"
                                        onClick={() => openItemEditor(item, 'basic')}
                                        className={`text-left text-sm font-medium hover:underline ${
                                          item.is_active ? 'text-foreground' : 'text-muted-foreground'
                                        }`}
                                      >
                                        {item.name}
                                      </button>
                                      {item.is_favorite ? (
                                        <StarIcon
                                          className="size-3.5 fill-amber-400 text-amber-500"
                                          aria-label="POS favorite"
                                        />
                                      ) : null}
                                      {item.short_code ? (
                                        <Badge variant="outline" className="font-mono text-[11px]">
                                          #{item.short_code}
                                        </Badge>
                                      ) : null}
                                    </div>
                                    <p className="text-muted-foreground text-xs">
                                      {meta.join(' · ')}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>

                              {!selectedCategory ? (
                                <TableCell className="text-muted-foreground text-sm">
                                  {item.category_name}
                                </TableCell>
                              ) : null}

                              <TableCell className="text-right font-medium tabular-nums">
                                {priceDisplay(item)}
                              </TableCell>

                              <TableCell>
                                {!item.is_active ? (
                                  <Badge variant="secondary">Hidden</Badge>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      size="sm"
                                      checked={item.is_available}
                                      disabled={togglingItemId === item.id}
                                      aria-label={`Toggle stock for ${item.name}`}
                                      onCheckedChange={(checked) =>
                                        void setAvailability(item, checked, 'manual')
                                      }
                                    />
                                    <div className="min-w-0">
                                      <span
                                        className={`text-xs font-medium ${
                                          item.is_available
                                            ? 'text-foreground'
                                            : 'text-amber-600 dark:text-amber-400'
                                        }`}
                                      >
                                        {item.is_available ? 'In Stock' : 'Out'}
                                      </span>
                                      {restoreHint ? (
                                        <p className="text-muted-foreground text-[11px]">
                                          {restoreHint}
                                        </p>
                                      ) : null}
                                    </div>
                                    {item.is_available ? (
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button
                                            type="button"
                                            size="icon-xs"
                                            variant="ghost"
                                            aria-label={`Pause ${item.name} temporarily`}
                                          >
                                            <ClockIcon className="text-muted-foreground size-3.5" />
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent align="start" className="w-52 p-2">
                                          <p className="text-muted-foreground px-2 py-1 text-xs font-medium">
                                            Pause availability
                                          </p>
                                          <div className="flex flex-col gap-0.5">
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="ghost"
                                              className="justify-start"
                                              onClick={() => void setAvailability(item, false, '2h')}
                                            >
                                              Pause 2 hours
                                            </Button>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="ghost"
                                              className="justify-start"
                                              onClick={() => void setAvailability(item, false, '4h')}
                                            >
                                              Pause 4 hours
                                            </Button>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="ghost"
                                              className="justify-start"
                                              onClick={() =>
                                                void setAvailability(item, false, 'tomorrow6am')
                                              }
                                            >
                                              Until tomorrow 6 AM
                                            </Button>
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    ) : null}
                                  </div>
                                )}
                              </TableCell>

                              <TableCell className="pr-4 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    onClick={() => openItemEditor(item, 'basic')}
                                  >
                                    Edit
                                  </Button>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        type="button"
                                        size="icon-xs"
                                        variant="ghost"
                                        aria-label={`More actions for ${item.name}`}
                                      >
                                        <MoreHorizontalIcon />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      {item.is_available ? (
                                        <>
                                          <DropdownMenuItem
                                            onSelect={() =>
                                              void setAvailability(item, false, '2h')
                                            }
                                          >
                                            Pause 2 hours
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onSelect={() =>
                                              void setAvailability(item, false, '4h')
                                            }
                                          >
                                            Pause 4 hours
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onSelect={() =>
                                              void setAvailability(item, false, 'tomorrow6am')
                                            }
                                          >
                                            Until tomorrow 6 AM
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onSelect={() =>
                                              void setAvailability(item, false, 'manual')
                                            }
                                          >
                                            Mark unavailable
                                          </DropdownMenuItem>
                                        </>
                                      ) : (
                                        <DropdownMenuItem
                                          onSelect={() =>
                                            void setAvailability(item, true, 'manual')
                                          }
                                        >
                                          Mark back in stock
                                        </DropdownMenuItem>
                                      )}
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem onSelect={() => void duplicateItem(item)}>
                                        <CopyIcon />
                                        Duplicate dish
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onSelect={() => void toggleVisibility(item)}>
                                        {item.is_active ? <EyeOffIcon /> : <EyeIcon />}
                                        {item.is_active ? 'Hide from POS' : 'Show on POS'}
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onSelect={() =>
                                          setPendingDelete({ kind: 'item', target: item })
                                        }
                                      >
                                        <Trash2Icon />
                                        Delete dish
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>

                            {isExpanded && vars.length > 0 ? (
                              <TableRow className="bg-muted/30 hover:bg-muted/30">
                                <TableCell colSpan={colCount} className="px-6 py-3">
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-muted-foreground text-xs font-medium">
                                        Variations for {item.name}
                                      </span>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        onClick={() => openItemEditor(item, 'variations')}
                                      >
                                        Manage variants
                                      </Button>
                                    </div>
                                    <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                                      {vars.map((v) => (
                                        <div
                                          key={v.id}
                                          className="bg-background flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-xs"
                                        >
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="truncate font-medium">{v.name}</span>
                                              {v.is_default ? (
                                                <Badge variant="secondary" className="text-[10px]">
                                                  Default
                                                </Badge>
                                              ) : null}
                                              {v.short_code ? (
                                                <span className="text-muted-foreground font-mono text-[10px]">
                                                  #{v.short_code}
                                                </span>
                                              ) : null}
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-medium tabular-nums">
                                              {formatINR(v.price_minor)}
                                            </span>
                                            <Badge
                                              variant={v.is_available ? 'outline' : 'secondary'}
                                              className="text-[10px]"
                                            >
                                              {v.is_available ? 'In stock' : 'Out'}
                                            </Badge>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>

                  {/* Pagination Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                    <span className="text-muted-foreground text-xs tabular-nums">
                      Showing {pageStart}–{pageEnd} of {filteredItems.length}
                    </span>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-xs">Rows</span>
                        <Select
                          value={String(pageSize)}
                          onValueChange={(v) => {
                            setPageSize(Number(v));
                            setPage(1);
                          }}
                        >
                          <SelectTrigger size="sm" className="w-[70px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10</SelectItem>
                            <SelectItem value="15">15</SelectItem>
                            <SelectItem value="25">25</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <span className="text-muted-foreground px-2 text-xs tabular-nums">
                          Page {safePage} of {totalPages}
                        </span>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Category Editor Dialog */}
      <CategoryEditorDialog
        api={api}
        outletId={outletId}
        open={catDialogOpen}
        editing={editingCat}
        allCategories={bundle.categories}
        onOpenChange={setCatDialogOpen}
        onSaved={() => loadAll(true)}
      />

      {/* Dish Editor Sheet */}
      <ItemEditorSheet
        api={api}
        outletId={outletId}
        open={itemSheetOpen}
        editing={editingItem}
        initialTab={itemSheetTab}
        defaultCategoryId={selectedCategory?.id}
        bundle={bundle}
        taxGroups={taxGroups}
        sections={sections}
        kitchenStations={kitchenStations}
        onOpenChange={setItemSheetOpen}
        onSaved={() => loadAll(true)}
      />

      {/* Copy Menu Dialog */}
      <Dialog open={copyDialogOpen} onOpenChange={(next) => !busy && setCopyDialogOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Copy Menu from Another Outlet</DialogTitle>
            <DialogDescription>
              Copies categories, dishes, variants, add-ons, and prices as an independent snapshot
              for {outlet.trade_name}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label>Source Outlet</Label>
            <Select value={copySourceOutletId} onValueChange={setCopySourceOutletId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose source outlet" />
              </SelectTrigger>
              <SelectContent>
                {otherOutlets.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.trade_name} ({o.outlet_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={!copySourceOutletId || busy}
              onClick={() => void handleCopyFromOutlet()}
            >
              {busy ? 'Copying…' : 'Copy Menu'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation AlertDialog */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !busy && !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === 'category'
                ? `Delete category "${pendingDelete.target.name}"?`
                : `Delete dish "${pendingDelete?.target.name ?? ''}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === 'category'
                ? (itemCountByCat.get(pendingDelete.target.id) ?? 0) > 0
                  ? `This category still contains ${itemCountByCat.get(pendingDelete.target.id)} dish(es). Move or delete those dishes first before deleting it.`
                  : 'This permanently deletes the empty category from this outlet menu.'
                : 'This permanently removes the dish, its variants, and its add-ons from this outlet menu.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={
                busy ||
                (pendingDelete?.kind === 'category' &&
                  (itemCountByCat.get(pendingDelete.target.id) ?? 0) > 0)
              }
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {busy ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
