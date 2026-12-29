import { LockIcon, MoreHorizontalIcon, PlusIcon, SearchIcon, Trash2Icon } from '@/components/icons';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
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
  Dialog,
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError, type RasavaApiClient } from '@/lib/api';
import type { PermissionDef, RoleDto } from '@/lib/types';
import { formatRupeesFromMinor, groupPermissionsByCategory } from './staff-utils';

export function RolesPanel({
  api,
  roles,
  permissions,
  onRolesChanged,
}: {
  api: RasavaApiClient;
  roles: RoleDto[];
  permissions: PermissionDef[];
  onRolesChanged: () => Promise<void>;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleDto | null>(null);

  const [roleSearch, setRoleSearch] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [discPctText, setDiscPctText] = useState('0');
  const [voidRupeesText, setVoidRupeesText] = useState('0');
  const [permSearch, setPermSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isOwner = Boolean(editingRole?.is_owner_role);
  const isEdit = Boolean(editingRole);

  useEffect(() => {
    if (!dialogOpen) return;
    setError(null);
    setPermSearch('');
    if (editingRole) {
      setName(editingRole.name);
      setDescription(editingRole.description);
      setSelectedPerms(new Set(editingRole.permissions));
      setDiscPctText(String(Number((editingRole.max_discount_bps / 100).toFixed(2))));
      setVoidRupeesText(String(Number((editingRole.max_void_minor / 100).toFixed(2))));
    } else {
      setName('');
      setDescription('');
      setSelectedPerms(new Set(['pos.order']));
      setDiscPctText('0');
      setVoidRupeesText('0');
    }
  }, [dialogOpen, editingRole]);

  const groupedPerms = useMemo(
    () => groupPermissionsByCategory(permissions, permSearch),
    [permissions, permSearch],
  );

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q),
    );
  }, [roles, roleSearch]);

  function togglePerm(code: string, checked: boolean) {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Role name is required.');
      return;
    }
    const pct = Number(discPctText);
    const rupees = Number(voidRupeesText);
    if (!isOwner && (!Number.isFinite(pct) || pct < 0 || pct > 100)) {
      setError('Max discount must be between 0% and 100%.');
      return;
    }
    if (!isOwner && (!Number.isFinite(rupees) || rupees < 0)) {
      setError('Max void amount cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      const body = isEdit
        ? {
            name: trimmedName,
            description: description.trim(),
            ...(isOwner
              ? {}
              : {
                  permissions: Array.from(selectedPerms),
                  max_discount_bps: Math.round(pct * 100),
                  max_void_minor: Math.round(rupees * 100),
                }),
          }
        : {
            name: trimmedName,
            description: description.trim(),
            permissions: Array.from(selectedPerms),
            max_discount_bps: Math.round(pct * 100),
            max_void_minor: Math.round(rupees * 100),
          };

      await api.request(
        isEdit && editingRole ? `/api/v1/roles/${editingRole.id}` : '/api/v1/roles',
        { method: isEdit ? 'PATCH' : 'POST', body: JSON.stringify(body) },
      );
      toast.success(isEdit ? 'Role updated.' : 'Role created.');
      setDialogOpen(false);
      await onRolesChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save role.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.request(`/api/v1/roles/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Deleted role "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await onRolesChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to delete role.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
          <Input
            value={roleSearch}
            onChange={(e) => setRoleSearch(e.target.value)}
            placeholder="Search role name or description..."
            className="pl-8"
          />
        </div>

        <Button
          size="sm"
          className="ml-auto"
          onClick={() => {
            setEditingRole(null);
            setDialogOpen(true);
          }}
        >
          <PlusIcon className="size-4" />
          Add role
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Permissions</TableHead>
              <TableHead>Limits</TableHead>
              <TableHead className="w-[100px] text-right">Members</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRoles.map((role) => (
              <TableRow key={role.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{role.name}</span>
                    {role.is_owner_role ? (
                      <LockIcon className="text-muted-foreground size-3.5" />
                    ) : null}
                  </div>
                  {role.description ? (
                    <div className="text-muted-foreground text-xs">{role.description}</div>
                  ) : null}
                </TableCell>
                <TableCell>
                  {role.is_owner_role ? (
                    <Badge variant="secondary">Full access</Badge>
                  ) : (
                    <span className="text-sm tabular-nums">
                      {role.permissions.length} of {permissions.length}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground text-xs tabular-nums">
                  {role.is_owner_role
                    ? 'Unlimited'
                    : `Disc ${Number((role.max_discount_bps / 100).toFixed(1))}% · Void ${formatRupeesFromMinor(role.max_void_minor)}`}
                </TableCell>
                <TableCell className="text-right text-sm tabular-nums">
                  {role.member_count}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${role.name}`}>
                        <MoreHorizontalIcon className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditingRole(role);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </DropdownMenuItem>
                      {!role.is_owner_role ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={role.member_count > 0}
                            onClick={() => setDeleteTarget(role)}
                          >
                            <Trash2Icon className="size-4" />
                            Delete
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{isEdit ? `Edit ${editingRole?.name}` : 'Create role'}</DialogTitle>
            <DialogDescription>
              {isOwner
                ? 'The Owner role implicitly grants every permission and unlimited caps.'
                : 'Configure allowed POS actions and self-approval limits for this role.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="role-name">Role name</Label>
                <Input
                  id="role-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Shift Supervisor"
                  maxLength={64}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-desc">Description (optional)</Label>
                <Input
                  id="role-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note about this role"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-max-disc">Max discount (%)</Label>
                <Input
                  id="role-max-disc"
                  inputMode="decimal"
                  value={isOwner ? '100' : discPctText}
                  onChange={(e) => setDiscPctText(e.target.value)}
                  disabled={isOwner}
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-max-void">Max KOT void amount (₹)</Label>
                <Input
                  id="role-max-void"
                  inputMode="decimal"
                  value={isOwner ? 'Unlimited' : voidRupeesText}
                  onChange={(e) => setVoidRupeesText(e.target.value)}
                  disabled={isOwner}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            {!isOwner ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Permissions</Label>
                  <div className="relative w-56">
                    <SearchIcon className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
                    <Input
                      value={permSearch}
                      onChange={(e) => setPermSearch(e.target.value)}
                      placeholder="Filter permissions..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                </div>

                <ScrollArea className="h-[320px] rounded-md border">
                  <div className="space-y-4 p-3">
                    {groupedPerms.map(({ category, items }) => (
                      <div key={category} className="space-y-1.5">
                        <div className="text-muted-foreground px-1 text-[11px] font-semibold uppercase tracking-wide">
                          {category}
                        </div>
                        <div className="divide-y rounded-md border">
                          {items.map((perm) => (
                            <label
                              key={perm.code}
                              className="flex cursor-pointer items-center justify-between gap-4 px-3 py-2"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium">{perm.label}</span>
                                  {perm.is_dangerous ? (
                                    <Badge variant="outline" className="text-[10px]">
                                      Sensitive
                                    </Badge>
                                  ) : null}
                                </div>
                                <p className="text-muted-foreground text-xs">{perm.description}</p>
                              </div>
                              <Switch
                                checked={selectedPerms.has(perm.code)}
                                onCheckedChange={(checked) => togglePerm(perm.code, checked)}
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create role'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete role &ldquo;{deleteTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the role definition. Only unused non-owner roles can be
              deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDelete()}>Delete role</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
