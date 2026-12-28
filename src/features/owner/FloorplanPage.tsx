import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  Edit3Icon,
  FolderInputIcon,
  FolderPlusIcon,
  LayersIcon,
  LayoutGridIcon,
  ListIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  StoreIcon,
  Trash2Icon,
  UsersIcon,
  UtensilsCrossedIcon,
  XIcon,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { KpiStrip, type KpiMetric } from '@/components/analytics/KpiStrip';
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
  ApiError,
  getErrorMessage,
  type DiningTableDto,
  type FloorSectionDto,
  type OutletDto,
  type RasavaApiClient,
  type TablesBundleDto,
} from '@/lib/index';
import { BulkTablesDialog } from './floorplan/BulkTablesDialog.tsx';
import { SectionDialog } from './floorplan/SectionDialog.tsx';
import { TableDialog } from './floorplan/TableDialog.tsx';
import {
  CAPACITY_PRESETS,
  deriveSummary,
  getSectionStats,
  moveItemInList,
} from './floorplan/floorplan-utils.ts';

type StatusFilter = 'all' | 'active' | 'inactive' | 'in_use';
type ViewMode = 'grid' | 'table';

type PendingDelete =
  | {
      kind: 'section';
      target: FloorSectionDto;
      tableCount: number;
      priceOverrideCount: number;
      activeOrderCount: number;
    }
  | { kind: 'table'; target: DiningTableDto; activeOrderCount: number }
  | { kind: 'bulk'; tableIds: string[]; activeOrderCount: number };

type BulkModalMode = { kind: 'move' } | { kind: 'capacity' };

const ALL_AREAS_ID = '__ALL__';

const INT_FMT: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
};

function FloorplanSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-28" />
        </CardHeader>
        <CardContent className="space-y-2.5">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-9 w-full" />
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </CardContent>
      </Card>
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
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [togglingTableId, setTogglingTableId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation & filter state
  const [selectedAreaId, setSelectedAreaId] = useState<string>(ALL_AREAS_ID);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);

  // Dialog states
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<FloorSectionDto | null>(null);
  const [bulkCreateOpen, setBulkCreateOpen] = useState(false);
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTableDto | null>(null);
  const [bulkModal, setBulkModal] = useState<BulkModalMode | null>(null);
  const [bulkMoveTarget, setBulkMoveTarget] = useState('');
  const [bulkCapRaw, setBulkCapRaw] = useState('4');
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
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const res = await api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setData(res);
        setSelectedAreaId((prev) =>
          prev === ALL_AREAS_ID || res.sections.some((s) => s.id === prev) ? prev : ALL_AREAS_ID,
        );
        setSelectedTableIds((prev) => prev.filter((id) => res.tables.some((t) => t.id === id)));
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load floorplan.'));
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
    setData({ sections: [], tables: [] });
    setLoadError(null);
    setSelectedAreaId(ALL_AREAS_ID);
    setSelectedTableIds([]);
    setSearch('');
    setStatusFilter('all');
    setSectionDialogOpen(false);
    setBulkCreateOpen(false);
    setTableDialogOpen(false);
    setEditingSection(null);
    setEditingTable(null);
    setPendingDelete(null);
    setBulkModal(null);
    void load(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  const sortedSections = useMemo(
    () => [...data.sections].sort((a, b) => a.display_order - b.display_order),
    [data.sections],
  );

  const summary = useMemo(() => deriveSummary(data), [data]);
  const sectionById = useMemo(
    () => new Map(data.sections.map((s) => [s.id, s])),
    [data.sections],
  );
  const activeOrdersByTable = data.table_active_orders ?? {};

  const selectedSection = useMemo(
    () => (selectedAreaId === ALL_AREAS_ID ? null : (sectionById.get(selectedAreaId) ?? null)),
    [selectedAreaId, sectionById],
  );

  const selectedSectionStats = useMemo(
    () => (selectedSection ? getSectionStats(data, selectedSection) : null),
    [data, selectedSection],
  );

  const kpiMetrics = useMemo<KpiMetric[]>(
    () => [
      {
        id: 'areas',
        label: 'Active Areas',
        value: summary.active_sections,
        format: INT_FMT,
        subtitle: `of ${summary.total_sections} total floor area${summary.total_sections === 1 ? '' : 's'}`,
      },
      {
        id: 'tables',
        label: 'Active Tables',
        value: summary.active_tables,
        format: INT_FMT,
        subtitle: `of ${summary.total_tables} total dining table${summary.total_tables === 1 ? '' : 's'}`,
      },
      {
        id: 'seats',
        label: 'Active Seats',
        value: summary.active_seats,
        format: INT_FMT,
        subtitle: `of ${summary.total_seats} total seats`,
      },
      {
        id: 'in-use',
        label: 'Tables in Use',
        value: summary.tables_with_active_orders,
        format: INT_FMT,
        subtitle:
          summary.service_charge_sections > 0
            ? `${summary.service_charge_sections} area${summary.service_charge_sections === 1 ? '' : 's'} with service charge`
            : 'No area service charges',
      },
    ],
    [summary],
  );

  const visibleTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.tables]
      .sort((a, b) => a.display_order - b.display_order)
      .filter((t) => {
        if (selectedAreaId !== ALL_AREAS_ID && t.section_id !== selectedAreaId) return false;
        const activeOrders = activeOrdersByTable[t.id] ?? 0;
        if (statusFilter === 'active' && !t.is_active) return false;
        if (statusFilter === 'inactive' && t.is_active) return false;
        if (statusFilter === 'in_use' && activeOrders === 0) return false;
        if (q) {
          const secName = sectionById.get(t.section_id)?.name.toLowerCase() ?? '';
          if (!t.table_code.toLowerCase().includes(q) && !secName.includes(q)) return false;
        }
        return true;
      });
  }, [data.tables, selectedAreaId, statusFilter, search, activeOrdersByTable, sectionById]);

  const canReorderTables = Boolean(
    selectedSection && statusFilter === 'all' && search.trim() === '',
  );

  const visibleSelectedCount = useMemo(
    () => visibleTables.filter((t) => selectedTableIds.includes(t.id)).length,
    [visibleTables, selectedTableIds],
  );
  const selectAllState: boolean | 'indeterminate' =
    visibleTables.length === 0 || visibleSelectedCount === 0
      ? false
      : visibleSelectedCount === visibleTables.length
        ? true
        : 'indeterminate';

  function toggleSelectTable(id: string, checked: boolean) {
    setSelectedTableIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id),
    );
  }

  function toggleSelectAllVisible(checked: boolean) {
    if (checked) {
      const merged = new Set([...selectedTableIds, ...visibleTables.map((t) => t.id)]);
      setSelectedTableIds([...merged]);
    } else {
      const visibleSet = new Set(visibleTables.map((t) => t.id));
      setSelectedTableIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    }
  }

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
    const stats = getSectionStats(data, sec);
    setPendingDelete({
      kind: 'section',
      target: sec,
      tableCount: stats.table_count,
      priceOverrideCount: stats.price_override_count,
      activeOrderCount: stats.active_order_count,
    });
  }

  function requestDeleteTable(tbl: DiningTableDto) {
    setPendingDelete({
      kind: 'table',
      target: tbl,
      activeOrderCount: activeOrdersByTable[tbl.id] ?? 0,
    });
  }

  function requestBulkDelete() {
    const activeOrders = selectedTableIds.reduce(
      (sum, id) => sum + (activeOrdersByTable[id] ?? 0),
      0,
    );
    setPendingDelete({
      kind: 'bulk',
      tableIds: [...selectedTableIds],
      activeOrderCount: activeOrders,
    });
  }

  async function handleReorderSection(secId: string, dir: 'up' | 'down') {
    const next = moveItemInList(sortedSections, secId, dir);
    if (!next) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/sections/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ ordered_ids: next.map((s) => s.id) }),
      });
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Reorder failed.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleReorderTable(tableId: string, dir: 'up' | 'down') {
    if (!selectedSection) return;
    const areaTables = [...data.tables]
      .filter((t) => t.section_id === selectedSection.id)
      .sort((a, b) => a.display_order - b.display_order);
    const next = moveItemInList(areaTables, tableId, dir);
    if (!next) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/tables/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          section_id: selectedSection.id,
          ordered_ids: next.map((t) => t.id),
        }),
      });
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Reorder failed.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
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
      toast.success(
        `${tbl.table_code} ${tbl.is_active ? 'deactivated' : 'activated'} & synced to POS.`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Update failed.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setTogglingTableId(null);
    }
  }

  async function handleBulkSetActive(isActive: boolean) {
    if (selectedTableIds.length === 0) return;
    setBusy(true);
    try {
      const res = await api.request<{ affected: number }>(
        `/api/v1/outlets/${outletId}/tables/bulk-action`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: 'SET_ACTIVE',
            table_ids: selectedTableIds,
            is_active: isActive,
          }),
        },
      );
      toast.success(
        `${isActive ? 'Activated' : 'Deactivated'} ${res.affected} table${res.affected === 1 ? '' : 's'}.`,
      );
      setSelectedTableIds([]);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Bulk update failed.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
  }

  const bulkCapacityVal = bulkCapRaw.trim() === '' ? Number.NaN : Number(bulkCapRaw);
  const invalidBulkCapacity =
    !Number.isInteger(bulkCapacityVal) || bulkCapacityVal < 1 || bulkCapacityVal > 50;

  const bulkSelectedActiveOrders = useMemo(
    () => selectedTableIds.reduce((sum, id) => sum + (activeOrdersByTable[id] ?? 0), 0),
    [selectedTableIds, activeOrdersByTable],
  );

  const allSelectedAlreadyInTarget = useMemo(() => {
    if (!bulkMoveTarget || selectedTableIds.length === 0) return false;
    const tableById = new Map(data.tables.map((t) => [t.id, t]));
    return selectedTableIds.every((id) => tableById.get(id)?.section_id === bulkMoveTarget);
  }, [bulkMoveTarget, selectedTableIds, data.tables]);

  async function handleBulkModalSubmit(e: FormEvent) {
    e.preventDefault();
    if (!bulkModal || selectedTableIds.length === 0) return;
    if (bulkModal.kind === 'capacity' && invalidBulkCapacity) return;
    if (bulkModal.kind === 'move' && (!bulkMoveTarget || allSelectedAlreadyInTarget)) return;
    setBusy(true);
    try {
      if (bulkModal.kind === 'move') {
        const res = await api.request<{ affected: number }>(
          `/api/v1/outlets/${outletId}/tables/bulk-action`,
          {
            method: 'POST',
            body: JSON.stringify({
              action: 'MOVE',
              table_ids: selectedTableIds,
              target_section_id: bulkMoveTarget,
            }),
          },
        );
        const targetName = sectionById.get(bulkMoveTarget)?.name ?? 'target area';
        toast.success(`Moved ${res.affected} table(s) to ${targetName}.`);
      } else {
        const res = await api.request<{ affected: number }>(
          `/api/v1/outlets/${outletId}/tables/bulk-action`,
          {
            method: 'POST',
            body: JSON.stringify({
              action: 'SET_CAPACITY',
              table_ids: selectedTableIds,
              seat_capacity: bulkCapacityVal,
            }),
          },
        );
        toast.success(
          `Updated seat capacity to ${bulkCapacityVal} for ${res.affected} table(s).`,
        );
      }
      setBulkModal(null);
      setSelectedTableIds([]);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Bulk action failed.'));
      if (err instanceof ApiError && err.status === 409) void load(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      if (pendingDelete.kind === 'section') {
        if (pendingDelete.activeOrderCount > 0) {
          await api.request(`/api/v1/sections/${pendingDelete.target.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              is_active: false,
              expected_version: pendingDelete.target.version,
            }),
          });
          toast.success(
            `Deactivated "${pendingDelete.target.name}" (tables remain preserved until open orders close).`,
          );
        } else {
          const qs = pendingDelete.tableCount > 0 ? '?cascade=true' : '';
          await api.request(`/api/v1/sections/${pendingDelete.target.id}${qs}`, {
            method: 'DELETE',
          });
          toast.success(`Deleted floor area "${pendingDelete.target.name}".`);
          if (selectedAreaId === pendingDelete.target.id) {
            setSelectedAreaId(ALL_AREAS_ID);
          }
        }
      } else if (pendingDelete.kind === 'table') {
        if (pendingDelete.activeOrderCount > 0) {
          await api.request(`/api/v1/tables/${pendingDelete.target.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              is_active: false,
              expected_version: pendingDelete.target.version,
            }),
          });
          toast.success(`Deactivated table ${pendingDelete.target.table_code}.`);
        } else {
          await api.request(`/api/v1/tables/${pendingDelete.target.id}`, {
            method: 'DELETE',
          });
          toast.success(`Deleted table ${pendingDelete.target.table_code}.`);
        }
      } else {
        if (pendingDelete.activeOrderCount > 0) {
          await api.request(`/api/v1/outlets/${outletId}/tables/bulk-action`, {
            method: 'POST',
            body: JSON.stringify({
              action: 'SET_ACTIVE',
              table_ids: pendingDelete.tableIds,
              is_active: false,
            }),
          });
          toast.success(`Deactivated ${pendingDelete.tableIds.length} table(s).`);
        } else {
          await api.request(`/api/v1/outlets/${outletId}/tables/bulk-action`, {
            method: 'POST',
            body: JSON.stringify({
              action: 'DELETE',
              table_ids: pendingDelete.tableIds,
            }),
          });
          toast.success(`Deleted ${pendingDelete.tableIds.length} table(s).`);
        }
        setSelectedTableIds([]);
      }
      setPendingDelete(null);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Action failed.'));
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
      <Empty className="min-h-[60vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <StoreIcon />
          </EmptyMedia>
          <EmptyTitle>No outlet selected</EmptyTitle>
          <EmptyDescription>
            Select an outlet from the top switcher or create one to configure its areas and tables.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const deleteHasActiveOrders = Boolean(pendingDelete && pendingDelete.activeOrderCount > 0);

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Organize dining zones, area service charges, and table layouts synced to linked POS
          terminals.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Refresh areas and tables"
                disabled={loading || refreshing}
                onClick={() => void load(true)}
              >
                <RefreshCwIcon className={refreshing ? 'animate-spin' : ''} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh floorplan</TooltipContent>
          </Tooltip>

          <Button type="button" size="sm" variant="outline" onClick={openNewSection}>
            <FolderPlusIcon />
            Add Area
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={sortedSections.length === 0}
            onClick={() => setBulkCreateOpen(true)}
          >
            <LayersIcon />
            Batch Add
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={sortedSections.length === 0}
            onClick={openNewTable}
          >
            <PlusIcon />
            Add Table
          </Button>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <KpiStrip metrics={kpiMetrics} loading={loading} columns={4} />
      </Card>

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

      {loading ? (
        <FloorplanSkeleton />
      ) : sortedSections.length === 0 ? (
        <Empty className="min-h-[45vh] border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UtensilsCrossedIcon />
            </EmptyMedia>
            <EmptyTitle>No floor areas yet</EmptyTitle>
            <EmptyDescription>
              Create your first dining zone (like Main Hall, AC Dining, or Rooftop) before adding
              tables.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" onClick={openNewSection}>
              <FolderPlusIcon />
              Add First Area
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* Floor Areas Rail */}
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3.5 [.border-b]:pb-3.5">
              <CardTitle className="text-sm">Floor Areas</CardTitle>
              <CardAction>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Add floor area"
                      onClick={openNewSection}
                    >
                      <PlusIcon />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Add floor area</TooltipContent>
                </Tooltip>
              </CardAction>
            </CardHeader>

            <CardContent className="p-2">
              <ScrollArea className="max-h-[560px]">
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAreaId(ALL_AREAS_ID);
                      setSelectedTableIds([]);
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left transition-colors ${
                      selectedAreaId === ALL_AREAS_ID
                        ? 'bg-accent text-accent-foreground'
                        : 'text-foreground hover:bg-muted/60'
                    }`}
                  >
                    <div>
                      <p
                        className={`text-sm ${
                          selectedAreaId === ALL_AREAS_ID ? 'font-medium' : ''
                        }`}
                      >
                        All Areas
                      </p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {summary.total_tables} table{summary.total_tables === 1 ? '' : 's'} ·{' '}
                        {summary.total_seats} seats
                      </p>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                      {sortedSections.length}
                    </Badge>
                  </button>

                  <Separator className="my-1" />

                  {sortedSections.map((sec, idx) => {
                    const stats = getSectionStats(data, sec);
                    const isSelected = selectedAreaId === sec.id;
                    return (
                      <div
                        key={sec.id}
                        className={`group flex items-center gap-1 rounded-md pr-1 transition-colors ${
                          isSelected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAreaId(sec.id);
                            setSelectedTableIds([]);
                          }}
                          className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2 text-left"
                        >
                          <span
                            className={`mt-1.5 size-2 shrink-0 rounded-full ${
                              sec.is_active
                                ? 'bg-emerald-500'
                                : 'bg-muted-foreground/40'
                            }`}
                            aria-label={sec.is_active ? 'Active area' : 'Inactive area'}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`truncate text-sm ${isSelected ? 'font-medium' : ''}`}
                              >
                                {sec.name}
                              </span>
                              {sec.service_charge_enabled ? (
                                <Badge variant="outline" className="px-1.5 py-0 text-[10px] tabular-nums">
                                  {(sec.service_charge_bps / 100).toFixed(
                                    sec.service_charge_bps % 100 === 0 ? 0 : 1,
                                  )}
                                  %
                                </Badge>
                              ) : null}
                            </div>
                            <p className="text-muted-foreground text-xs tabular-nums">
                              {stats.table_count} table{stats.table_count === 1 ? '' : 's'} ·{' '}
                              {stats.total_seats} seats
                              {stats.active_order_count > 0
                                ? ` · ${stats.active_order_count} open`
                                : ''}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center opacity-70 group-hover:opacity-100">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Move ${sec.name} up`}
                            disabled={busy || idx === 0}
                            onClick={() => void handleReorderSection(sec.id, 'up')}
                          >
                            <ArrowUpIcon />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Move ${sec.name} down`}
                            disabled={busy || idx === sortedSections.length - 1}
                            onClick={() => void handleReorderSection(sec.id, 'down')}
                          >
                            <ArrowDownIcon />
                          </Button>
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
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Dining Tables Workspace */}
          <Card className="gap-0 py-0">
            <CardHeader className="gap-3 border-b px-5 py-4 [.border-b]:pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      {selectedSection ? selectedSection.name : 'All Dining Tables'}
                    </CardTitle>
                    {selectedSection && !selectedSection.is_active ? (
                      <Badge variant="secondary">Inactive</Badge>
                    ) : null}
                    {selectedSection?.service_charge_enabled ? (
                      <Badge variant="outline" className="tabular-nums">
                        Service Chg{' '}
                        {(selectedSection.service_charge_bps / 100).toFixed(
                          selectedSection.service_charge_bps % 100 === 0 ? 0 : 1,
                        )}
                        %
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {selectedSection && selectedSectionStats
                      ? `${selectedSectionStats.active_table_count}/${selectedSectionStats.table_count} active · ${selectedSectionStats.active_seats} active seats${
                          selectedSectionStats.price_override_count > 0
                            ? ` · ${selectedSectionStats.price_override_count} menu price override(s)`
                            : ''
                        }`
                      : `${visibleTables.length} of ${data.tables.length} tables shown`}
                  </p>
                </div>

                {selectedSection ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => openEditSection(selectedSection)}
                    >
                      <Edit3Icon />
                      Edit Area
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => requestDeleteSection(selectedSection)}
                    >
                      <Trash2Icon />
                      Delete Area
                    </Button>
                  </div>
                ) : null}
              </div>

              {/* Filter & View Mode Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-56 max-w-full">
                    <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                    <Input
                      type="search"
                      aria-label="Search tables"
                      placeholder="Search table code or area"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pr-8 pl-9"
                    />
                    {search ? (
                      <button
                        type="button"
                        aria-label="Clear table search"
                        onClick={() => setSearch('')}
                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                      >
                        <XIcon className="size-4" />
                      </button>
                    ) : null}
                  </div>

                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={statusFilter}
                    onValueChange={(v) => {
                      if (v) setStatusFilter(v as StatusFilter);
                    }}
                  >
                    <ToggleGroupItem value="all">All</ToggleGroupItem>
                    <ToggleGroupItem value="active">Active</ToggleGroupItem>
                    <ToggleGroupItem value="inactive">Inactive</ToggleGroupItem>
                    <ToggleGroupItem value="in_use">In Use</ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {visibleTables.length > 0 ? (
                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <Checkbox
                        aria-label="Select all visible tables"
                        checked={selectAllState}
                        onCheckedChange={(v) => toggleSelectAllVisible(v === true)}
                      />
                      <span className="text-muted-foreground">Select all</span>
                    </label>
                  ) : null}

                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={viewMode}
                    onValueChange={(v) => {
                      if (v) setViewMode(v as ViewMode);
                    }}
                  >
                    <ToggleGroupItem value="grid" aria-label="Grid view">
                      <LayoutGridIcon />
                      Grid
                    </ToggleGroupItem>
                    <ToggleGroupItem value="table" aria-label="List view">
                      <ListIcon />
                      List
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>

              {/* Contextual Bulk Action Bar */}
              {selectedTableIds.length > 0 ? (
                <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="tabular-nums">
                      {selectedTableIds.length} selected
                    </Badge>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setSelectedTableIds([])}
                    >
                      Clear
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {sortedSections.length > 1 ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          const other =
                            sortedSections.find((s) => s.id !== selectedAreaId) ??
                            sortedSections[0];
                          setBulkMoveTarget(other?.id ?? '');
                          setBulkModal({ kind: 'move' });
                        }}
                      >
                        <FolderInputIcon />
                        Move
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setBulkCapRaw('4');
                        setBulkModal({ kind: 'capacity' });
                      }}
                    >
                      <UsersIcon />
                      Set Seats
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleBulkSetActive(true)}
                    >
                      Activate
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleBulkSetActive(false)}
                    >
                      Deactivate
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      disabled={busy}
                      onClick={requestBulkDelete}
                    >
                      <Trash2Icon />
                      Delete
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardHeader>

            <CardContent className={viewMode === 'table' && visibleTables.length > 0 ? 'p-0' : 'p-5'}>
              {visibleTables.length === 0 ? (
                search.trim() !== '' || statusFilter !== 'all' ? (
                  <Empty className="border-0 py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <SearchIcon />
                      </EmptyMedia>
                      <EmptyTitle>No tables match your filters</EmptyTitle>
                      <EmptyDescription>
                        Try clearing your search term or switching the status filter.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('all');
                        }}
                      >
                        Clear Filters
                      </Button>
                    </EmptyContent>
                  </Empty>
                ) : (
                  <Empty className="border-0 py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <UtensilsCrossedIcon />
                      </EmptyMedia>
                      <EmptyTitle>
                        {selectedSection
                          ? `No tables in ${selectedSection.name}`
                          : 'No dining tables yet'}
                      </EmptyTitle>
                      <EmptyDescription>
                        Add a single table like VIP1 or batch-generate a numbered series.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent className="flex-row flex-wrap justify-center">
                      <Button type="button" variant="outline" onClick={openNewTable}>
                        <PlusIcon />
                        Add Table
                      </Button>
                      <Button type="button" onClick={() => setBulkCreateOpen(true)}>
                        <LayersIcon />
                        Batch Add Tables
                      </Button>
                    </EmptyContent>
                  </Empty>
                )
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {visibleTables.map((tbl, idx) => {
                    const isSelected = selectedTableIds.includes(tbl.id);
                    const activeOrders = activeOrdersByTable[tbl.id] ?? 0;
                    const areaName = sectionById.get(tbl.section_id)?.name ?? '—';
                    return (
                      <Card
                        key={tbl.id}
                        className={`gap-0 py-0 transition-colors ${
                          isSelected
                            ? 'border-primary bg-primary/5'
                            : !tbl.is_active
                              ? 'bg-muted/30 opacity-85'
                              : ''
                        }`}
                      >
                        <CardContent className="space-y-3 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <Checkbox
                                aria-label={`Select ${tbl.table_code}`}
                                checked={isSelected}
                                onCheckedChange={(v) => toggleSelectTable(tbl.id, v === true)}
                              />
                              <button
                                type="button"
                                onClick={() => openEditTable(tbl)}
                                className="truncate text-sm font-semibold tabular-nums hover:underline"
                              >
                                {tbl.table_code}
                              </button>
                            </div>

                            {activeOrders > 0 ? (
                              <Badge
                                variant="outline"
                                className="border-amber-500/40 text-amber-600 dark:text-amber-400"
                              >
                                In use ({activeOrders})
                              </Badge>
                            ) : (
                              <Badge variant={tbl.is_active ? 'default' : 'secondary'}>
                                {tbl.is_active ? 'Active' : 'Inactive'}
                              </Badge>
                            )}
                          </div>

                          <div className="text-muted-foreground space-y-1 text-xs">
                            <div className="flex items-center gap-1.5 tabular-nums">
                              <UsersIcon className="size-3.5 shrink-0" />
                              <span>
                                {tbl.seat_capacity} seat{tbl.seat_capacity === 1 ? '' : 's'}
                              </span>
                            </div>
                            {!selectedSection ? <p className="truncate">{areaName}</p> : null}
                          </div>

                          <Separator />

                          <div className="flex items-center justify-between gap-1">
                            {canReorderTables ? (
                              <div className="flex items-center gap-0.5">
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  aria-label={`Move ${tbl.table_code} earlier`}
                                  disabled={busy || idx === 0}
                                  onClick={() => void handleReorderTable(tbl.id, 'up')}
                                >
                                  <ArrowLeftIcon />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  aria-label={`Move ${tbl.table_code} later`}
                                  disabled={busy || idx === visibleTables.length - 1}
                                  onClick={() => void handleReorderTable(tbl.id, 'down')}
                                >
                                  <ArrowRightIcon />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <Switch
                                  size="sm"
                                  checked={tbl.is_active}
                                  disabled={busy || togglingTableId === tbl.id}
                                  aria-label={`Toggle ${tbl.table_code} active`}
                                  onCheckedChange={() => void handleToggleTableActive(tbl)}
                                />
                                <span className="text-muted-foreground text-[11px]">
                                  {tbl.is_active ? 'POS On' : 'Hidden'}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                aria-label={`Edit ${tbl.table_code}`}
                                onClick={() => openEditTable(tbl)}
                              >
                                <Edit3Icon />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    aria-label={`More actions for ${tbl.table_code}`}
                                  >
                                    <MoreHorizontalIcon />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => openEditTable(tbl)}>
                                    <Edit3Icon />
                                    Edit table
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onSelect={() => void handleToggleTableActive(tbl)}
                                  >
                                    {tbl.is_active ? 'Deactivate' : 'Activate'}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onSelect={() => requestDeleteTable(tbl)}
                                  >
                                    <Trash2Icon />
                                    Delete table
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10 pl-4">
                        <Checkbox
                          aria-label="Select all visible tables"
                          checked={selectAllState}
                          onCheckedChange={(v) => toggleSelectAllVisible(v === true)}
                        />
                      </TableHead>
                      <TableHead>Table</TableHead>
                      {!selectedSection ? <TableHead>Area</TableHead> : null}
                      <TableHead className="text-right">Seats</TableHead>
                      <TableHead>Status</TableHead>
                      {canReorderTables ? <TableHead className="text-right">Order</TableHead> : null}
                      <TableHead className="pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleTables.map((tbl, idx) => {
                      const isSelected = selectedTableIds.includes(tbl.id);
                      const activeOrders = activeOrdersByTable[tbl.id] ?? 0;
                      return (
                        <TableRow key={tbl.id} data-state={isSelected ? 'selected' : undefined}>
                          <TableCell className="pl-4">
                            <Checkbox
                              aria-label={`Select ${tbl.table_code}`}
                              checked={isSelected}
                              onCheckedChange={(v) => toggleSelectTable(tbl.id, v === true)}
                            />
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openEditTable(tbl)}
                              className="font-semibold tabular-nums hover:underline"
                            >
                              {tbl.table_code}
                            </button>
                          </TableCell>
                          {!selectedSection ? (
                            <TableCell className="text-muted-foreground text-sm">
                              {sectionById.get(tbl.section_id)?.name ?? '—'}
                            </TableCell>
                          ) : null}
                          <TableCell className="text-right tabular-nums">
                            <span className="inline-flex items-center justify-end gap-1">
                              <UsersIcon className="text-muted-foreground size-3.5" />
                              {tbl.seat_capacity}
                            </span>
                          </TableCell>
                          <TableCell>
                            {activeOrders > 0 ? (
                              <Badge
                                variant="outline"
                                className="border-amber-500/40 text-amber-600 dark:text-amber-400"
                              >
                                In use ({activeOrders})
                              </Badge>
                            ) : (
                              <Badge variant={tbl.is_active ? 'default' : 'secondary'}>
                                {tbl.is_active ? 'Active' : 'Inactive'}
                              </Badge>
                            )}
                          </TableCell>
                          {canReorderTables ? (
                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-0.5">
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  aria-label={`Move ${tbl.table_code} up`}
                                  disabled={busy || idx === 0}
                                  onClick={() => void handleReorderTable(tbl.id, 'up')}
                                >
                                  <ArrowUpIcon />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  aria-label={`Move ${tbl.table_code} down`}
                                  disabled={busy || idx === visibleTables.length - 1}
                                  onClick={() => void handleReorderTable(tbl.id, 'down')}
                                >
                                  <ArrowDownIcon />
                                </Button>
                              </div>
                            </TableCell>
                          ) : null}
                          <TableCell className="pr-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Switch
                                size="sm"
                                checked={tbl.is_active}
                                disabled={busy || togglingTableId === tbl.id}
                                aria-label={`Toggle ${tbl.table_code} active`}
                                onCheckedChange={() => void handleToggleTableActive(tbl)}
                              />
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => openEditTable(tbl)}
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                aria-label={`Delete ${tbl.table_code}`}
                                disabled={busy}
                                onClick={() => requestDeleteTable(tbl)}
                              >
                                <Trash2Icon className="text-muted-foreground size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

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
          if (isNew) setSelectedAreaId(saved.id);
          toast.success(
            isNew ? `Created floor area "${saved.name}".` : `Updated "${saved.name}".`,
          );
        }}
      />

      {/* Batch Add Tables Dialog */}
      <BulkTablesDialog
        api={api}
        outletId={outletId}
        open={bulkCreateOpen}
        sections={sortedSections}
        existingTables={data.tables}
        defaultSectionId={selectedSection?.id ?? null}
        onOpenChange={setBulkCreateOpen}
        onCreated={async (res, sectionName) => {
          await load(true);
          if (res.skipped > 0) {
            toast.success(
              `Added ${res.created} table(s) to ${sectionName}. Skipped ${res.skipped} existing (${res.skipped_codes.slice(0, 4).join(', ')}${res.skipped > 4 ? '…' : ''}).`,
            );
          } else {
            toast.success(`Added ${res.created} table(s) to ${sectionName}.`);
          }
        }}
      />

      {/* Single Table Dialog */}
      <TableDialog
        api={api}
        outletId={outletId}
        open={tableDialogOpen}
        editing={editingTable}
        sections={sortedSections}
        existingTables={data.tables}
        defaultSectionId={selectedSection?.id ?? null}
        activeOrderCount={editingTable ? (activeOrdersByTable[editingTable.id] ?? 0) : 0}
        onOpenChange={setTableDialogOpen}
        onSaved={async (saved, isNew) => {
          await load(true);
          toast.success(
            isNew
              ? `Added table ${saved.table_code} (${saved.seat_capacity} seats).`
              : `Updated table ${saved.table_code}.`,
          );
        }}
        onRequestDelete={requestDeleteTable}
      />

      {/* Bulk Move / Capacity Dialog */}
      <Dialog open={Boolean(bulkModal)} onOpenChange={(next) => !busy && !next && setBulkModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {bulkModal?.kind === 'move'
                ? `Move ${selectedTableIds.length} Table(s)`
                : `Set Seat Capacity (${selectedTableIds.length} Table(s))`}
            </DialogTitle>
            <DialogDescription>
              {bulkModal?.kind === 'move'
                ? 'Choose the destination floor area for the selected tables.'
                : 'Apply a uniform seat count to all selected tables.'}
            </DialogDescription>
          </DialogHeader>

          <form id="bulk-action-form" onSubmit={handleBulkModalSubmit} className="space-y-4">
            {bulkModal?.kind === 'move' ? (
              <div className="space-y-3">
                {bulkSelectedActiveOrders > 0 ? (
                  <Alert>
                    <AlertTriangleIcon />
                    <AlertTitle>
                      {bulkSelectedActiveOrders} active order{bulkSelectedActiveOrders === 1 ? '' : 's'} on selected tables
                    </AlertTitle>
                    <AlertDescription>
                      Moving tables changes their floor area on linked POS terminals.
                    </AlertDescription>
                  </Alert>
                ) : null}
                <div className="space-y-1.5">
                  <Label>Target Floor Area</Label>
                  <Select value={bulkMoveTarget} onValueChange={setBulkMoveTarget}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select area" />
                    </SelectTrigger>
                    <SelectContent>
                      {sortedSections.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.is_active ? s.name : `${s.name} (Inactive)`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {allSelectedAlreadyInTarget ? (
                    <p className="text-muted-foreground text-xs">
                      All selected tables are already in this area.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-cap-val">Seat Capacity</Label>
                  <Input
                    id="bulk-cap-val"
                    type="number"
                    min={1}
                    max={50}
                    value={bulkCapRaw}
                    aria-invalid={invalidBulkCapacity}
                    onChange={(e) => setBulkCapRaw(e.target.value)}
                  />
                  {invalidBulkCapacity ? (
                    <p className="text-destructive text-xs">Whole number 1–50.</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CAPACITY_PRESETS.map((cap) => (
                    <Button
                      key={cap}
                      type="button"
                      size="xs"
                      variant={bulkCapacityVal === cap ? 'default' : 'outline'}
                      onClick={() => setBulkCapRaw(String(cap))}
                    >
                      {cap}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="bulk-action-form"
              disabled={
                busy ||
                (bulkModal?.kind === 'move'
                  ? !bulkMoveTarget || allSelectedAlreadyInTarget
                  : invalidBulkCapacity)
              }
            >
              {busy
                ? 'Saving…'
                : bulkModal?.kind === 'move'
                  ? 'Move Tables'
                  : 'Update Seats'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Safe Delete / Deactivate AlertDialog */}
      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !busy && !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteHasActiveOrders
                ? 'Active Orders Detected — Deactivate Instead?'
                : pendingDelete?.kind === 'section'
                  ? `Delete "${pendingDelete.target.name}"?`
                  : pendingDelete?.kind === 'table'
                    ? `Delete Table ${pendingDelete.target.table_code}?`
                    : `Delete ${pendingDelete?.tableIds.length ?? 0} Selected Tables?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === 'section'
                ? deleteHasActiveOrders
                  ? `${pendingDelete.activeOrderCount} active order(s) are currently open in "${pendingDelete.target.name}". Deactivating hides the area on POS without disrupting open bills.`
                  : `This will permanently delete "${pendingDelete.target.name}"${
                      pendingDelete.tableCount > 0
                        ? `, its ${pendingDelete.tableCount} table(s)`
                        : ''
                    }${
                      pendingDelete.priceOverrideCount > 0
                        ? `, and ${pendingDelete.priceOverrideCount} linked menu price override(s)`
                        : ''
                    }. Linked POS terminals will update immediately.`
                : pendingDelete?.kind === 'table'
                  ? deleteHasActiveOrders
                    ? `${pendingDelete.activeOrderCount} active order(s) are open on ${pendingDelete.target.table_code}. Deactivate it now to hide it from new orders without disrupting billing.`
                    : `Permanently delete table ${pendingDelete.target.table_code} and update linked POS terminals.`
                  : deleteHasActiveOrders
                    ? `${pendingDelete?.activeOrderCount ?? 0} active order(s) exist on the selected tables. Deactivate them instead so open bills stay safe.`
                    : `Permanently delete ${pendingDelete?.tableIds.length ?? 0} selected table(s) and update linked POS terminals.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={deleteHasActiveOrders ? 'default' : 'destructive'}
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDelete();
              }}
            >
              {busy
                ? 'Processing…'
                : deleteHasActiveOrders
                  ? 'Deactivate Instead'
                  : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
