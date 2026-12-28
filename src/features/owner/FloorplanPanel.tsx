import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Edit3,
  FolderInput,
  Layers,
  LayoutGrid,
  List as ListIcon,
  Percent,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import {
  ApiError,
  type BulkCreateTablesResponse,
  type DiningTableDto,
  type FloorSectionDto,
  type RasavaApiClient,
  type TablesBundleDto,
} from '../../lib/index.ts';
import { BulkTablesDialog } from './floorplan/BulkTablesDialog.tsx';
import { SectionDialog } from './floorplan/SectionDialog.tsx';
import { TableDialog } from './floorplan/TableDialog.tsx';
import {
  CAPACITY_PRESETS,
  deriveSummary,
  getSectionStats,
  moveItemInList,
} from './floorplan/floorplan-utils.ts';

const ALL_AREAS_ID = '__ALL__';

type ViewMode = 'grid' | 'table';
type StatusFilter = 'all' | 'active' | 'inactive' | 'in_use';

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

type BulkModalMode =
  | { kind: 'move' }
  | { kind: 'capacity' };

type DiningTableRow = DiningTableDto & Record<string, unknown>;

function FloorplanSkeleton() {
  return (
    <VStack gap={5} width="100%">
      <Grid columns={{ minWidth: 190, max: 4, repeat: 'fit' }} gap={4}>
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} padding={4}>
            <VStack gap={2}>
              <Skeleton width="45%" height={13} index={i} />
              <Skeleton width="55%" height={26} index={i} />
              <Skeleton width="65%" height={12} index={i} />
            </VStack>
          </Card>
        ))}
      </Grid>
      <Grid columns={{ minWidth: 280, max: 2, repeat: 'fit' }} gap={4}>
        <Card padding={4}>
          <VStack gap={3}>
            <Skeleton width="40%" height={16} />
            <Skeleton width="100%" height={38} />
            <Skeleton width="100%" height={38} />
            <Skeleton width="100%" height={38} />
          </VStack>
        </Card>
        <Card padding={5}>
          <VStack gap={4}>
            <Skeleton width="30%" height={20} />
            <Grid columns={{ minWidth: 140, max: 4, repeat: 'fit' }} gap={3}>
              <Skeleton width="100%" height={84} />
              <Skeleton width="100%" height={84} />
              <Skeleton width="100%" height={84} />
              <Skeleton width="100%" height={84} />
            </Grid>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}

