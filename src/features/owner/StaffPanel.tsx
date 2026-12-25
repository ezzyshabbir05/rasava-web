import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import { Plus, UserPlus } from 'lucide-react';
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
  const [showAdd, setShowAdd] = useState(false);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [pin, setPin] = useState('');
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
      toast({ type: 'error', body: e instanceof Error ? e.message : 'Failed to load staff' });
    }
  }, [api, roleId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.request('/api/v1/staff', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
          role_id: roleId,
          pin: pin.trim() || undefined,
          password: password.trim() || undefined,
          outlet_ids: [outletId],
        }),
      });
      setShowAdd(false);
      setUsername('');
      setFullName('');
      setPhone('');
      setPin('');
      setPassword('');
      toast({ type: 'info', body: 'Staff profile created and pushed to Master Station.' });
      await load();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Could not create staff');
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
      toast({ type: 'error', body: error instanceof Error ? error.message : 'Update failed' });
    }
  }

  const columns: TableColumn<StaffDto>[] = [
    { key: 'full_name', header: 'Name', width: proportional(1.4, { minWidth: 150 }), renderCell: (s) => <Text weight="medium">{s.full_name}</Text> },
    { key: 'username', header: 'Username', width: pixel(130), renderCell: (s) => <Text type="code">@{s.username}</Text> },
    { key: 'role_name', header: 'Role', width: pixel(120), renderCell: (s) => <Token label={s.role_name} color="blue" size="sm" /> },
    {
      key: 'credentials',
      header: 'Login Methods',
      width: pixel(150),
      renderCell: (s) => (
        <HStack gap={1}>
          {s.has_pin && <Token label="PIN" color="green" size="sm" />}
          {s.has_password && <Token label="Password" color="gray" size="sm" />}
        </HStack>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      width: pixel(100),
      renderCell: (s) => <Token label={s.is_active ? 'Active' : 'Disabled'} color={s.is_active ? 'green' : 'gray'} size="sm" />,
    },
    {
      key: 'actions',
      header: '',
      width: pixel(110),
      align: 'end',
      renderCell: (s) => (
        <Button
          label={s.is_active ? 'Disable' : 'Enable'}
          size="sm"
          variant={s.is_active ? 'ghost' : 'secondary'}
          clickAction={() => handleToggleActive(s)}
        />
      ),
    },
  ];

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
        <HStack gap={2} vAlign="center">
          <Heading level={4}>POS Staff & Quick PINs</Heading>
          <Badge label={staff.length} variant="neutral" />
        </HStack>
        <Button label="Add Staff Member" variant="primary" icon={<Icon icon={Plus} />} onClick={() => setShowAdd(true)} />
      </HStack>

      <Banner
        status="info"
        title="Synced Live for Offline POS Login"
        description="PINs are Argon2id-hashed and synced securely to your Master Station so Cashiers, Managers, and Captains sign in even without internet."
      />

      {staff.length === 0 ? (
        <EmptyState
          title="No POS staff added yet"
          description="Create at least one Manager or Biller with a 4–6 digit Quick PIN to unlock PIN login on Rasava POS."
          icon={<Icon icon={UserPlus} size="lg" />}
          actions={<Button label="Add First Staff" variant="primary" onClick={() => setShowAdd(true)} />}
        />
      ) : (
        <Table<StaffDto> data={staff} columns={columns} idKey="id" hasHover />
      )}

      <Dialog isOpen={showAdd} onOpenChange={setShowAdd} width={480} purpose="form">
        <form onSubmit={handleCreate}>
          <FormLayout>
            <VStack gap={4}>
              <DialogHeader
                title="Add POS Staff Member"
                subtitle="Assign role and Quick PIN (4–6 digits) for offline terminal access."
                onOpenChange={setShowAdd}
              />
              {err && <Banner status="error" title="Could Not Add Staff" description={err} />}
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
              <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput
                  label="Quick PIN (4–6 digits)"
                  type="password"
                  value={pin}
                  onChange={(v) => setPin(v.replace(/\D+/g, '').slice(0, 6))}
                  placeholder="1234"
                />
                <TextInput
                  label="Password (Optional)"
                  type="password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Min 6 chars"
                />
              </Grid>
              <HStack hAlign="end" gap={2}>
                <Button label="Cancel" variant="secondary" onClick={() => setShowAdd(false)} />
                <Button type="submit" label="Save & Sync Staff" variant="primary" isLoading={busy} />
              </HStack>
            </VStack>
          </FormLayout>
        </form>
      </Dialog>
    </VStack>
  );
}
