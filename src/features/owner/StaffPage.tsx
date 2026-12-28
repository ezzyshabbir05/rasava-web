import {
  AlertCircleIcon,
  Building2Icon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  KeyRoundIcon,
  LockIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  StoreIcon,
  Trash2Icon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  ApiError,
  getErrorMessage,
  type OutletDto,
  type RasavaApiClient,
  type RoleDto,
  type StaffDto,
} from '@/lib/index';
import {
  canUnassignStaffFromOutlet,
  clampPage,
  computeActiveCountByOutlet,
  filterStaffAccounts,
  getAssignableStaffForOutlet,
  getBlockingOutletIds,
  isLastActiveForOutlet,
  validateOutletAssignmentSave,
  validateStaffCreate,
  validateStaffPassword,
  type StaffStatusFilter,
} from './staff/staff-utils';

const INT_FMT: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
};

function StaffSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-9 w-full" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </CardContent>
    </Card>
  );
}

export function StaffPage({
  api,
  outlet,
  outlets,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
  outlets: OutletDto[];
}) {
  const outletId = outlet?.id ?? '';

  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [staff, setStaff] = useState<StaffDto[]>([]);
  const [allBrandStaff, setAllBrandStaff] = useState<StaffDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StaffStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Dialog states
  const [addOpen, setAddOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignStaffId, setAssignStaffId] = useState('');
  const [editOutletsTarget, setEditOutletsTarget] = useState<StaffDto | null>(null);
  const [editOutletIds, setEditOutletIds] = useState<string[]>([]);
  const [editOutletsError, setEditOutletsError] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffDto | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffDto | null>(null);

  // Add form state
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');
  const [showAddPwd, setShowAddPwd] = useState(false);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [addError, setAddError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const outletNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of outlets) map.set(o.id, o.trade_name);
    return map;
  }, [outlets]);

  const roleById = useMemo(() => {
    const map = new Map<string, RoleDto>();
    for (const r of roles) map.set(r.id, r);
    return map;
  }, [roles]);

  const load = useCallback(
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
        const [roleList, scopedList, brandList] = await Promise.all([
          api.request<RoleDto[]>('/api/v1/roles', { signal: controller.signal }),
          api.request<StaffDto[]>(`/api/v1/outlets/${outletId}/staff`, {
            signal: controller.signal,
          }),
          outlets.length > 1
            ? api
                .request<StaffDto[]>('/api/v1/staff', { signal: controller.signal })
                .catch(() => [] as StaffDto[])
            : Promise.resolve<StaffDto[]>([]),
        ]);
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setRoles(roleList);
        setStaff(scopedList);
        setAllBrandStaff(brandList);
        setRoleId((prev) =>
          prev && roleList.some((r) => r.id === prev)
            ? prev
            : (roleList.find((r) => !r.is_super_role)?.id ?? roleList[0]?.id ?? ''),
        );
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load staff accounts.'));
        }
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [api, outletId, outlets.length],
  );

  useEffect(() => {
    setStaff([]);
    setAllBrandStaff([]);
    setLoadError(null);
    setAddOpen(false);
    setAssignOpen(false);
    setEditOutletsTarget(null);
    setResetTarget(null);
    setDeleteTarget(null);
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
    setSelectedOutletIds(outletId ? [outletId] : []);
    void load(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [load, outletId]);

  const unassignedStaff = useMemo(
    () => getAssignableStaffForOutlet(allBrandStaff, outletId, outlets.length),
    [allBrandStaff, outletId, outlets.length],
  );

  const activeCountByOutlet = useMemo(
    () => computeActiveCountByOutlet(allBrandStaff.length > 0 ? allBrandStaff : staff),
    [allBrandStaff, staff],
  );

  function refreshOnConflict(err: unknown) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
      void load(true);
    }
  }

  const summary = useMemo(() => {
    let active = 0;
    let disabled = 0;
    const distinctRoles = new Set<string>();
    for (const s of staff) {
      if (s.is_active) active += 1;
      else disabled += 1;
      distinctRoles.add(s.role_name);
    }
    return {
      total: staff.length,
      active,
      disabled,
      roleCount: distinctRoles.size,
    };
  }, [staff]);

  const kpiMetrics = useMemo<KpiMetric[]>(
    () => [
      {
        id: 'total',
        label: 'Assigned Staff',
        value: summary.total,
        format: INT_FMT,
        subtitle: outlet ? `on ${outlet.trade_name}` : undefined,
      },
      {
        id: 'active',
        label: 'Active on POS',
        value: summary.active,
        format: INT_FMT,
        subtitle: 'Can sign in on terminal',
      },
      {
        id: 'disabled',
        label: 'Disabled',
        value: summary.disabled,
        format: INT_FMT,
        subtitle: summary.disabled > 0 ? 'Blocked from terminal login' : 'All accounts active',
      },
      outlets.length > 1
        ? {
            id: 'unassigned',
            label: 'Other Brand Staff',
            value: unassignedStaff.length,
            format: INT_FMT,
            subtitle: 'Available to assign here',
          }
        : {
            id: 'roles',
            label: 'Roles in Use',
            value: summary.roleCount,
            format: INT_FMT,
            subtitle: `of ${roles.length} configured role${roles.length === 1 ? '' : 's'}`,
          },
    ],
    [summary, outlet, outlets.length, unassignedStaff.length, roles.length],
  );

  const filteredStaff = useMemo(
    () =>
      filterStaffAccounts(staff, {
        search,
        roleId: roleFilter,
        status: statusFilter,
      }),
    [staff, roleFilter, statusFilter, search],
  );

  const hasActiveFilters =
    Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'all';

  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / pageSize));
  const safePage = clampPage(page, filteredStaff.length, pageSize);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const pagedStaff = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredStaff.slice(start, start + pageSize);
  }, [filteredStaff, pageSize, safePage]);

  function clearFilters() {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  }

  function openAddDialog() {
    setAddError(null);
    setUsername('');
    setFullName('');
    setPhone('');
    setPassword('');
    setShowAddPwd(false);
    setSelectedOutletIds(outletId ? [outletId] : []);
    setAddOpen(true);
  }

  function toggleOutletSelection(
    id: string,
    checked: boolean,
    list: string[],
    setList: (next: string[]) => void,
  ) {
    if (checked) {
      if (!list.includes(id)) setList([...list, id]);
    } else {
      setList(list.filter((x) => x !== id));
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setAddError(null);

    const targetOutlets =
      selectedOutletIds.length > 0 ? selectedOutletIds : outletId ? [outletId] : [];
    const { error, normalized } = validateStaffCreate({
      fullName,
      username,
      phone,
      roleId,
      password,
      outletIds: targetOutlets,
      availableRolesCount: roles.length,
      existingStaff: allBrandStaff.length > 0 ? allBrandStaff : staff,
    });
    if (error || !normalized) {
      setAddError(error ?? 'Invalid staff account details.');
      return;
    }

    setBusy(true);
    try {
      await api.request('/api/v1/staff', {
        method: 'POST',
        body: JSON.stringify({
          username: normalized.username,
          full_name: normalized.fullName,
          phone: normalized.phone,
          role_id: normalized.roleId,
          password: normalized.password,
          outlet_ids: normalized.outletIds,
        }),
      });
      setAddOpen(false);
      toast.success('Staff account created and synced to assigned outlets.');
      await load(true);
    } catch (err) {
      setAddError(getErrorMessage(err, 'Could not create staff account.'));
      refreshOnConflict(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignExisting(e: FormEvent) {
    e.preventDefault();
    if (!outletId || !assignStaffId) return;
    const target = allBrandStaff.find((s) => s.id === assignStaffId);
    if (!target) {
      setAssignOpen(false);
      void load(true);
      return;
    }
    setBusy(true);
    try {
      const nextOutlets = Array.from(new Set([...target.outlet_ids, outletId]));
      await api.request(`/api/v1/staff/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: nextOutlets }),
      });
      setAssignOpen(false);
      setAssignStaffId('');
      toast.success(`${target.full_name} assigned to ${outlet?.trade_name ?? 'this outlet'}.`);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Assignment failed.'));
      refreshOnConflict(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnassignFromOutlet(row: StaffDto) {
    if (!outletId) return;
    const check = canUnassignStaffFromOutlet(row, outletId, activeCountByOutlet);
    if (!check.allowed) {
      toast.error(check.reason ?? 'Cannot unassign this staff account.');
      return;
    }
    const nextOutlets = row.outlet_ids.filter((id) => id !== outletId);
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: nextOutlets }),
      });
      toast.success(`${row.full_name} removed from ${outlet?.trade_name ?? 'this outlet'}.`);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to unassign staff.'));
      refreshOnConflict(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveOutletAssignments(e: FormEvent) {
    e.preventDefault();
    if (!editOutletsTarget) return;
    setEditOutletsError(null);
    const result = validateOutletAssignmentSave(
      editOutletsTarget,
      editOutletIds,
      activeCountByOutlet,
    );
    if (!result.ok) {
      const blockedId = result.blockedRemovedOutletIds[0];
      const message = blockedId
        ? `Cannot remove access for ${outletNameById.get(blockedId) ?? 'that outlet'} — this is its last active staff account.`
        : (result.reason ?? 'Invalid outlet selection.');
      setEditOutletsError(message);
      toast.error(message);
      return;
    }

    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${editOutletsTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: result.normalizedOutletIds }),
      });
      const targetName = editOutletsTarget.full_name;
      setEditOutletsTarget(null);
      setEditOutletsError(null);
      toast.success(`Updated outlet access for ${targetName}.`);
      await load(true);
    } catch (err) {
      const message = getErrorMessage(err, 'Update failed.');
      setEditOutletsError(message);
      toast.error(message);
      refreshOnConflict(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    const pwdError = validateStaffPassword(resetPassword);
    if (pwdError) {
      setResetError(pwdError);
      return;
    }
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${resetTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword }),
      });
      toast.success(`Password updated for @${resetTarget.username}.`);
      setResetTarget(null);
      setResetPassword('');
      setResetError(null);
      setShowResetPwd(false);
      await load(true);
    } catch (err) {
      const message = getErrorMessage(err, 'Password reset failed.');
      setResetError(message);
      toast.error(message);
      refreshOnConflict(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(row: StaffDto) {
    const blockingIds = row.is_active ? getBlockingOutletIds(row, activeCountByOutlet) : [];
    if (blockingIds.length > 0) {
      const names = blockingIds.map((oid) => outletNameById.get(oid) ?? 'outlet').join(', ');
      toast.error(`Cannot disable — last active staff account for ${names}.`);
      return;
    }
    setTogglingId(row.id);
    try {
      await api.request(`/api/v1/staff/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !row.is_active }),
      });
      toast.success(`${row.full_name} ${row.is_active ? 'disabled' : 'activated'}.`);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Status update failed.'));
      refreshOnConflict(err);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const blockingIds = getBlockingOutletIds(deleteTarget, activeCountByOutlet);
    if (blockingIds.length > 0) {
      const names = blockingIds.map((oid) => outletNameById.get(oid) ?? 'outlet').join(', ');
      toast.error(`Cannot delete — last active staff account for ${names}.`);
      setDeleteTarget(null);
      return;
    }
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`${deleteTarget.full_name} deleted.`);
      setDeleteTarget(null);
      await load(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed.'));
      refreshOnConflict(err);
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
            Select an outlet from the top switcher or create one to manage its staff accounts.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const pageStart = filteredStaff.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, filteredStaff.length);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Manage POS terminal operators, roles, and password resets for {outlet.trade_name}.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Refresh staff accounts"
                disabled={loading || refreshing}
                onClick={() => void load(true)}
              >
                <RefreshCwIcon className={refreshing ? 'animate-spin' : ''} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh staff list</TooltipContent>
          </Tooltip>

          {unassignedStaff.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setAssignStaffId(unassignedStaff[0]?.id ?? '');
                setAssignOpen(true);
              }}
            >
              <UserPlusIcon />
              Assign Existing Staff
            </Button>
          ) : null}

          <Button type="button" size="sm" onClick={openAddDialog}>
            <PlusIcon />
            Add Staff Account
          </Button>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <KpiStrip metrics={kpiMetrics} loading={loading} columns={4} />
      </Card>

      <Alert>
        <InfoIcon />
        <AlertTitle>Minimum 1 active staff account enforced per outlet</AlertTitle>
        <AlertDescription>
          Only staff assigned to this outlet can sign in on its Master Station. The last active
          account cannot be disabled, unassigned, or deleted.
        </AlertDescription>
      </Alert>

      {loadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Could not load staff accounts</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void load(false)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loading ? (
        <StaffSkeleton />
      ) : staff.length === 0 ? (
        <Empty className="min-h-[40vh] border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>No staff assigned to {outlet.trade_name}</EmptyTitle>
            <EmptyDescription>
              Create or assign at least one Manager or Cashier account to operate the Master
              Station.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap justify-center">
            {unassignedStaff.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAssignStaffId(unassignedStaff[0]?.id ?? '');
                  setAssignOpen(true);
                }}
              >
                <UserPlusIcon />
                Assign Existing
              </Button>
            ) : null}
            <Button type="button" onClick={openAddDialog}>
              <PlusIcon />
              Add First Staff Account
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card className="gap-0 py-0">
          <CardHeader className="gap-3 border-b px-5 py-4 [.border-b]:pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">Staff Accounts</CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {filteredStaff.length}
                </Badge>
              </div>

              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={statusFilter}
                onValueChange={(v) => {
                  if (v) {
                    setStatusFilter(v as StaffStatusFilter);
                    setPage(1);
                  }
                }}
              >
                <ToggleGroupItem value="all">All</ToggleGroupItem>
                <ToggleGroupItem value="active">Active</ToggleGroupItem>
                <ToggleGroupItem value="inactive">Disabled</ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                <Input
                  type="search"
                  aria-label="Search staff"
                  placeholder="Search name, @username, phone, or role..."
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
                value={roleFilter}
                onValueChange={(v) => {
                  setRoleFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[175px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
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
          </CardHeader>

          <CardContent className="p-0">
            {filteredStaff.length === 0 ? (
              <div className="p-8">
                <Empty className="border-0 py-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <SearchIcon />
                    </EmptyMedia>
                    <EmptyTitle>No matching staff accounts</EmptyTitle>
                    <EmptyDescription>
                      Try clearing your search term or switching the role/status filter.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button type="button" variant="outline" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  </EmptyContent>
                </Empty>
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Staff Member</TableHead>
                      <TableHead>Username</TableHead>
                      <TableHead>Role</TableHead>
                      {outlets.length > 1 ? <TableHead>Outlet Access</TableHead> : null}
                      <TableHead>Status</TableHead>
                      <TableHead className="pr-5 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedStaff.map((s) => {
                      const blockingIds = getBlockingOutletIds(s, activeCountByOutlet);
                      const lockedCurrent = isLastActiveForOutlet(s, outletId, activeCountByOutlet);
                      const lockedAny = blockingIds.length > 0;
                      const blockingNames = blockingIds
                        .map((oid) => outletNameById.get(oid) ?? 'Outlet')
                        .join(', ');
                      const lockTooltip =
                        lockedCurrent && blockingIds.length <= 1
                          ? 'Last active staff account for this outlet'
                          : `Last active staff account for: ${blockingNames}`;
                      const canUnassign = canUnassignStaffFromOutlet(
                        s,
                        outletId,
                        activeCountByOutlet,
                      ).allowed;
                      const roleMeta = roleById.get(s.role_id);
                      const otherCount = Math.max(0, s.outlet_ids.length - 1);
                      const assignedNames = s.outlet_ids
                        .map((oid) => outletNameById.get(oid) ?? 'Unknown outlet')
                        .join(', ');

                      return (
                        <TableRow key={s.id}>
                          <TableCell className="pl-5 whitespace-normal">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium">{s.full_name}</span>
                                {lockedAny ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <LockIcon
                                        className="text-muted-foreground size-3.5"
                                        aria-label="Protected last active account"
                                      />
                                    </TooltipTrigger>
                                    <TooltipContent>{lockTooltip}</TooltipContent>
                                  </Tooltip>
                                ) : null}
                              </div>
                              {s.phone ? (
                                <p className="text-muted-foreground text-xs tabular-nums">
                                  {s.phone}
                                </p>
                              ) : null}
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge variant="outline" className="font-mono text-xs">
                              @{s.username}
                            </Badge>
                          </TableCell>

                          <TableCell>
                            {roleMeta?.description ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="secondary">{s.role_name}</Badge>
                                </TooltipTrigger>
                                <TooltipContent>{roleMeta.description}</TooltipContent>
                              </Tooltip>
                            ) : (
                              <Badge variant="secondary">{s.role_name}</Badge>
                            )}
                          </TableCell>

                          {outlets.length > 1 ? (
                            <TableCell>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    className="text-muted-foreground -ml-2 font-normal"
                                    onClick={() => {
                                      setEditOutletsTarget(s);
                                      setEditOutletIds(s.outlet_ids);
                                      setEditOutletsError(null);
                                    }}
                                  >
                                    <Building2Icon className="size-3.5" />
                                    {otherCount > 0
                                      ? `This + ${otherCount} other`
                                      : 'This outlet only'}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>{assignedNames}</TooltipContent>
                              </Tooltip>
                            </TableCell>
                          ) : null}

                          <TableCell>
                            <div className="flex items-center gap-2">
                              {lockedAny && s.is_active ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span>
                                      <Switch
                                        size="sm"
                                        checked={s.is_active}
                                        disabled
                                        aria-label={`Account status for ${s.full_name}`}
                                      />
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent>{lockTooltip}</TooltipContent>
                                </Tooltip>
                              ) : (
                                <Switch
                                  size="sm"
                                  checked={s.is_active}
                                  disabled={busy || togglingId === s.id}
                                  aria-label={`Toggle ${s.full_name} account active`}
                                  onCheckedChange={() => void handleToggleActive(s)}
                                />
                              )}
                              <span
                                className={`text-xs font-medium ${
                                  s.is_active ? 'text-foreground' : 'text-muted-foreground'
                                }`}
                              >
                                {s.is_active ? 'Active' : 'Disabled'}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="pr-5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => {
                                  setResetTarget(s);
                                  setResetPassword('');
                                  setResetError(null);
                                  setShowResetPwd(false);
                                }}
                              >
                                <KeyRoundIcon />
                                Reset Password
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    aria-label={`Actions for ${s.full_name}`}
                                  >
                                    <MoreHorizontalIcon />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onSelect={() => {
                                      setResetTarget(s);
                                      setResetPassword('');
                                      setResetError(null);
                                      setShowResetPwd(false);
                                    }}
                                  >
                                    <KeyRoundIcon />
                                    Reset Password
                                  </DropdownMenuItem>
                                  {outlets.length > 1 ? (
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setEditOutletsTarget(s);
                                        setEditOutletIds(s.outlet_ids);
                                        setEditOutletsError(null);
                                      }}
                                    >
                                      <Building2Icon />
                                      Manage Outlets
                                    </DropdownMenuItem>
                                  ) : null}
                                  <DropdownMenuItem
                                    disabled={lockedAny && s.is_active}
                                    onSelect={() => void handleToggleActive(s)}
                                  >
                                    {s.is_active ? 'Disable Account' : 'Enable Account'}
                                  </DropdownMenuItem>
                                  {canUnassign ? (
                                    <DropdownMenuItem
                                      onSelect={() => void handleUnassignFromOutlet(s)}
                                    >
                                      <UserMinusIcon />
                                      Unassign from Outlet
                                    </DropdownMenuItem>
                                  ) : null}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    disabled={lockedAny && s.is_active}
                                    onSelect={() => setDeleteTarget(s)}
                                  >
                                    <Trash2Icon />
                                    Delete Account
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {/* Pagination Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm">
                  <span className="text-muted-foreground text-xs tabular-nums">
                    Showing {pageStart}–{pageEnd} of {filteredStaff.length}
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
      )}

      {/* Add Staff Account Dialog */}
      <Dialog open={addOpen} onOpenChange={(next) => !busy && setAddOpen(next)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Staff Account</DialogTitle>
            <DialogDescription>
              Assign role and password for offline terminal sign-in and manager approvals.
            </DialogDescription>
          </DialogHeader>

          <form id="add-staff-form" onSubmit={handleCreate} className="space-y-4">
            {roles.length === 0 && !loading ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>
                  No staff roles loaded. Refresh the page before creating an account.
                </AlertDescription>
              </Alert>
            ) : null}

            {addError ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{addError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-full-name">Full Name</Label>
                <Input
                  id="staff-full-name"
                  required
                  autoFocus
                  placeholder="Rahul Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-username">Username</Label>
                <Input
                  id="staff-username"
                  required
                  placeholder="rahul"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={roleId} onValueChange={setRoleId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-phone">Phone (Optional)</Label>
                <Input
                  id="staff-phone"
                  type="tel"
                  placeholder="+91 98..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-password">Password</Label>
              <div className="relative">
                <Input
                  id="staff-password"
                  type={showAddPwd ? 'text' : 'password'}
                  required
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-9"
                />
                <button
                  type="button"
                  aria-label={showAddPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowAddPwd((v) => !v)}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                >
                  {showAddPwd ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                </button>
              </div>
            </div>

            {outlets.length > 1 ? (
              <div className="space-y-2">
                <Label>Assigned Outlets</Label>
                <div className="bg-muted/20 grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-2">
                  {outlets.map((o) => (
                    <label key={o.id} className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedOutletIds.includes(o.id)}
                        onCheckedChange={(checked) =>
                          toggleOutletSelection(
                            o.id,
                            checked === true,
                            selectedOutletIds,
                            setSelectedOutletIds,
                          )
                        }
                      />
                      <span className="truncate">{o.trade_name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" form="add-staff-form" disabled={busy || roles.length === 0}>
              {busy ? 'Saving…' : 'Save & Sync Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Existing Staff Dialog */}
      <Dialog open={assignOpen} onOpenChange={(next) => !busy && setAssignOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Existing Staff</DialogTitle>
            <DialogDescription>
              Grant an existing brand staff member access to {outlet.trade_name}.
            </DialogDescription>
          </DialogHeader>

          <form id="assign-staff-form" onSubmit={handleAssignExisting} className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Staff Member</Label>
              <Select value={assignStaffId} onValueChange={setAssignStaffId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select staff member" />
                </SelectTrigger>
                <SelectContent>
                  {unassignedStaff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name} (@{s.username}) — {s.role_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" form="assign-staff-form" disabled={busy || !assignStaffId}>
              {busy ? 'Assigning…' : 'Assign to Outlet'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Outlet Access Dialog */}
      <Dialog
        open={Boolean(editOutletsTarget)}
        onOpenChange={(next) => {
          if (!busy && !next) {
            setEditOutletsTarget(null);
            setEditOutletsError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Outlet Access — {editOutletsTarget?.full_name ?? ''}</DialogTitle>
            <DialogDescription>
              Select which outlets this staff member can sign in to.
            </DialogDescription>
          </DialogHeader>

          <form
            id="edit-outlets-form"
            onSubmit={handleSaveOutletAssignments}
            className="space-y-2 py-1"
          >
            {editOutletsError ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{editOutletsError}</AlertDescription>
              </Alert>
            ) : null}
            {outlets.map((o) => {
              const isOnlyActiveOnOutlet = editOutletsTarget
                ? isLastActiveForOutlet(editOutletsTarget, o.id, activeCountByOutlet)
                : false;
              return (
                <label
                  key={o.id}
                  className="bg-muted/20 flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Checkbox
                      checked={editOutletIds.includes(o.id)}
                      disabled={isOnlyActiveOnOutlet}
                      onCheckedChange={(checked) => {
                        setEditOutletsError(null);
                        toggleOutletSelection(
                          o.id,
                          checked === true,
                          editOutletIds,
                          setEditOutletIds,
                        );
                      }}
                    />
                    <div className="min-w-0">
                      <span className="block truncate font-medium">{o.trade_name}</span>
                      {isOnlyActiveOnOutlet ? (
                        <span className="text-muted-foreground block text-[11px]">
                          Locked — last active staff here
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {o.outlet_code}
                  </Badge>
                </label>
              );
            })}
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="edit-outlets-form"
              disabled={busy || editOutletIds.length === 0}
            >
              {busy ? 'Saving…' : 'Save Access'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(next) => {
          if (!busy && !next) {
            setResetTarget(null);
            setResetError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset password for @{resetTarget?.username ?? ''}</DialogTitle>
            <DialogDescription>
              Updates apply immediately and sync to assigned Master Stations.
            </DialogDescription>
          </DialogHeader>

          <form id="reset-pwd-form" onSubmit={handleResetPassword} className="space-y-3 py-1">
            {resetError ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{resetError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="reset-staff-pwd">New Password</Label>
              <div className="relative">
                <Input
                  id="reset-staff-pwd"
                  type={showResetPwd ? 'text' : 'password'}
                  required
                  autoFocus
                  placeholder="Minimum 6 characters"
                  value={resetPassword}
                  onChange={(e) => {
                    setResetPassword(e.target.value);
                    if (resetError) setResetError(null);
                  }}
                  className="pr-9"
                />
                <button
                  type="button"
                  aria-label={showResetPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowResetPwd((v) => !v)}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                >
                  {showResetPwd ? (
                    <EyeOffIcon className="size-4" />
                  ) : (
                    <EyeIcon className="size-4" />
                  )}
                </button>
              </div>
            </div>
          </form>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="reset-pwd-form"
              disabled={busy || resetPassword.length === 0}
            >
              {busy ? 'Updating…' : 'Update Password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Staff AlertDialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !busy && !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.full_name ?? 'staff'}?</AlertDialogTitle>
            <AlertDialogDescription>
              Permanently remove @{deleteTarget?.username ?? ''}? This removes their POS access
              immediately and signs them out on all Master Stations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDelete();
              }}
            >
              {busy ? 'Deleting…' : 'Delete Account'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