export function FloorplanPanel({ api, outletId }: { api: RasavaApiClient; outletId: string }) {
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 1024px)', true);

  const [data, setData] = useState<TablesBundleDto>({ sections: [], tables: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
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
  const [bulkCapacityVal, setBulkCapacityVal] = useState(4);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);
      try {
        const res = await api.request<TablesBundleDto>(`/api/v1/outlets/${outletId}/floorplan`);
        setData(res);
        setSelectedAreaId((prev) =>
          prev === ALL_AREAS_ID || res.sections.some((s) => s.id === prev) ? prev : ALL_AREAS_ID,
        );
        setSelectedTableIds((prev) => prev.filter((id) => res.tables.some((t) => t.id === id)));
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : 'Failed to load floorplan.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [api, outletId],
  );

  useEffect(() => {
    setSelectedAreaId(ALL_AREAS_ID);
    setSelectedTableIds([]);
    setSearch('');
    setStatusFilter('all');
    setEditingSection(null);
    setEditingTable(null);
    setPendingDelete(null);
    setBulkModal(null);
    void load(false);
  }, [load, outletId]);

  const summary = useMemo(() => deriveSummary(data), [data]);
  const sectionById = useMemo(
    () => new Map(data.sections.map((s) => [s.id, s])),
    [data.sections],
  );
  const activeOrdersByTable = data.table_active_orders ?? {};

  const selectedSection = useMemo(
    () => (selectedAreaId === ALL_AREAS_ID ? null : sectionById.get(selectedAreaId) ?? null),
    [selectedAreaId, sectionById],
  );

  const selectedSectionStats = useMemo(
    () => (selectedSection ? getSectionStats(data, selectedSection) : null),
    [data, selectedSection],
  );

  const visibleTables = useMemo<DiningTableRow[]>(() => {
    const q = search.trim().toLowerCase();
    return data.tables.filter((t) => {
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
    }) as DiningTableRow[];
  }, [data.tables, selectedAreaId, statusFilter, search, activeOrdersByTable, sectionById]);

  const canReorderTables = Boolean(selectedSection && statusFilter === 'all' && search.trim() === '');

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
    const next = moveItemInList(data.sections, secId, dir);
    if (!next) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outletId}/sections/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ ordered_ids: next.map((s) => s.id) }),
      });
      await load(true);
      toast({ type: 'info', body: 'Area order updated & synced to POS.' });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Reorder failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleReorderTable(tableId: string, dir: 'up' | 'down') {
    if (!selectedSection) return;
    const areaTables = data.tables.filter((t) => t.section_id === selectedSection.id);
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
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Reorder failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleTableActive(tbl: DiningTableDto) {
    setBusy(true);
    try {
      await api.request(`/api/v1/tables/${tbl.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          is_active: !tbl.is_active,
          expected_version: tbl.version,
        }),
      });
      await load(true);
      toast({
        type: 'info',
        body: `${tbl.table_code} ${tbl.is_active ? 'deactivated' : 'activated'} & synced to POS.`,
      });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Update failed.' });
    } finally {
      setBusy(false);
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
      setSelectedTableIds([]);
      await load(true);
      toast({
        type: 'info',
        body: `${isActive ? 'Activated' : 'Deactivated'} ${res.affected} table(s).`,
      });
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Bulk update failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkModalSubmit() {
    if (!bulkModal || selectedTableIds.length === 0) return;
    setBusy(true);
    try {
      if (bulkModal.kind === 'move') {
        if (!bulkMoveTarget) return;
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
        toast({ type: 'info', body: `Moved ${res.affected} table(s) to ${targetName}.` });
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
        toast({
          type: 'info',
          body: `Updated seat capacity to ${bulkCapacityVal} for ${res.affected} table(s).`,
        });
      }
      setBulkModal(null);
      setSelectedTableIds([]);
      await load(true);
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Bulk action failed.' });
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
          // Safe fallback: deactivate instead of deleting live orders
          await api.request(`/api/v1/sections/${pendingDelete.target.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              is_active: false,
              expected_version: pendingDelete.target.version,
            }),
          });
          toast({
            type: 'info',
            body: `Deactivated "${pendingDelete.target.name}" (tables remain preserved until open orders close).`,
          });
        } else {
          const qs = pendingDelete.tableCount > 0 ? '?cascade=true' : '';
          await api.request(`/api/v1/sections/${pendingDelete.target.id}${qs}`, {
            method: 'DELETE',
          });
          toast({ type: 'info', body: `Deleted floor area "${pendingDelete.target.name}".` });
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
          toast({
            type: 'info',
            body: `Deactivated table ${pendingDelete.target.table_code}.`,
          });
        } else {
          await api.request(`/api/v1/tables/${pendingDelete.target.id}`, {
            method: 'DELETE',
          });
          toast({ type: 'info', body: `Deleted table ${pendingDelete.target.table_code}.` });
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
          toast({
            type: 'info',
            body: `Deactivated ${pendingDelete.tableIds.length} table(s).`,
          });
        } else {
          await api.request(`/api/v1/outlets/${outletId}/tables/bulk-action`, {
            method: 'POST',
            body: JSON.stringify({
              action: 'DELETE',
              table_ids: pendingDelete.tableIds,
            }),
          });
          toast({
            type: 'info',
            body: `Deleted ${pendingDelete.tableIds.length} table(s).`,
          });
        }
        setSelectedTableIds([]);
      }
      setPendingDelete(null);
      await load(true);
    } catch (err) {
      toast({ type: 'error', body: err instanceof ApiError ? err.message : 'Action failed.' });
    } finally {
      setBusy(false);
    }
  }

  const tableColumns = useMemo<TableColumn<DiningTableRow>[]>(() => {
    const cols: TableColumn<DiningTableRow>[] = [
      {
        key: 'select',
        header: '',
        width: pixel(44),
        renderCell: (row) => (
          <CheckboxInput
            label={`Select ${row.table_code}`}
            isLabelHidden
            size="sm"
            value={selectedTableIds.includes(row.id)}
            onChange={(checked) => toggleSelectTable(row.id, checked)}
          />
        ),
      },
      {
        key: 'table_code',
        header: 'Table',
        width: proportional(1.2, { minWidth: 110 }),
        renderCell: (row) => (
          <Text weight="semibold" hasTabularNumbers>
            {row.table_code}
          </Text>
        ),
      },
    ];

    if (!selectedSection) {
      cols.push({
        key: 'section_id',
        header: 'Area',
        width: proportional(1.3, { minWidth: 130 }),
        renderCell: (row) => (
          <Text size="sm" color="secondary">
            {sectionById.get(row.section_id)?.name ?? '—'}
          </Text>
        ),
      });
    }

    cols.push(
      {
        key: 'seat_capacity',
        header: 'Seats',
        width: pixel(90),
        align: 'end',
        renderCell: (row) => (
          <HStack gap={1} vAlign="center" justify="end">
            <Icon icon={Users} size="xsm" color="secondary" />
            <Text size="sm" hasTabularNumbers>
              {row.seat_capacity}
            </Text>
          </HStack>
        ),
      },
      {
        key: 'is_active',
        header: 'Status',
        width: pixel(120),
        renderCell: (row) => {
          const activeOrders = activeOrdersByTable[row.id] ?? 0;
          if (activeOrders > 0) {
            return (
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant="warning" label="In use" />
                <Text size="sm">In use ({activeOrders})</Text>
              </HStack>
            );
          }
          return row.is_active ? (
            <HStack gap={1.5} vAlign="center">
              <StatusDot variant="success" label="Active" />
              <Text size="sm">Active</Text>
            </HStack>
          ) : (
            <HStack gap={1.5} vAlign="center">
              <StatusDot variant="neutral" label="Inactive" />
              <Text size="sm" color="secondary">
                Inactive
              </Text>
            </HStack>
          );
        },
      },
    );

    if (canReorderTables) {
      cols.push({
        key: 'display_order',
        header: 'Order',
        width: pixel(96),
        align: 'end',
        renderCell: (row) => {
          const idx = visibleTables.findIndex((t) => t.id === row.id);
          return (
            <HStack gap={0.5} justify="end">
              <IconButton
                icon={<Icon icon={ArrowUp} size="xsm" />}
                label={`Move ${row.table_code} up`}
                size="sm"
                variant="ghost"
                isDisabled={busy || idx <= 0}
                onClick={() => void handleReorderTable(row.id, 'up')}
              />
              <IconButton
                icon={<Icon icon={ArrowDown} size="xsm" />}
                label={`Move ${row.table_code} down`}
                size="sm"
                variant="ghost"
                isDisabled={busy || idx === -1 || idx >= visibleTables.length - 1}
                onClick={() => void handleReorderTable(row.id, 'down')}
              />
            </HStack>
          );
        },
      });
    }

    cols.push({
      key: 'actions',
      header: '',
      width: pixel(128),
      align: 'end',
      renderCell: (row) => {
        const activeOrders = activeOrdersByTable[row.id] ?? 0;
        return (
          <HStack gap={0.5} justify="end">
            <IconButton
              icon={<Icon icon={Power} size="sm" />}
              label={row.is_active ? `Deactivate ${row.table_code}` : `Activate ${row.table_code}`}
              tooltip={row.is_active ? 'Deactivate' : 'Activate'}
              size="sm"
              variant="ghost"
              isDisabled={busy}
              onClick={() => void handleToggleTableActive(row)}
            />
            <IconButton
              icon={<Icon icon={Edit3} size="sm" />}
              label={`Edit ${row.table_code}`}
              tooltip="Edit table"
              size="sm"
              variant="ghost"
              onClick={() => openEditTable(row)}
            />
            <IconButton
              icon={<Icon icon={Trash2} size="sm" />}
              label={`Delete ${row.table_code}`}
              tooltip={activeOrders > 0 ? 'Close open order first' : 'Delete table'}
              size="sm"
              variant="ghost"
              isDisabled={busy}
              onClick={() => requestDeleteTable(row)}
            />
          </HStack>
        );
      },
    });

    return cols;
  }, [
    selectedSection,
    selectedTableIds,
    sectionById,
    activeOrdersByTable,
    canReorderTables,
    visibleTables,
    busy,
  ]);

  const areasRail = (
    <Card padding={4}>
      <VStack gap={3} width="100%">
        <HStack justify="between" vAlign="center" width="100%">
          <Heading level={5}>Floor Areas</Heading>
          <IconButton
            icon={<Icon icon={Plus} size="sm" />}
            label="Add floor area"
            tooltip="Add floor area"
            size="sm"
            variant="secondary"
            onClick={openNewSection}
          />
        </HStack>

        <List density="compact" hasDividers>
          <ListItem
            isSelected={selectedAreaId === ALL_AREAS_ID}
            onClick={() => {
              setSelectedAreaId(ALL_AREAS_ID);
              setSelectedTableIds([]);
            }}
            label={
              <Text size="sm" weight={selectedAreaId === ALL_AREAS_ID ? 'semibold' : 'medium'}>
                All Areas
              </Text>
            }
            description={`${summary.total_tables} table${summary.total_tables === 1 ? '' : 's'} · ${summary.total_seats} seats`}
          />
          {data.sections.map((sec, idx) => {
            const stats = getSectionStats(data, sec);
            const isSelected = selectedAreaId === sec.id;
            return (
              <ListItem
                key={sec.id}
                isSelected={isSelected}
                onClick={() => {
                  setSelectedAreaId(sec.id);
                  setSelectedTableIds([]);
                }}
                startContent={
                  <StatusDot
                    variant={sec.is_active ? 'success' : 'neutral'}
                    label={sec.is_active ? 'Active area' : 'Inactive area'}
                  />
                }
                label={
                  <HStack gap={1.5} vAlign="center">
                    <Text size="sm" weight={isSelected ? 'semibold' : 'medium'} maxLines={1}>
                      {sec.name}
                    </Text>
                    {sec.service_charge_enabled && (
                      <Text size="xsm" color="secondary">
                        {(sec.service_charge_bps / 100).toFixed(sec.service_charge_bps % 100 === 0 ? 0 : 1)}%
                      </Text>
                    )}
                  </HStack>
                }
                description={`${stats.table_count} table${stats.table_count === 1 ? '' : 's'} · ${stats.total_seats} seats${stats.active_order_count > 0 ? ` · ${stats.active_order_count} open` : ''}`}
                endContent={
                  <HStack gap={0.5}>
                    <IconButton
                      icon={<Icon icon={ArrowUp} size="xsm" />}
                      label={`Move ${sec.name} up`}
                      size="sm"
                      variant="ghost"
                      isDisabled={busy || idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleReorderSection(sec.id, 'up');
                      }}
                    />
                    <IconButton
                      icon={<Icon icon={ArrowDown} size="xsm" />}
                      label={`Move ${sec.name} down`}
                      size="sm"
                      variant="ghost"
                      isDisabled={busy || idx === data.sections.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleReorderSection(sec.id, 'down');
                      }}
                    />
                  </HStack>
                }
              />
            );
          })}
        </List>
      </VStack>
    </Card>
  );

  const tablesWorkspace = (
    <Card padding={5}>
      <VStack gap={4} width="100%">
        {/* Active Area Context Header */}
        <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
          <VStack gap={0.5}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Heading level={4}>{selectedSection ? selectedSection.name : 'All Dining Tables'}</Heading>
              {selectedSection && !selectedSection.is_active && (
                <Badge label="Inactive" variant="neutral" />
              )}
              {selectedSection?.service_charge_enabled && (
                <Badge
                  label={`Service Chg ${(selectedSection.service_charge_bps / 100).toFixed(selectedSection.service_charge_bps % 100 === 0 ? 0 : 1)}%`}
                  variant="info"
                />
              )}
            </HStack>
            <Text type="supporting" size="xsm" color="secondary">
              {selectedSection && selectedSectionStats
                ? `${selectedSectionStats.active_table_count}/${selectedSectionStats.table_count} active · ${selectedSectionStats.active_seats} active seats${selectedSectionStats.price_override_count > 0 ? ` · ${selectedSectionStats.price_override_count} menu price override(s)` : ''}`
                : `${visibleTables.length} of ${data.tables.length} tables shown`}
            </Text>
          </VStack>

          {selectedSection && (
            <HStack gap={1.5} wrap="wrap">
              <Button
                label="Edit Area"
                size="sm"
                variant="secondary"
                icon={<Icon icon={Edit3} size="sm" />}
                onClick={() => openEditSection(selectedSection)}
              />
              <Button
                label="Delete Area"
                size="sm"
                variant="ghost"
                icon={<Icon icon={Trash2} size="sm" />}
                onClick={() => requestDeleteSection(selectedSection)}
              />
            </HStack>
          )}
        </HStack>

        <Divider />

        {/* Filter & View Toolbar */}
        <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <TextInput
              label="Search tables"
              isLabelHidden
              type="search"
              size="sm"
              startIcon={Search}
              hasClear
              width={220}
              placeholder="Search table code or area"
              value={search}
              onChange={setSearch}
            />
            <SegmentedControl
              label="Filter table status"
              size="sm"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as StatusFilter)}
            >
              <SegmentedControlItem label="All" value="all" />
              <SegmentedControlItem label="Active" value="active" />
              <SegmentedControlItem label="Inactive" value="inactive" />
              <SegmentedControlItem label="In Use" value="in_use" />
            </SegmentedControl>
          </HStack>

          <HStack gap={2} vAlign="center" wrap="wrap">
            {visibleTables.length > 0 && (
              <CheckboxInput
                label="Select all"
                size="sm"
                value={selectAllState}
                onChange={toggleSelectAllVisible}
              />
            )}
            <SegmentedControl
              label="View mode"
              size="sm"
              value={viewMode}
              onChange={(v) => setViewMode(v as ViewMode)}
            >
              <SegmentedControlItem label="Grid" value="grid" icon={<Icon icon={LayoutGrid} size="sm" />} />
              <SegmentedControlItem label="List" value="table" icon={<Icon icon={ListIcon} size="sm" />} />
            </SegmentedControl>
          </HStack>
        </HStack>

        {/* Contextual Bulk Action Bar */}
        {selectedTableIds.length > 0 && (
          <Section variant="muted" padding={3}>
            <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
              <HStack gap={2} vAlign="center">
                <Badge label={`${selectedTableIds.length} selected`} variant="info" />
                <Button
                  label="Clear"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedTableIds([])}
                />
              </HStack>
              <HStack gap={1.5} wrap="wrap">
                {data.sections.length > 1 && (
                  <Button
                    label="Move"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={FolderInput} size="sm" />}
                    onClick={() => {
                      const other = data.sections.find((s) => s.id !== selectedAreaId) ?? data.sections[0];
                      setBulkMoveTarget(other?.id ?? '');
                      setBulkModal({ kind: 'move' });
                    }}
                  />
                )}
                <Button
                  label="Set Seats"
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={Users} size="sm" />}
                  onClick={() => {
                    setBulkCapacityVal(4);
                    setBulkModal({ kind: 'capacity' });
                  }}
                />
                <Button
                  label="Activate"
                  size="sm"
                  variant="secondary"
                  isDisabled={busy}
                  onClick={() => void handleBulkSetActive(true)}
                />
                <Button
                  label="Deactivate"
                  size="sm"
                  variant="secondary"
                  isDisabled={busy}
                  onClick={() => void handleBulkSetActive(false)}
                />
                <Button
                  label="Delete"
                  size="sm"
                  variant="destructive"
                  icon={<Icon icon={Trash2} size="sm" />}
                  isDisabled={busy}
                  onClick={requestBulkDelete}
                />
              </HStack>
            </HStack>
          </Section>
        )}

        {/* Content: Grid or Table */}
        {visibleTables.length === 0 ? (
          search.trim() !== '' || statusFilter !== 'all' ? (
            <EmptyState
              isCompact
              title="No tables match your filters"
              description="Try clearing your search term or switching the status filter."
              actions={
                <Button
                  label="Clear Filters"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                  }}
                />
              }
            />
          ) : (
            <EmptyState
              isCompact
              title={selectedSection ? `No tables in ${selectedSection.name}` : 'No dining tables yet'}
              description="Add a single table like VIP1 or batch-generate a numbered series."
              icon={<Icon icon={UtensilsCrossed} size="md" />}
              actions={
                <HStack gap={2} wrap="wrap" justify="center">
                  <Button
                    label="Add Table"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={Plus} size="sm" />}
                    onClick={openNewTable}
                  />
                  <Button
                    label="Batch Add Tables"
                    size="sm"
                    variant="primary"
                    icon={<Icon icon={Layers} size="sm" />}
                    onClick={() => setBulkCreateOpen(true)}
                  />
                </HStack>
              }
            />
          )
        ) : viewMode === 'grid' ? (
          <Grid columns={{ minWidth: 168, max: 5, repeat: 'fill' }} gap={3}>
            {visibleTables.map((tbl, idx) => {
              const isSelected = selectedTableIds.includes(tbl.id);
              const activeOrders = activeOrdersByTable[tbl.id] ?? 0;
              const areaName = sectionById.get(tbl.section_id)?.name ?? '';
              return (
                <Card
                  key={tbl.id}
                  padding={3}
                  variant={isSelected ? 'blue' : tbl.is_active ? 'default' : 'muted'}
                >
                  <VStack gap={2} width="100%">
                    <HStack justify="between" vAlign="center" gap={1.5} width="100%">
                      <HStack gap={1.5} vAlign="center">
                        <CheckboxInput
                          label={`Select ${tbl.table_code}`}
                          isLabelHidden
                          size="sm"
                          value={isSelected}
                          onChange={(checked) => toggleSelectTable(tbl.id, checked)}
                        />
                        <Text weight="bold" hasTabularNumbers>
                          {tbl.table_code}
                        </Text>
                      </HStack>
                      <StatusDot
                        variant={
                          activeOrders > 0 ? 'warning' : tbl.is_active ? 'success' : 'neutral'
                        }
                        label={
                          activeOrders > 0
                            ? `${activeOrders} active order(s)`
                            : tbl.is_active
                              ? 'Active'
                              : 'Inactive'
                        }
                      />
                    </HStack>

                    <VStack gap={0.5}>
                      <HStack gap={1} vAlign="center">
                        <Icon icon={Users} size="xsm" color="secondary" />
                        <Text size="sm" color="secondary" hasTabularNumbers>
                          {tbl.seat_capacity} seat{tbl.seat_capacity === 1 ? '' : 's'}
                        </Text>
                      </HStack>
                      {!selectedSection && (
                        <Text size="xsm" color="secondary" maxLines={1}>
                          {areaName}
                        </Text>
                      )}
                      {activeOrders > 0 && (
                        <Text size="xsm" weight="medium">
                          {activeOrders} open order{activeOrders === 1 ? '' : 's'}
                        </Text>
                      )}
                    </VStack>

                    <Divider />

                    <HStack justify="between" vAlign="center" width="100%">
                      {canReorderTables ? (
                        <HStack gap={0.5}>
                          <IconButton
                            icon={<Icon icon={ArrowLeft} size="xsm" />}
                            label={`Move ${tbl.table_code} earlier`}
                            size="sm"
                            variant="ghost"
                            isDisabled={busy || idx === 0}
                            onClick={() => void handleReorderTable(tbl.id, 'up')}
                          />
                          <IconButton
                            icon={<Icon icon={ArrowRight} size="xsm" />}
                            label={`Move ${tbl.table_code} later`}
                            size="sm"
                            variant="ghost"
                            isDisabled={busy || idx === visibleTables.length - 1}
                            onClick={() => void handleReorderTable(tbl.id, 'down')}
                          />
                        </HStack>
                      ) : (
                        <StackItem size="fill">
                          <Text size="xsm" color="secondary">
                            {tbl.is_active ? 'Available' : 'Hidden'}
                          </Text>
                        </StackItem>
                      )}
                      <IconButton
                        icon={<Icon icon={Edit3} size="sm" />}
                        label={`Edit ${tbl.table_code}`}
                        tooltip="Edit table"
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditTable(tbl)}
                      />
                    </HStack>
                  </VStack>
                </Card>
              );
            })}
          </Grid>
        ) : (
          <Table<DiningTableRow>
            data={visibleTables}
            columns={tableColumns}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
          />
        )}
      </VStack>
    </Card>
  );

  const deleteHasActiveOrders = Boolean(pendingDelete && pendingDelete.activeOrderCount > 0);

  return (
    <VStack gap={5} width="100%">
      {/* Header & Actions */}
      <HStack justify="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <VStack gap={0.5}>
          <Heading level={4}>Areas &amp; Dining Tables</Heading>
          <Text size="sm" color="secondary">
            Manage dining zones, seat capacity, service charges, and POS floor ordering. Changes sync live to terminals.
          </Text>
        </VStack>

        <HStack gap={2} wrap="wrap">
          <IconButton
            icon={<Icon icon={RefreshCw} size="sm" />}
            label="Refresh floorplan"
            tooltip="Refresh"
            size="sm"
            variant="secondary"
            isLoading={refreshing}
            onClick={() => void load(true)}
          />
          <Button
            label="Add Area"
            size="sm"
            variant="secondary"
            icon={<Icon icon={Plus} size="sm" />}
            onClick={openNewSection}
          />
          {data.sections.length > 0 && (
            <>
              <Button
                label="Batch Add"
                size="sm"
                variant="secondary"
                icon={<Icon icon={Layers} size="sm" />}
                onClick={() => setBulkCreateOpen(true)}
              />
              <Button
                label="Add Table"
                size="sm"
                variant="primary"
                icon={<Icon icon={Plus} size="sm" />}
                onClick={openNewTable}
              />
            </>
          )}
        </HStack>
      </HStack>

      {loadError && (
        <Banner
          status="error"
          title="Could not load floorplan"
          description={loadError}
          endContent={
            <Button label="Retry" size="sm" variant="secondary" onClick={() => void load(true)} />
          }
        />
      )}

      {loading ? (
        <FloorplanSkeleton />
      ) : data.sections.length === 0 ? (
        <Card padding={8}>
          <EmptyState
            title="Set up your restaurant floorplan"
            description="Create dining areas like Main Hall, AC Dining, or Rooftop, then add individual tables or batch-generate numbered series."
            icon={<Icon icon={UtensilsCrossed} size="lg" />}
            actions={
              <Button
                label="Create First Area"
                variant="primary"
                icon={<Icon icon={Plus} size="sm" />}
                onClick={openNewSection}
              />
            }
          />
        </Card>
      ) : (
        <VStack gap={5} width="100%">
          {/* Summary KPI Strip */}
          <Grid columns={{ minWidth: 190, max: 4, repeat: 'fit' }} gap={4}>
            <Card padding={4}>
              <VStack gap={1}>
                <HStack justify="between" vAlign="center">
                  <Text type="label" color="secondary">
                    Floor Areas
                  </Text>
                  <Icon icon={Layers} size="sm" color="secondary" />
                </HStack>
                <Heading level={3}>
                  <Text display="inline" hasTabularNumbers>
                    {summary.active_sections}
                  </Text>
                </Heading>
                <Text size="xsm" color="secondary">
                  {summary.total_sections === summary.active_sections
                    ? 'All active on POS'
                    : `${summary.total_sections} total (${summary.total_sections - summary.active_sections} inactive)`}
                </Text>
              </VStack>
            </Card>
            <Card padding={4}>
              <VStack gap={1}>
                <HStack justify="between" vAlign="center">
                  <Text type="label" color="secondary">
                    Dining Tables
                  </Text>
                  <Icon icon={UtensilsCrossed} size="sm" color="secondary" />
                </HStack>
                <Heading level={3}>
                  <Text display="inline" hasTabularNumbers>
                    {summary.active_tables}
                  </Text>
                </Heading>
                <Text size="xsm" color="secondary">
                  {summary.total_tables === summary.active_tables
                    ? 'Available for seating'
                    : `${summary.total_tables} total (${summary.total_tables - summary.active_tables} inactive)`}
                </Text>
              </VStack>
            </Card>
            <Card padding={4}>
              <VStack gap={1}>
                <HStack justify="between" vAlign="center">
                  <Text type="label" color="secondary">
                    Seating Capacity
                  </Text>
                  <Icon icon={Users} size="sm" color="secondary" />
                </HStack>
                <Heading level={3}>
                  <Text display="inline" hasTabularNumbers>
                    {summary.active_seats}
                  </Text>
                </Heading>
                <Text size="xsm" color="secondary">
                  {summary.total_seats === summary.active_seats
                    ? 'Active seats across outlet'
                    : `${summary.total_seats} total seats`}
                </Text>
              </VStack>
            </Card>
            <Card padding={4}>
              <VStack gap={1}>
                <HStack justify="between" vAlign="center">
                  <Text type="label" color="secondary">
                    {summary.tables_with_active_orders > 0 ? 'Tables In Use' : 'Service Charge'}
                  </Text>
                  <Icon
                    icon={summary.tables_with_active_orders > 0 ? UtensilsCrossed : Percent}
                    size="sm"
                    color={summary.tables_with_active_orders > 0 ? 'warning' : 'secondary'}
                  />
                </HStack>
                <Heading level={3}>
                  <Text display="inline" hasTabularNumbers>
                    {summary.tables_with_active_orders > 0
                      ? summary.tables_with_active_orders
                      : summary.service_charge_sections}
                  </Text>
                </Heading>
                <Text size="xsm" color="secondary">
                  {summary.tables_with_active_orders > 0
                    ? 'Tables with open or billed orders'
                    : `area${summary.service_charge_sections === 1 ? '' : 's'} with SC enabled`}
                </Text>
              </VStack>
            </Card>
          </Grid>

          {/* Master–Detail Floorplan Workspace */}
          {isWide ? (
            <Grid columns={4} gap={4}>
              <GridSpan columns={1}>{areasRail}</GridSpan>
              <GridSpan columns={3}>{tablesWorkspace}</GridSpan>
            </Grid>
          ) : (
            <Grid columns={1} gap={4}>
              {areasRail}
              {tablesWorkspace}
            </Grid>
          )}
        </VStack>
      )}

      {/* Add / Edit Area Dialog */}
      <SectionDialog
        api={api}
        outletId={outletId}
        isOpen={sectionDialogOpen}
        editing={editingSection}
        existingNames={data.sections.map((s) => s.name)}
        priceOverrideCount={
          editingSection ? getSectionStats(data, editingSection).price_override_count : 0
        }
        onClose={() => setSectionDialogOpen(false)}
        onSaved={async (saved, isNew) => {
          await load(true);
          if (isNew) setSelectedAreaId(saved.id);
          toast({
            type: 'info',
            body: isNew
              ? `Added floor area "${saved.name}" & synced to POS.`
              : `Updated "${saved.name}" & synced to POS.`,
          });
        }}
      />

      {/* Batch Add Tables Dialog */}
      <BulkTablesDialog
        api={api}
        outletId={outletId}
        isOpen={bulkCreateOpen}
        sections={data.sections}
        existingTables={data.tables}
        defaultSectionId={selectedSection?.id ?? null}
        onClose={() => setBulkCreateOpen(false)}
        onCreated={async (res: BulkCreateTablesResponse, sectionName: string) => {
          await load(true);
          toast({
            type: 'info',
            body:
              res.skipped > 0
                ? `Added ${res.created} table(s) to ${sectionName} (${res.skipped} existing skipped).`
                : `Added ${res.created} table(s) to ${sectionName}.`,
          });
        }}
      />

      {/* Add / Edit Single Table Dialog */}
      <TableDialog
        api={api}
        outletId={outletId}
        isOpen={tableDialogOpen}
        editing={editingTable}
        sections={data.sections}
        existingTables={data.tables}
        defaultSectionId={selectedSection?.id ?? null}
        activeOrderCount={editingTable ? activeOrdersByTable[editingTable.id] ?? 0 : 0}
        onClose={() => setTableDialogOpen(false)}
        onSaved={async (saved, isNew) => {
          await load(true);
          toast({
            type: 'info',
            body: isNew
              ? `Added table ${saved.table_code} (${saved.seat_capacity} seats).`
              : `Updated table ${saved.table_code}.`,
          });
        }}
        onRequestDelete={requestDeleteTable}
      />

      {/* Bulk Move / Capacity Dialog */}
      <FormDialog
        isOpen={Boolean(bulkModal)}
        onClose={() => setBulkModal(null)}
        title={
          bulkModal?.kind === 'move'
            ? `Move ${selectedTableIds.length} Table(s)`
            : `Set Seat Capacity (${selectedTableIds.length} Table(s))`
        }
        width={420}
        submitLabel={bulkModal?.kind === 'move' ? 'Move Tables' : 'Update Seats'}
        isSubmitting={busy}
        isSubmitDisabled={
          bulkModal?.kind === 'move'
            ? !bulkMoveTarget
            : bulkCapacityVal < 1 || bulkCapacityVal > 50
        }
        onSubmit={() => void handleBulkModalSubmit()}
      >
        <FormLayout>
          {bulkModal?.kind === 'move' ? (
            <Selector
              label="Target Floor Area"
              isRequired
              value={bulkMoveTarget}
              options={data.sections.map((s) => ({
                value: s.id,
                label: s.is_active ? s.name : `${s.name} (Inactive)`,
              }))}
              onChange={(v) => v && setBulkMoveTarget(v)}
            />
          ) : (
            <VStack gap={3} width="100%">
              <NumberInput
                label="Seat Capacity"
                value={bulkCapacityVal}
                onChange={(v) => setBulkCapacityVal(v ?? 4)}
                min={1}
                max={50}
              />
              <HStack gap={1.5} wrap="wrap">
                {CAPACITY_PRESETS.map((cap) => (
                  <Button
                    key={cap}
                    label={`${cap}`}
                    size="sm"
                    variant={bulkCapacityVal === cap ? 'primary' : 'secondary'}
                    onClick={() => setBulkCapacityVal(cap)}
                  />
                ))}
              </HStack>
            </VStack>
          )}
        </FormLayout>
      </FormDialog>

      {/* Safe Delete / Deactivate AlertDialog */}
      <AlertDialog
        isOpen={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={
          deleteHasActiveOrders
            ? 'Active Orders Detected — Deactivate Instead?'
            : pendingDelete?.kind === 'section'
              ? `Delete "${pendingDelete.target.name}"?`
              : pendingDelete?.kind === 'table'
                ? `Delete Table ${pendingDelete.target.table_code}?`
                : `Delete ${pendingDelete?.tableIds.length ?? 0} Selected Tables?`
        }
        description={
          pendingDelete?.kind === 'section'
            ? deleteHasActiveOrders
              ? `${pendingDelete.activeOrderCount} active order(s) are currently open in "${pendingDelete.target.name}". Deactivating hides the area on POS without disrupting open bills.`
              : `This will permanently delete "${pendingDelete.target.name}"${pendingDelete.tableCount > 0 ? `, its ${pendingDelete.tableCount} table(s)` : ''}${pendingDelete.priceOverrideCount > 0 ? `, and ${pendingDelete.priceOverrideCount} linked menu price override(s)` : ''}. Linked POS terminals will update immediately.`
            : pendingDelete?.kind === 'table'
              ? deleteHasActiveOrders
                ? `${pendingDelete.activeOrderCount} active order(s) are open on ${pendingDelete.target.table_code}. Deactivate it now to hide it from new orders without disrupting billing.`
                : `Permanently delete table ${pendingDelete.target.table_code} and update linked POS terminals.`
              : deleteHasActiveOrders
                ? `${pendingDelete?.activeOrderCount ?? 0} active order(s) exist on the selected tables. Deactivate them instead so open bills stay safe.`
                : `Permanently delete ${pendingDelete?.tableIds.length ?? 0} selected table(s) and update linked POS terminals.`
        }
        actionLabel={deleteHasActiveOrders ? 'Deactivate Instead' : 'Delete'}
        actionVariant={deleteHasActiveOrders ? 'primary' : 'destructive'}
        isActionLoading={busy}
        onAction={() => void handleConfirmDelete()}
      />
    </VStack>
  );
}
