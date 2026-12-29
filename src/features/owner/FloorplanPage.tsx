import {
  AlertCircleIcon,
  ArrowUpDownIcon,
  Edit3Icon,
  EyeIcon,
  FolderPlusIcon,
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
  ApiError,
  getErrorMessage,
  type DiningTableDto,
  type FloorSectionDto,
  type OutletDto,
  type RasavaApiClient,
  type TablesBundleDto,
} from '@/lib/index';
import { ReorderDialog, type ReorderItem } from './floorplan/ReorderDialog.tsx';
import { SectionDialog } from './floorplan/SectionDialog.tsx';
import { TableDialog } from './floorplan/TableDialog.tsx';
import { getSectionStats } from './floorplan/floorplan-utils.ts';

type FloorplanTabId = 'tables' | 'areas';
const ALL_AREAS_FILTER = '__ALL__';
const NO_AREA_FILTER = '__NO_AREA__';

type PendingDelete =
  | { kind: 'section'; target: FloorSectionDto; tableCount: number }
  | { kind: 'table'; target: DiningTableDto; activeOrderCount: number };

type ReorderTarget =
  | { kind: 'areas' }
  | { kind: 'tables'; sectionId: string | null; title: string };

function TableSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border p-4">
      {[0, 1, 2, 3, 4].map((k) => (
        <Skeleton key={k} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function FloorplanPage({
  api,
  outlet,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
}) {
  const outletId = outlet?.id ?? '';

  const [data, setData] = useState<TablesBundleDto>({ sections: [], tables: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [togglingTableId, setTogglingTableId] = useState<string | null>(null);
  const [togglingSectionId, setTogglingSectionId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<FloorplanTabId>('tables');
  const [tableSearch, setTableSearch] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>(ALL_AREAS_FILTER);

  // Dialog states
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<FloorSectionDto | null>(null);
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTableDto | null>(null);
  const [reorderTarget, setReorderTarget] = useState<ReorderTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      abortRef.current?.abort();
      if (!outletId) {
        setLoading(false);
        return;
      }
      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      if (!isRefresh) setLoading(true);
      setLoadError(null);
      try {
        const res = await api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setData(res);
        setAreaFilter((prev) =>
          prev === ALL_AREAS_FILTER ||
          prev === NO_AREA_FILTER ||
          res.sections.some((s) => s.id === prev)
            ? prev
            : ALL_AREAS_FILTER,
        );
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load floorplan.'));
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
    setData({ sections: [], tables: [] });
    setLoadError(null);
    setActiveTab('tables');
    setTableSearch('');
    setAreaSearch('');
    setAreaFilter(ALL_AREAS_FILTER);
    setSectionDialogOpen(false);
    setTableDialogOpen(false);
    setEditingSection(null);
    setEditingTable(null);
    setReorderTarget(null);
    setPendingDelete(null);
    void load(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  const sortedSections = useMemo(
    () => [...data.sections].sort((a, b) => a.display_order - b.display_order),
    [data.sections],
  );

  const sectionById = useMemo(
    () => new Map(data.sections.map((s) => [s.id, s])),
    [data.sections],
  );

  const activeOrdersByTable = data.table_active_orders ?? {};
  const hasUngroupedTables = useMemo(
    () => data.tables.some((t) => !t.section_id),
    [data.tables],
  );

  const filteredTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return [...data.tables]
      .sort((a, b) => {
        const orderA = a.section_id
          ? (sectionById.get(a.section_id)?.display_order ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER;
        const orderB = b.section_id
          ? (sectionById.get(b.section_id)?.display_order ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return a.display_order - b.display_order;
      })
      .filter((t) => {
        if (areaFilter === NO_AREA_FILTER && t.section_id !== null) return false;
        if (
          areaFilter !== ALL_AREAS_FILTER &&
          areaFilter !== NO_AREA_FILTER &&
          t.section_id !== areaFilter
        ) {
          return false;
        }
        if (q) {
          const areaName = t.section_id ? (sectionById.get(t.section_id)?.name ?? '') : '';
          if (
            !t.table_code.toLowerCase().includes(q) &&
            !areaName.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      });
  }, [data.tables, areaFilter, tableSearch, sectionById]);

  const filteredSections = useMemo(() => {
    const q = areaSearch.trim().toLowerCase();
    if (!q) return sortedSections;
    return sortedSections.filter((s) => s.name.toLowerCase().includes(q));
  }, [sortedSections, areaSearch]);

  // Scope for table reordering: requires a single area (or No area / zero sections)
  const reorderableTableScope = useMemo<{
    sectionId: string | null;
    title: string;
    count: number;
  } | null>(() => {
    if (tableSearch.trim() !== '') return null;
    if (sortedSections.length === 0) {
      return data.tables.length > 1
        ? { sectionId: null, title: 'Reorder tables', count: data.tables.length }
        : null;
    }
    if (areaFilter === ALL_AREAS_FILTER) return null;
    if (areaFilter === NO_AREA_FILTER) {
      const count = data.tables.filter((t) => !t.section_id).length;
      return count > 1 ? { sectionId: null, title: 'Reorder tables — No area', count } : null;
    }
    const sec = sectionById.get(areaFilter);
    if (!sec) return null;
    const count = data.tables.filter((t) => t.section_id === sec.id).length;
    return count > 1 ? { sectionId: sec.id, title: `Reorder tables — ${sec.name}`, count } : null;
  }, [tableSearch, sortedSections.length, areaFilter, data.tables, sectionById]);

  const reorderItems = useMemo<ReorderItem[]>(() => {
    if (!reorderTarget) return [];
    if (reorderTarget.kind === 'areas') {
      return sortedSections.map((sec) => ({ id: sec.id, label: sec.name }));
    }
    return [...data.tables]
      .filter((t) => t.section_id === reorderTarget.sectionId)
      .sort((a, b) => a.display_order - b.display_order)
      .map((tbl) => ({
        id: tbl.id,
        label: tbl.table_code,
        meta:
          tbl.seat_capacity !== null
            ? `${tbl.seat_capacity} person${tbl.seat_capacity === 1 ? '' : 's'}`
            : undefined,
      }));
  }, [reorderTarget, sortedSections, data.tables]);

  function openNewSection() {
    setEditingSection(null);
    setSectionDialogOpen(true);
  }

  function openEditSection(sec: FloorSectionDto) {
    setEditingSection(sec);
    setSectionDialogOpen(true);
  }

  function openNewTable() {
    setEditingTable(null);
    setTableDialogOpen(true);
  }

  function openEditTable(table: DiningTableDto) {
    setEditingTable(table);
    setTableDialogOpen(true);
  }

  function requestDeleteSection(sec: FloorSectionDto) {
    const tableCount = data.tables.filter((t) => t.section_id === sec.id).length;
    setPendingDelete({ kind: 'section', target: sec, tableCount });
  }

  function requestDeleteTable(tbl: DiningTableDto) {
    const activeOrderCount = activeOrdersByTable[tbl.id] ?? 0;
    setPendingDelete({ kind: 'table', target: tbl, activeOrderCount });
  }

  async function handleToggleTableActive(tbl: DiningTableDto) {
    setTogglingTableId(tbl.id);
    try {
      await api.request(`/api/v1/tables/${tbl.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          is_active: !tbl.is_active,
          expected_version: tbl.version,
        }),
      });
      await load(true);
      toast.success(`${tbl.table_code} ${tbl.is_active ? 'deactivated' : 'activated'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update table.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setTogglingTableId(null);
    }
  }

  async function handleSetSectionTablesActive(sec: FloorSectionDto, isActive: boolean) {
    setTogglingSectionId(sec.id);
    try {
      const res = await api.request<{ affected: number }>(
        `/api/v1/sections/${sec.id}/tables-active`,
        {
          method: 'POST',
          body: JSON.stringify({ is_active: isActive }),
        },
      );
      await load(true);
      if (res.affected === 0) {
        toast.info(
          `All tables in "${sec.name}" are already ${isActive ? 'active' : 'inactive'}.`,
        );
      } else {
        toast.success(
          `${isActive ? 'Activated' : 'Deactivated'} ${res.affected} table${res.affected === 1 ? '' : 's'} in "${sec.name}".`,
        );
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update tables in area.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setTogglingSectionId(null);
    }
  }

  async function saveSectionOrder(orderedIds: string[]) {
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/sections/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ ordered_ids: orderedIds }),
      });
      setReorderTarget(null);
      await load(true);
      toast.success('Updated area display order.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to reorder areas.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
  }

  async function saveTableOrder(sectionId: string | null, orderedIds: string[]) {
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/tables/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          section_id: sectionId,
          ordered_ids: orderedIds,
        }),
      });
      setReorderTarget(null);
      await load(true);
      toast.success('Updated table display order.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to reorder tables.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'section' && pendingDelete.tableCount > 0) {
      setPendingDelete(null);
      return;
    }
    if (pendingDelete.kind === 'table' && pendingDelete.activeOrderCount > 0) {
      setPendingDelete(null);
      return;
    }
    setBusy(true);
    try {
      if (pendingDelete.kind === 'section') {
        await api.request(`/api/v1/sections/${pendingDelete.target.id}`, {
          method: 'DELETE',
        });
        toast.success(`Deleted area "${pendingDelete.target.name}".`);
        if (areaFilter === pendingDelete.target.id) {
          setAreaFilter(ALL_AREAS_FILTER);
        }
      } else {
        await api.request(`/api/v1/tables/${pendingDelete.target.id}`, {
          method: 'DELETE',
        });
        toast.success(`Deleted table ${pendingDelete.target.table_code}.`);
      }
      setPendingDelete(null);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed.'));
      if (err instanceof ApiError && err.status === 409) {
        setPendingDelete(null);
        void load(true);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!outlet) {
    return (
      <Empty className="min-h-[50vh]">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <StoreIcon />
          </EmptyMedia>
          <EmptyTitle>No outlet selected</EmptyTitle>
          <EmptyDescription>
            Select an outlet from the sidebar to manage its areas and tables.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const deleteBlocked = Boolean(
    pendingDelete &&
      (pendingDelete.kind === 'section'
        ? pendingDelete.tableCount > 0
        : pendingDelete.activeOrderCount > 0),
  );

  const defaultSectionForNewTable =
    areaFilter !== ALL_AREAS_FILTER && areaFilter !== NO_AREA_FILTER ? areaFilter : null;

  return (
    <div className="flex flex-col gap-5">
      {loadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Could not load areas &amp; tables</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void load(false)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as FloorplanTabId)}>
        <TabsList>
          <TabsTrigger value="tables">Tables</TabsTrigger>
          <TabsTrigger value="areas">Areas</TabsTrigger>
        </TabsList>

        {/* TAB 1: TABLES */}
        <TabsContent value="tables" className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <SearchIcon
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  type="search"
                  aria-label="Search tables"
                  placeholder="Search tables…"
                  value={tableSearch}
                  disabled={loading || data.tables.length === 0}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="px-9"
                />
                {tableSearch ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Clear table search"
                    onClick={() => setTableSearch('')}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2"
                  >
                    <XIcon />
                  </Button>
                ) : null}
              </div>

              {sortedSections.length > 0 ? (
                <Select value={areaFilter} onValueChange={setAreaFilter}>
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="All areas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_AREAS_FILTER}>All areas</SelectItem>
                    {sortedSections.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                    {hasUngroupedTables ? (
                      <SelectItem value={NO_AREA_FILTER}>No area</SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {reorderableTableScope ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setReorderTarget({
                      kind: 'tables',
                      sectionId: reorderableTableScope.sectionId,
                      title: reorderableTableScope.title,
                    })
                  }
                >
                  <ArrowUpDownIcon />
                  Reorder
                </Button>
              ) : null}

              <Button type="button" onClick={openNewTable}>
                <PlusIcon />
                Add table
              </Button>
            </div>
          </div>

          {loading ? (
            <TableSkeleton />
          ) : data.tables.length === 0 ? (
            <Empty className="min-h-[40vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UtensilsCrossedIcon />
                </EmptyMedia>
                <EmptyTitle>No tables yet</EmptyTitle>
                <EmptyDescription>
                  Add your first dining table. Areas and number of persons are optional.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" onClick={openNewTable}>
                  <PlusIcon />
                  Add table
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredTables.length === 0 ? (
            <Empty className="border py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon />
                </EmptyMedia>
                <EmptyTitle>No matching tables</EmptyTitle>
                <EmptyDescription>Try clearing your search or area filter.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setTableSearch('');
                    setAreaFilter(ALL_AREAS_FILTER);
                  }}
                >
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Table</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead className="text-right">No. of persons</TableHead>
                    <TableHead className="text-center">Active</TableHead>
                    <TableHead className="w-16 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTables.map((tbl) => {
                    const areaName = tbl.section_id ? sectionById.get(tbl.section_id)?.name : null;
                    return (
                      <TableRow key={tbl.id}>
                        <TableCell className="pl-4 font-medium tabular-nums">
                          <button
                            type="button"
                            onClick={() => openEditTable(tbl)}
                            className="hover:underline"
                          >
                            {tbl.table_code}
                          </button>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {areaName ?? '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-right tabular-nums">
                          {tbl.seat_capacity !== null ? tbl.seat_capacity : '—'}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex justify-center">
                            <Switch
                              size="sm"
                              checked={tbl.is_active}
                              disabled={busy || togglingTableId === tbl.id}
                              aria-label={`Toggle ${tbl.table_code} active`}
                              onCheckedChange={() => void handleToggleTableActive(tbl)}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Actions for ${tbl.table_code}`}
                              >
                                <MoreHorizontalIcon />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openEditTable(tbl)}>
                                <Edit3Icon />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => requestDeleteTable(tbl)}
                              >
                                <Trash2Icon />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: AREAS */}
        <TabsContent value="areas" className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <SearchIcon
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden
              />
              <Input
                type="search"
                aria-label="Search areas"
                placeholder="Search areas…"
                value={areaSearch}
                disabled={loading || sortedSections.length === 0}
                onChange={(e) => setAreaSearch(e.target.value)}
                className="px-9"
              />
              {areaSearch ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Clear area search"
                  onClick={() => setAreaSearch('')}
                  className="absolute top-1/2 right-1.5 -translate-y-1/2"
                >
                  <XIcon />
                </Button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {sortedSections.length > 1 && areaSearch.trim() === '' ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReorderTarget({ kind: 'areas' })}
                >
                  <ArrowUpDownIcon />
                  Reorder
                </Button>
              ) : null}

              <Button type="button" onClick={openNewSection}>
                <FolderPlusIcon />
                Add area
              </Button>
            </div>
          </div>

          {loading ? (
            <TableSkeleton />
          ) : sortedSections.length === 0 ? (
            <Empty className="min-h-[40vh] border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderPlusIcon />
                </EmptyMedia>
                <EmptyTitle>No areas yet</EmptyTitle>
                <EmptyDescription>
                  Create dining areas like Main Hall, AC Dining, or Rooftop to group your tables.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" onClick={openNewSection}>
                  <FolderPlusIcon />
                  Add area
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredSections.length === 0 ? (
            <Empty className="border py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon />
                </EmptyMedia>
                <EmptyTitle>No matching areas</EmptyTitle>
                <EmptyDescription>Try a different search term.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button type="button" variant="outline" onClick={() => setAreaSearch('')}>
                  Clear search
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Area</TableHead>
                    <TableHead className="text-right">Tables</TableHead>
                    <TableHead className="w-16 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSections.map((sec) => {
                    const secTables = data.tables.filter((t) => t.section_id === sec.id);
                    const hasTables = secTables.length > 0;
                    const anyInactive = secTables.some((t) => !t.is_active);
                    const isToggling = togglingSectionId === sec.id;

                    return (
                      <TableRow key={sec.id}>
                        <TableCell className="pl-4 font-medium">
                          <button
                            type="button"
                            onClick={() => openEditSection(sec)}
                            className="hover:underline"
                          >
                            {sec.name}
                          </button>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {hasTables ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAreaFilter(sec.id);
                                setActiveTab('tables');
                              }}
                              className="text-muted-foreground hover:text-foreground hover:underline"
                            >
                              {secTables.length}
                            </button>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Actions for ${sec.name}`}
                              >
                                <MoreHorizontalIcon />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openEditSection(sec)}>
                                <Edit3Icon />
                                Edit area
                              </DropdownMenuItem>
                              {hasTables && anyInactive ? (
                                <DropdownMenuItem
                                  disabled={busy || isToggling}
                                  onSelect={() => void handleSetSectionTablesActive(sec, true)}
                                >
                                  <EyeIcon />
                                  Activate all tables
                                </DropdownMenuItem>
                              ) : null}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => requestDeleteSection(sec)}
                              >
                                <Trash2Icon />
                                Delete area
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Reorder Dialog */}
      <ReorderDialog
        open={Boolean(reorderTarget)}
        title={reorderTarget?.kind === 'areas' ? 'Reorder areas' : (reorderTarget?.title ?? 'Reorder tables')}
        description="Drag rows or use arrows to set the display order, then save."
        items={reorderItems}
        saving={busy}
        onOpenChange={(open) => !busy && !open && setReorderTarget(null)}
        onSave={async (orderedIds) => {
          if (!reorderTarget) return;
          if (reorderTarget.kind === 'areas') {
            await saveSectionOrder(orderedIds);
          } else {
            await saveTableOrder(reorderTarget.sectionId, orderedIds);
          }
        }}
      />

      {/* Area Dialog */}
      <SectionDialog
        api={api}
        outletId={outletId}
        open={sectionDialogOpen}
        editing={editingSection}
        existingNames={data.sections.map((s) => s.name)}
        priceOverrideCount={
          editingSection ? getSectionStats(data, editingSection).price_override_count : 0
        }
        onOpenChange={setSectionDialogOpen}
        onSaved={async (saved, isNew) => {
          await load(true);
          toast.success(isNew ? `Created area "${saved.name}".` : `Updated "${saved.name}".`);
        }}
      />

      {/* Table Dialog */}
      <TableDialog
        api={api}
        outletId={outletId}
        open={tableDialogOpen}
        editing={editingTable}
        sections={sortedSections}
        existingTables={data.tables}
        defaultSectionId={defaultSectionForNewTable}
        activeOrderCount={editingTable ? (activeOrdersByTable[editingTable.id] ?? 0) : 0}
        onOpenChange={setTableDialogOpen}
        onSaved={async (saved, isNew) => {
          await load(true);
          toast.success(
            isNew ? `Added table ${saved.table_code}.` : `Updated table ${saved.table_code}.`,
          );
        }}
        onRequestDelete={requestDeleteTable}
      />

      {/* Strict Delete AlertDialog */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !busy && !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === 'section'
                ? pendingDelete.tableCount > 0
                  ? `Cannot delete "${pendingDelete.target.name}"`
                  : `Delete "${pendingDelete.target.name}"?`
                : pendingDelete && pendingDelete.activeOrderCount > 0
                  ? `Cannot delete ${pendingDelete.target.table_code}`
                  : `Delete table ${pendingDelete?.target.table_code}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === 'section'
                ? pendingDelete.tableCount > 0
                  ? `This area still contains ${pendingDelete.tableCount} table${pendingDelete.tableCount === 1 ? '' : 's'}. Delete all tables in "${pendingDelete.target.name}" first before deleting the area.`
                  : `Permanently delete "${pendingDelete.target.name}"? Linked POS terminals will update immediately.`
                : pendingDelete && pendingDelete.activeOrderCount > 0
                  ? `${pendingDelete.target.table_code} has ${pendingDelete.activeOrderCount} active order${pendingDelete.activeOrderCount === 1 ? '' : 's'}. Close the open bill before deleting this table.`
                  : `Permanently delete table ${pendingDelete?.target.table_code}? Linked POS terminals will update immediately.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {deleteBlocked ? (
              <AlertDialogAction onClick={() => setPendingDelete(null)}>Close</AlertDialogAction>
            ) : (
              <>
                <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={busy}
                  onClick={(e) => {
                    e.preventDefault();
                    void handleConfirmDelete();
                  }}
                >
                  {busy ? 'Deleting…' : 'Delete'}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
