import {
  AlertCircleIcon,
  BookOpenTextIcon,
  CopyIcon,
  Edit3Icon,
  EyeIcon,
  EyeOffIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  StoreIcon,
  Trash2Icon,
  UtensilsCrossedIcon,
  XIcon,
} from '@/components/icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { Button } from '@/components/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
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
} from '@/lib/index';
import { CategoryEditorDialog } from './menu/CategoryEditorDialog.tsx';
import { ItemEditorSheet, type ItemEditorTab } from './menu/ItemEditorSheet.tsx';
import { DietaryMark } from './menu/menu-utils.tsx';

type MenuTabId = 'dishes' | 'categories';
const ALL_CATEGORIES_FILTER = '__ALL__';

type PendingDelete =
  | { kind: 'category'; target: MenuCategoryDto }
  | { kind: 'item'; target: MenuItemDto };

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

function TableSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border p-4">
      {[0, 1, 2, 3, 4].map((k) => (
        <Skeleton key={k} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function MenuPage({
  api,
  outlet,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
}) {
  const outletId = outlet?.id ?? '';

  const [bundle, setBundle] = useState<CatalogBundleDto>(EMPTY_BUNDLE);
  const [sections, setSections] = useState<FloorSectionDto[]>([]);
  const [kitchenStations, setKitchenStations] = useState<KitchenStationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MenuTabId>('dishes');
  const [dishSearch, setDishSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL_CATEGORIES_FILTER);
  const [categorySearch, setCategorySearch] = useState('');

  // Dialog & Sheet state
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategoryDto | null>(null);
  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDto | null>(null);
  const [itemSheetTab, setItemSheetTab] = useState<ItemEditorTab>('basic');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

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
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const [menuRes, floorRes, stationRes] = await Promise.all([
          api.request<CatalogBundleDto>(`/api/v1/outlets/${outletId}/menu`, {
            signal: controller.signal,
          }),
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
        setSections(floorRes.sections ?? []);
        setKitchenStations(stationRes);
        setCategoryFilter((prev) =>
          prev === ALL_CATEGORIES_FILTER || menuRes.categories.some((c) => c.id === prev)
            ? prev
            : ALL_CATEGORIES_FILTER,
        );
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load outlet menu.'));
        }
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [api, outletId],
  );

  useEffect(() => {
    setBundle(EMPTY_BUNDLE);
    setSections([]);
    setKitchenStations([]);
    setLoadError(null);
    setCatDialogOpen(false);
    setItemSheetOpen(false);
    setPendingDelete(null);
    setEditingCat(null);
    setEditingItem(null);
    setDishSearch('');
    setCategorySearch('');
    setCategoryFilter(ALL_CATEGORIES_FILTER);
  }, [outletId]);

  useEffect(() => {
    void loadAll(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [loadAll]);

  const sortedCategories = useMemo(
    () => [...bundle.categories].sort((a, b) => a.display_order - b.display_order),
    [bundle.categories],
  );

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

  const filteredItems = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return bundle.items
      .filter((i) => {
        if (categoryFilter !== ALL_CATEGORIES_FILTER && i.category_id !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          i.name.toLowerCase().includes(q) ||
          (i.short_code?.toLowerCase().includes(q) ?? false) ||
          i.category_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.display_order - b.display_order);
  }, [bundle.items, categoryFilter, dishSearch]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return sortedCategories;
    return sortedCategories.filter((c) => c.name.toLowerCase().includes(q));
  }, [sortedCategories, categorySearch]);

  function openItemEditor(item: MenuItemDto | null, tab: ItemEditorTab = 'basic') {
    setEditingItem(item);
    setItemSheetTab(tab);
    setItemSheetOpen(true);
  }

  function openCategoryEditor(cat: MenuCategoryDto | null) {
    setEditingCat(cat);
    setCatDialogOpen(true);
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

  async function toggleAvailability(item: MenuItemDto, nextAvail: boolean) {
    setTogglingItemId(item.id);
    try {
      await api.request(`/api/v1/outlets/${outletId}/items/${item.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          is_available: nextAvail,
          auto_turn_on_at: null,
        }),
      });
      toast.success(
        nextAvail ? `${item.name} is back in stock.` : `${item.name} marked unavailable.`,
      );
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
      toast.success(
        item.is_active ? `${item.name} hidden from POS.` : `${item.name} restored to POS.`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Visibility update failed.'));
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
        if (categoryFilter === pendingDelete.target.id) {
          setCategoryFilter(ALL_CATEGORIES_FILTER);
        }
        toast.success('Category deleted.');
      } else {
        await api.request(`/api/v1/items/${pendingDelete.target.id}`, { method: 'DELETE' });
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

  const hasDishFilters = Boolean(dishSearch.trim()) || categoryFilter !== ALL_CATEGORIES_FILTER;

  return (
    <div className="flex flex-col gap-5">
      {loadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Couldn&apos;t load menu</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="xs" variant="outline" onClick={() => void loadAll(false)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MenuTabId)}>
        <TabsList>
          <TabsTrigger value="dishes">Dishes</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="dishes" className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                <Input
                  value={dishSearch}
                  onChange={(e) => setDishSearch(e.target.value)}
                  placeholder="Search dishes..."
                  className="pr-8 pl-8"
                  aria-label="Search dishes"
                />
                {dishSearch ? (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    onClick={() => setDishSearch('')}
                    aria-label="Clear search"
                  >
                    <XIcon />
                  </Button>
                ) : null}
              </div>

              {sortedCategories.length > 0 ? (
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-44" aria-label="Filter by category">
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_CATEGORIES_FILTER}>All categories</SelectItem>
                    {sortedCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>

            <Button type="button" onClick={() => openItemEditor(null)}>
              <PlusIcon />
              Add dish
            </Button>
          </div>

          {loading ? (
            <TableSkeleton />
          ) : bundle.items.length === 0 ? (
            <Empty className="min-h-[40vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UtensilsCrossedIcon />
                </EmptyMedia>
                <EmptyTitle>No dishes yet</EmptyTitle>
                <EmptyDescription>Add your first dish to get started.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" onClick={() => openItemEditor(null)}>
                  <PlusIcon />
                  Add dish
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredItems.length === 0 ? (
            <Empty className="min-h-[32vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon />
                </EmptyMedia>
                <EmptyTitle>No matching dishes</EmptyTitle>
                <EmptyDescription>Try a different search term or category filter.</EmptyDescription>
              </EmptyHeader>
              {hasDishFilters ? (
                <EmptyContent>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDishSearch('');
                      setCategoryFilter(ALL_CATEGORIES_FILTER);
                    }}
                  >
                    Clear filters
                  </Button>
                </EmptyContent>
              ) : null}
            </Empty>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dish</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="w-28 text-center">Available</TableHead>
                    <TableHead className="w-16 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => (
                    <TableRow key={item.id} className={!item.is_active ? 'opacity-60' : undefined}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <DietaryMark type={item.dietary_type} />
                          <button
                            type="button"
                            className="text-left font-medium hover:underline"
                            onClick={() => openItemEditor(item)}
                          >
                            {item.name}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.category_name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {priceDisplay(item)}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center">
                          <Switch
                            checked={item.is_active && item.is_available}
                            disabled={!item.is_active || togglingItemId === item.id}
                            onCheckedChange={(checked) => void toggleAvailability(item, checked)}
                            aria-label={`Toggle availability for ${item.name}`}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Actions for ${item.name}`}
                            >
                              <MoreHorizontalIcon />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => openItemEditor(item)}>
                              <Edit3Icon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void duplicateItem(item)}>
                              <CopyIcon />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void toggleVisibility(item)}>
                              {item.is_active ? <EyeOffIcon /> : <EyeIcon />}
                              {item.is_active ? 'Hide from POS' : 'Show on POS'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setPendingDelete({ kind: 'item', target: item })}
                            >
                              <Trash2Icon />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories" className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="Search categories..."
                className="pr-8 pl-8"
                aria-label="Search categories"
              />
              {categorySearch ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="absolute top-1/2 right-1 -translate-y-1/2"
                  onClick={() => setCategorySearch('')}
                  aria-label="Clear search"
                >
                  <XIcon />
                </Button>
              ) : null}
            </div>

            <Button type="button" onClick={() => openCategoryEditor(null)}>
              <PlusIcon />
              Add category
            </Button>
          </div>

          {loading ? (
            <TableSkeleton />
          ) : sortedCategories.length === 0 ? (
            <Empty className="min-h-[40vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BookOpenTextIcon />
                </EmptyMedia>
                <EmptyTitle>No categories yet</EmptyTitle>
                <EmptyDescription>
                  Create a category to organize the dishes on your menu.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" onClick={() => openCategoryEditor(null)}>
                  <PlusIcon />
                  Add category
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredCategories.length === 0 ? (
            <Empty className="min-h-[32vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon />
                </EmptyMedia>
                <EmptyTitle>No matching categories</EmptyTitle>
                <EmptyDescription>Try a different search term.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" variant="outline" onClick={() => setCategorySearch('')}>
                  Clear search
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="w-28 text-right">Dishes</TableHead>
                    <TableHead className="w-16 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCategories.map((cat) => (
                    <TableRow key={cat.id}>
                      <TableCell>
                        <button
                          type="button"
                          className="text-left font-medium hover:underline"
                          onClick={() => openCategoryEditor(cat)}
                        >
                          {cat.name}
                        </button>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-right tabular-nums">
                        {itemCountByCat.get(cat.id) ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Actions for ${cat.name}`}
                            >
                              <MoreHorizontalIcon />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => openCategoryEditor(cat)}>
                              <Edit3Icon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setPendingDelete({ kind: 'category', target: cat })}
                            >
                              <Trash2Icon />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <CategoryEditorDialog
        api={api}
        outletId={outletId}
        open={catDialogOpen}
        editing={editingCat}
        allCategories={bundle.categories}
        onOpenChange={setCatDialogOpen}
        onSaved={() => loadAll(true)}
      />

      <ItemEditorSheet
        api={api}
        outletId={outletId}
        open={itemSheetOpen}
        editing={editingItem}
        initialTab={itemSheetTab}
        defaultCategoryId={
          categoryFilter !== ALL_CATEGORIES_FILTER ? categoryFilter : undefined
        }
        bundle={bundle}
        sections={sections}
        kitchenStations={kitchenStations}
        onOpenChange={setItemSheetOpen}
        onSaved={() => loadAll(true)}
      />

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
