import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { KeyRound, Plus, Trash2, UserPlus } from 'lucide-react';
import { FormDialog } from '../../components/ui/FormDialog.tsx';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import { ApiError, type RasavaApiClient, type RoleDto, type StaffDto } from '../../lib/index.ts';

export function StaffPanel({
  api,
  outletId,
}: {
  api: RasavaApiClient;
  outletId: string;
}) {
  const toast = useToast();
  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [staff, setStaff] = useState<StaffDto[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showAdd, setShowAdd] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffDto | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StaffDto | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([
        api.request<RoleDto[]>('/api/v1/roles'),
        api.request<StaffDto[]>('/api/v1/staff'),
      ]);
      setRoles(r);
      setStaff(s);
      if (r.length > 0 && !roleId) setRoleId(r[1]?.id || r[0].id);
    } catch (e) {
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load staff accounts' });
    }
  }, [api, roleId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeForOutletCount = staff.filter(
    (s) => s.is_active && s.outlet_ids.includes(outletId),
  ).length;
  const isLastActiveStaff = (row: StaffDto) =>
    row.is_active && row.outlet_ids.includes(outletId) && activeForOutletCount <= 1;

  const safePage = Math.min(page, Math.max(1, Math.ceil(staff.length / pageSize)));
  const pagedStaff = useMemo(
    () => paginateData(staff, safePage, pageSize),
    [staff, safePage, pageSize],
  );

  async function handleCreate() {
    setErr(null);
    if (password.trim().length < 6) {
      setErr('Password must be at least 6 characters.');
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
          outlet_ids: [outletId],
        }),
      });
      setShowAdd(false);
      setUsername('');
      setFullName('');
      setPhone('');
      setPassword('');
      toast({ type: 'info', body: 'Staff account created and synced to Master Station.' });
      await load();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not create staff account');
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
    { key: 'full_name', header: 'Name', width: proportional(1.4, { minWidth: 150 }), renderCell: (s) => <Text weight="medium">{s.full_name}</Text> },
    { key: 'username', header: 'Username', width: pixel(130), renderCell: (s) => <Text type="code">@{s.username}</Text> },
    { key: 'role_name', header: 'Role', width: pixel(120), renderCell: (s) => <Token label={s.role_name} color="blue" size="sm" /> },
    {
      key: 'is_active',
      header: 'Status',
      width: pixel(100),
      renderCell: (s) => <Token label={s.is_active ? 'Active' : 'Disabled'} color={s.is_active ? 'green' : 'gray'} size="sm" />,
    },
    {
      key: 'actions',
      header: '',
      width: pixel(280),
      align: 'end',
      renderCell: (s) => {
        const locked = isLastActiveStaff(s);
        return (
          <HStack gap={1} justify="end">
            <Button
              label="Reset Password"
              size="sm"
              variant="ghost"
              icon={<Icon icon={KeyRound} size="sm" />}
              onClick={() => {
                setResetTarget(s);
                setResetPassword('');
              }}
            />
            <Button
              label={s.is_active ? 'Disable' : 'Enable'}
              size="sm"
              variant={s.is_active ? 'ghost' : 'secondary'}
              isDisabled={locked}
              clickAction={() => handleToggleActive(s)}
            />
            <Button
              label="Delete"
              size="sm"
              variant="ghost"
              icon={<Icon icon={Trash2} size="sm" />}
              isDisabled={locked}
              onClick={() => setDeleteTarget(s)}
            />
          </HStack>
        );
      },
    },
  ];

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center" wrap="wrap" gap={2} width="100%">
        <HStack gap={2} vAlign="center">
          <Heading level={4}>POS Staff Accounts</Heading>
          <Badge label={String(staff.length)} variant="neutral" />
        </HStack>
        <Button
          label="Add Staff Account"
          variant="primary"
          size="sm"
          icon={<Icon icon={Plus} size="sm" />}
          onClick={() => {
            setErr(null);
            setShowAdd(true);
          }}
        />
      </HStack>

      <Banner
        status="info"
        title="Minimum 1 active staff account enforced"
        description="Staff sign in on the Master Station with username and password (Argon2id-hashed and synced live for offline operation). The last active staff account for an outlet cannot be disabled or deleted."
      />

      {staff.length === 0 ? (
        <EmptyState
          title="No POS staff accounts yet"
          description="Create at least one Manager or Cashier account to operate the Master Station."
          icon={<Icon icon={UserPlus} size="lg" />}
          actions={<Button label="Add First Staff Account" variant="primary" onClick={() => setShowAdd(true)} />}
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
          </VStack>
        </FormLayout>
      </FormDialog>

      <FormDialog
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset password for @${resetTarget?.username ?? ''}`}
        subtitle="Updates immediately on Rasava Cloud and syncs to the Master Station."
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

      <FormDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.full_name ?? 'staff'}?`}
        subtitle="This removes their POS access immediately and signs them out on the Master Station."
        width={420}
        submitLabel="Delete Account"
        submitVariant="destructive"
        isSubmitting={busy}
        onSubmit={() => void handleConfirmDelete()}
      >
        <Text size="sm" color="secondary">
          Are you sure you want to permanently remove @{deleteTarget?.username}? This action cannot be undone.
        </Text>
      </FormDialog>
    </VStack>
  );
}
