import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
} from '@astryxdesign/core/DropdownMenu';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { KeyRound, MoreHorizontal, Plus, Trash2, UserPlus } from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import {
  ApiError,
  type OutletDto,
  type RasavaApiClient,
  type RoleDto,
  type StaffDto,
} from '../../lib/index.ts';

export function StaffPanel({
  api,
  outletId,
  scope = 'outlet',
  outlets = [],
}: {
  api: RasavaApiClient;
  outletId?: string;
  scope?: 'outlet' | 'ho';
  outlets?: OutletDto[];
}) {
  const isHo = scope === 'ho';
  const toast = useToast();
  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [staff, setStaff] = useState<StaffDto[]>([]);
  const [allBrandStaff, setAllBrandStaff] = useState<StaffDto[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [showAdd, setShowAdd] = useState(false);
  const [showAssignExisting, setShowAssignExisting] = useState(false);
  const [assignStaffId, setAssignStaffId] = useState('');

  const [editOutletsTarget, setEditOutletsTarget] = useState<StaffDto | null>(null);
  const [editOutletIds, setEditOutletIds] = useState<string[]>([]);

  const [resetTarget, setResetTarget] = useState<StaffDto | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StaffDto | null>(null);

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>(() =>
    outletId ? [outletId] : outlets.map((o) => o.id),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const outletNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of outlets) map.set(o.id, o.trade_name);
    return map;
  }, [outlets]);

  const load = useCallback(async () => {
    try {
      const [r, scopedList, brandList] = await Promise.all([
        api.request<RoleDto[]>('/api/v1/roles'),
        isHo || !outletId
          ? api.request<StaffDto[]>('/api/v1/staff')
          : api.request<StaffDto[]>(`/api/v1/outlets/${outletId}/staff`),
        !isHo && outlets.length > 1 ? api.request<StaffDto[]>('/api/v1/staff') : Promise.resolve<StaffDto[]>([]),
      ]);
      setRoles(r);
      setStaff(scopedList);
      setAllBrandStaff(isHo ? scopedList : brandList);
      if (r.length > 0 && !roleId) setRoleId(r[1]?.id || r[0].id);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load staff accounts' });
    }
  }, [api, isHo, outletId, outlets.length, roleId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (outletId && !isHo) {
      setSelectedOutletIds([outletId]);
    }
  }, [outletId, isHo]);

  const unassignedStaff = useMemo(() => {
    if (isHo || !outletId) return [];
    return allBrandStaff.filter((s) => !s.outlet_ids.includes(outletId));
  }, [allBrandStaff, isHo, outletId]);

  const activeCountByOutlet = useMemo(() => {
    const map = new Map<string, number>();
    const source = isHo || allBrandStaff.length > 0 ? allBrandStaff : staff;
    for (const s of source) {
      if (!s.is_active) continue;
      for (const oid of s.outlet_ids) {
        map.set(oid, (map.get(oid) ?? 0) + 1);
      }
    }
    return map;
  }, [allBrandStaff, isHo, staff]);

  const isLastActiveStaff = (row: StaffDto) => {
    if (!row.is_active) return false;
    if (!isHo && outletId) {
      return row.outlet_ids.includes(outletId) && (activeCountByOutlet.get(outletId) ?? 0) <= 1;
    }
    return row.outlet_ids.some((oid) => (activeCountByOutlet.get(oid) ?? 0) <= 1);
  };

  const safePage = Math.min(page, Math.max(1, Math.ceil(staff.length / pageSize)));
  const pagedStaff = useMemo(
    () => paginateData(staff, safePage, pageSize),
    [staff, safePage, pageSize],
  );

  function toggleOutletSelection(id: string, checked: boolean, list: string[], setList: (next: string[]) => void) {
    if (checked) {
      if (!list.includes(id)) setList([...list, id]);
    } else {
      setList(list.filter((x) => x !== id));
    }
  }

  async function handleCreate() {
    setErr(null);
    if (password.trim().length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }
    const targetOutlets = selectedOutletIds.length > 0 ? selectedOutletIds : outletId ? [outletId] : [];
    if (targetOutlets.length === 0) {
      setErr('Assign this staff account to at least one outlet.');
      return;
    }
    setBusy(true);
    try {
      await api.request('/api/v1/staff', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
          role_id: roleId,
          password: password.trim(),
          outlet_ids: targetOutlets,
        }),
      });
      setShowAdd(false);
      setUsername('');
      setFullName('');
      setPhone('');
      setPassword('');
      setSelectedOutletIds(outletId && !isHo ? [outletId] : outlets.map((o) => o.id));
      toast({ type: 'info', body: 'Staff account created and synced to assigned outlets.' });
      await load();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not create staff account');
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignExisting() {
    if (!outletId || !assignStaffId) return;
    const target = allBrandStaff.find((s) => s.id === assignStaffId);
    if (!target) return;
    setBusy(true);
    try {
      const nextOutlets = Array.from(new Set([...target.outlet_ids, outletId]));
      await api.request(`/api/v1/staff/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: nextOutlets }),
      });
      setShowAssignExisting(false);
      setAssignStaffId('');
      toast({ type: 'info', body: `${target.full_name} assigned to this outlet.` });
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Assignment failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleUnassignFromOutlet(row: StaffDto) {
    if (!outletId) return;
    const nextOutlets = row.outlet_ids.filter((id) => id !== outletId);
    if (nextOutlets.length === 0) return;
    try {
      await api.request(`/api/v1/staff/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: nextOutlets }),
      });
      toast({ type: 'info', body: `${row.full_name} removed from this outlet.` });
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Update failed' });
    }
  }

  async function handleSaveOutletAssignments() {
    if (!editOutletsTarget) return;
    if (editOutletIds.length === 0) {
      toast({ type: 'error', body: 'Keep at least one outlet assigned.' });
      return;
    }
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${editOutletsTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outlet_ids: editOutletIds }),
      });
      setEditOutletsTarget(null);
      toast({ type: 'info', body: `Updated outlet access for ${editOutletsTarget.full_name}.` });
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Update failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return;
    if (resetPassword.trim().length < 6) {
      toast({ type: 'error', body: 'New password must be at least 6 characters.' });
      return;
    }
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${resetTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword.trim() }),
      });
      toast({ type: 'info', body: `Password updated for @${resetTarget.username}.` });
      setResetTarget(null);
      setResetPassword('');
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Reset failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(row: StaffDto) {
    try {
      await api.request(`/api/v1/staff/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !row.is_active }),
      });
      toast({ type: 'info', body: `${row.full_name} ${row.is_active ? 'disabled' : 'activated'}.` });
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Update failed' });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.request(`/api/v1/staff/${deleteTarget.id}`, { method: 'DELETE' });
      toast({ type: 'info', body: `${deleteTarget.full_name} deleted.` });
      setDeleteTarget(null);
      await load();
    } catch (error) {
      toast({ type: 'error', body: error instanceof ApiError ? error.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  }

  const columns: TableColumn<StaffDto>[] = [
    {
      key: 'full_name',
      header: 'Name',
      width: proportional(1.2, { minWidth: 150 }),
      renderCell: (s) => <Text weight="medium">{s.full_name}</Text>,
    },
    {
      key: 'username',
      header: 'Username',
      width: pixel(130),
      renderCell: (s) => <Text type="code">@{s.username}</Text>,
    },
    {
      key: 'role_name',
      header: 'Role',
      width: pixel(120),
      renderCell: (s) => <Text size="sm">{s.role_name}</Text>,
    },
    ...(isHo
      ? ([
          {
            key: 'outlet_ids',
            header: 'Assigned Outlets',
            width: proportional(1.2, { minWidth: 170 }),
            renderCell: (s: StaffDto) => (
              <Text size="sm" color="secondary" maxLines={2}>
                {s.outlet_ids.length === 0
                  ? 'None'
                  : s.outlet_ids.map((oid) => outletNameById.get(oid) || 'Outlet').join(', ')}
              </Text>
            ),
          },
        ] as TableColumn<StaffDto>[])
      : []),
    {
      key: 'is_active',
      header: 'Status',
      width: pixel(105),
      renderCell: (s) => (
        <HStack gap={1.5} vAlign="center">
          <StatusDot variant={s.is_active ? 'success' : 'neutral'} label={s.is_active ? 'Active' : 'Disabled'} />
          <Text size="sm">{s.is_active ? 'Active' : 'Disabled'}</Text>
        </HStack>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: pixel(130),
      align: 'end',
      renderCell: (s) => {
        const locked = isLastActiveStaff(s);
        const canUnassign = !isHo && Boolean(outletId) && s.outlet_ids.length > 1 && !locked;
        return (
          <HStack gap={1} justify="end">
            {isHo && outlets.length > 1 && (
              <Button
                label="Outlets"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditOutletsTarget(s);
                  setEditOutletIds(s.outlet_ids);
                }}
              />
            )}
            <DropdownMenu
              placement="below"
              alignment="end"
              menuWidth={185}
              renderTrigger={(triggerProps) => (
                <IconButton
                  label={`Actions for ${s.full_name}`}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={MoreHorizontal} size="sm" />}
                  {...triggerProps}
                />
              )}
            >
              <DropdownMenuItem
                icon={KeyRound}
                label="Reset Password"
                onClick={() => {
                  setResetTarget(s);
                  setResetPassword('');
                }}
              />
              <DropdownMenuItem
                label={s.is_active ? 'Disable Account' : 'Enable Account'}
                isDisabled={locked}
                onClick={() => void handleToggleActive(s)}
              />
              {canUnassign && (
                <DropdownMenuItem
                  label="Unassign from Outlet"
                  onClick={() => void handleUnassignFromOutlet(s)}
                />
              )}
              <DropdownMenuDivider />
              <DropdownMenuItem
                icon={Trash2}
                label="Delete Account"
                variant="destructive"
                isDisabled={locked}
                onClick={() => setDeleteTarget(s)}
              />
            </DropdownMenu>
          </HStack>
        );
      },
    },
  ];

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
        <VStack gap={0.5}>
          <Heading level={4}>{isHo ? 'All Staff & Outlet Access' : 'Outlet Staff Accounts'}</Heading>
          <Text size="sm" color="secondary">{staff.length} account(s)</Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          {!isHo && unassignedStaff.length > 0 && (
            <Button
              label="Assign Existing Staff"
              variant="secondary"
              size="sm"
              onClick={() => {
                setAssignStaffId(unassignedStaff[0]?.id ?? '');
                setShowAssignExisting(true);
              }}
            />
          )}
          <Button
            label="Add Staff Account"
            variant="primary"
            size="sm"
            icon={<Icon icon={Plus} size="sm" />}
            onClick={() => {
              setErr(null);
              setSelectedOutletIds(outletId && !isHo ? [outletId] : outlets.map((o) => o.id));
              setShowAdd(true);
            }}
          />
        </HStack>
      </HStack>

      <Banner
        status="info"
        title="Minimum 1 active staff account enforced per outlet"
        description={
          isHo
            ? 'Manage staff across all outlets from Head Office. Changes sync live to every assigned Master Station.'
            : 'Only staff assigned to this outlet can sign in on its Master Station. The last active account cannot be disabled, unassigned, or deleted.'
        }
      />

      {staff.length === 0 ? (
        <EmptyState
          title={isHo ? 'No staff accounts yet' : 'No staff assigned to this outlet'}
          description="Create or assign at least one Manager or Cashier account to operate the Master Station."
          icon={<Icon icon={UserPlus} size="lg" />}
          actions={
            <HStack gap={2}>
              {!isHo && unassignedStaff.length > 0 && (
                <Button
                  label="Assign Existing"
                  variant="secondary"
                  onClick={() => {
                    setAssignStaffId(unassignedStaff[0]?.id ?? '');
                    setShowAssignExisting(true);
                  }}
                />
              )}
              <Button label="Add First Staff Account" variant="primary" onClick={() => setShowAdd(true)} />
            </HStack>
          }
        />
      ) : (
        <Section variant="section" padding={0}>
          <Table<StaffDto> data={pagedStaff} columns={columns} idKey="id" hasHover />
          <TablePagination
            page={safePage}
            pageSize={pageSize}
            totalItems={staff.length}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        </Section>
      )}

      <FormDialog
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add POS Staff Account"
        subtitle="Assign role and password for offline terminal sign-in and manager approvals."
        width={480}
        errorTitle="Could Not Add Staff Account"
        errorMessage={err}
        onDismissError={() => setErr(null)}
        submitLabel="Save & Sync Account"
        isSubmitting={busy}
        onSubmit={() => void handleCreate()}
      >
        <FormLayout>
          <VStack gap={3} width="100%">
            <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
              <TextInput label="Full Name" isRequired value={fullName} onChange={setFullName} placeholder="Rahul Sharma" />
              <TextInput label="Username" isRequired value={username} onChange={setUsername} placeholder="rahul" />
            </Grid>
            <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
              <Selector
                label="Role"
                options={roles.map((r) => ({ value: r.id, label: r.name }))}
                value={roleId}
                onChange={(v) => v && setRoleId(v)}
              />
              <TextInput label="Phone" isOptional value={phone} onChange={setPhone} placeholder="+91 98..." />
            </Grid>
            <TextInput
              label="Password"
              type="password"
              isRequired
              value={password}
              onChange={setPassword}
              placeholder="Minimum 6 characters"
              width="100%"
            />
            {outlets.length > 1 && (
              <VStack gap={1.5} width="100%">
                <Text size="sm" weight="medium">Assigned Outlets</Text>
                <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={2}>
                  {outlets.map((o) => (
                    <CheckboxInput
                      key={o.id}
                      label={o.trade_name}
                      value={selectedOutletIds.includes(o.id)}
                      onChange={(checked) =>
                        toggleOutletSelection(o.id, checked, selectedOutletIds, setSelectedOutletIds)
                      }
                    />
                  ))}
                </Grid>
              </VStack>
            )}
          </VStack>
        </FormLayout>
      </FormDialog>

      <FormDialog
        isOpen={showAssignExisting}
        onClose={() => setShowAssignExisting(false)}
        title="Assign Existing Staff"
        subtitle="Grant an existing brand staff member access to this outlet."
        width={420}
        submitLabel="Assign to Outlet"
        isSubmitting={busy}
        isSubmitDisabled={!assignStaffId}
        onSubmit={() => void handleAssignExisting()}
      >
        <FormLayout>
          <Selector
            label="Staff Member"
            options={unassignedStaff.map((s) => ({
              value: s.id,
              label: `${s.full_name} (@${s.username}) — ${s.role_name}`,
            }))}
            value={assignStaffId}
            onChange={(v) => v && setAssignStaffId(v)}
          />
        </FormLayout>
      </FormDialog>

      <FormDialog
        isOpen={Boolean(editOutletsTarget)}
        onClose={() => setEditOutletsTarget(null)}
        title={`Outlet Access — ${editOutletsTarget?.full_name ?? ''}`}
        subtitle="Choose which outlets this staff member can sign in to."
        width={440}
        submitLabel="Save Access"
        isSubmitting={busy}
        onSubmit={() => void handleSaveOutletAssignments()}
      >
        <VStack gap={2} width="100%">
          {outlets.map((o) => (
            <CheckboxInput
              key={o.id}
              label={`${o.trade_name} (${o.outlet_code})`}
              value={editOutletIds.includes(o.id)}
              onChange={(checked) =>
                toggleOutletSelection(o.id, checked, editOutletIds, setEditOutletIds)
              }
            />
          ))}
        </VStack>
      </FormDialog>

      <FormDialog
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset password for @${resetTarget?.username ?? ''}`}
        subtitle="Updates immediately on Rasava Cloud and syncs to assigned Master Stations."
        width={420}
        submitLabel="Update Password"
        isSubmitting={busy}
        isSubmitDisabled={resetPassword.trim().length < 6}
        onSubmit={() => void handleResetPassword()}
      >
        <FormLayout>
          <TextInput
            label="New Password"
            type="password"
            isRequired
            value={resetPassword}
            onChange={setResetPassword}
            placeholder="Minimum 6 characters"
            width="100%"
          />
        </FormLayout>
      </FormDialog>

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.full_name ?? 'staff'}?`}
        description={`Permanently remove @${deleteTarget?.username ?? ''}? This removes their POS access immediately and signs them out on all Master Stations.`}
        actionLabel="Delete Account"
        actionVariant="destructive"
        isActionLoading={busy}
        onAction={() => void handleConfirmDelete()}
      />
    </VStack>
  );
}
