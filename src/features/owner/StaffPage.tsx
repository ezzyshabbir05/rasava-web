import {
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserCheckIcon,
  UserMinusIcon,
  UsersIcon,
} from '@/components/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError, type RasavaApiClient } from '@/lib/api';
import type {
  OutletDto,
  PermissionDef,
  PermissionRegistryResponse,
  RoleDto,
  StaffDto,
} from '@/lib/types';
import { MemberDialog } from './staff/MemberDialog';
import { RolesPanel } from './staff/RolesPanel';
import { filterStaffAccounts, type StaffStatusFilter } from './staff/staff-utils';

export function StaffPage({
  api,
  outlet,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
}) {
  const activeOutletId = outlet?.id ?? '';
  const activeOutletName = outlet?.trade_name ?? 'this outlet';

  const [allStaff, setAllStaff] = useState<StaffDto[]>([]);
  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [permissions, setPermissions] = useState<PermissionDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StaffStatusFilter>('all');

  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffDto | null>(null);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [staffRes, rolesRes, permsRes] = await Promise.all([
        api.request<StaffDto[]>('/api/v1/staff'),
        api.request<RoleDto[]>('/api/v1/roles'),
        api.request<PermissionRegistryResponse>('/api/v1/permissions'),
      ]);
      setAllStaff(staffRes);
      setRoles(rolesRes);
      setPermissions(permsRes.permissions);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Unable to load staff & roles.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const outletStaff = useMemo(
    () => (activeOutletId ? allStaff.filter((s) => s.outlet_id === activeOutletId) : []),
    [allStaff, activeOutletId],
  );

  const filteredStaff = useMemo(
    () =>
      filterStaffAccounts(outletStaff, {
        search,
        roleId: roleFilter,
        status: statusFilter,
      }),
    [outletStaff, search, roleFilter, statusFilter],
  );

  async function toggleActive(member: StaffDto) {
    try {
      const updated = await api.request<StaffDto>(`/api/v1/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !member.is_active }),
      });
      setAllStaff((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      toast.success(updated.is_active ? 'Member activated.' : 'Member deactivated.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update member status.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await api.request(`/api/v1/staff/${deleteTarget.id}`, { method: 'DELETE' });
      setAllStaff((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success(`Deleted @${deleteTarget.username}.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to delete member.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {loadError ? (
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="members" className="space-y-4">
        <TabsList>
          <TabsTrigger value="members">Members ({outletStaff.length})</TabsTrigger>
          <TabsTrigger value="roles">Roles ({roles.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, @username, or role..."
                className="pl-8"
              />
            </div>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StaffStatusFilter)}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Button
              size="sm"
              className="ml-auto"
              disabled={!activeOutletId}
              onClick={() => {
                setEditingMember(null);
                setMemberDialogOpen(true);
              }}
            >
              <PlusIcon className="size-4" />
              Add member
            </Button>
          </div>

          {filteredStaff.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>
                  {outletStaff.length === 0 ? 'No staff members in this outlet' : 'No matching members'}
                </EmptyTitle>
                <EmptyDescription>
                  {outletStaff.length === 0
                    ? `Create unique POS logins for ${activeOutletName}.`
                    : 'Try adjusting your search or filter selections.'}
                </EmptyDescription>
              </EmptyHeader>
              {outletStaff.length === 0 && activeOutletId ? (
                <EmptyContent>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingMember(null);
                      setMemberDialogOpen(true);
                    }}
                  >
                    <PlusIcon className="size-4" />
                    Add member
                  </Button>
                </EmptyContent>
              ) : null}
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="w-[110px]">Status</TableHead>
                    <TableHead className="w-[60px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStaff.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="font-medium">{member.full_name}</div>
                        <div className="text-muted-foreground text-xs">
                          @{member.username}
                          {member.phone ? ` · ${member.phone}` : ''}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-normal">
                          {member.role_name}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.is_active ? 'secondary' : 'outline'}>
                          {member.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${member.full_name}`}
                            >
                              <MoreHorizontalIcon className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingMember(member);
                                setMemberDialogOpen(true);
                              }}
                            >
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void toggleActive(member)}>
                              {member.is_active ? (
                                <>
                                  <UserMinusIcon className="size-4" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheckIcon className="size-4" />
                                  Activate
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(member)}
                            >
                              <Trash2Icon className="size-4" />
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

        <TabsContent value="roles">
          <RolesPanel
            api={api}
            roles={roles}
            permissions={permissions}
            onRolesChanged={loadAll}
          />
        </TabsContent>
      </Tabs>

      <MemberDialog
        api={api}
        open={memberDialogOpen}
        onOpenChange={setMemberDialogOpen}
        outletId={activeOutletId}
        outletName={activeOutletName}
        member={editingMember}
        roles={roles}
        existingOutletStaff={outletStaff}
        onSaved={() => void loadAll()}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.full_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes @{deleteTarget?.username} from {activeOutletName} and signs
              them out of its POS terminal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Delete member</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
