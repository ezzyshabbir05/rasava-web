import { EyeIcon, EyeOffIcon } from '@/components/icons';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, type RasavaApiClient } from '@/lib/api';
import type { RoleDto, StaffDto } from '@/lib/types';
import { validateStaffMemberForm } from './staff-utils';

export function MemberDialog({
  api,
  open,
  onOpenChange,
  outletId,
  outletName,
  member,
  roles,
  existingOutletStaff,
  onSaved,
}: {
  api: RasavaApiClient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  outletId: string;
  outletName: string;
  member: StaffDto | null;
  roles: RoleDto[];
  existingOutletStaff: StaffDto[];
  onSaved: (saved: StaffDto) => void;
}) {
  const isEdit = Boolean(member);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowPassword(false);
    setPassword('');
    if (member) {
      setFullName(member.full_name);
      setUsername(member.username);
      setPhone(member.phone ?? '');
      setRoleId(member.role_id);
    } else {
      setFullName('');
      setUsername('');
      setPhone('');
      const defaultRole =
        roles.find((r) => !r.is_owner_role && r.name === 'Biller') ??
        roles.find((r) => !r.is_owner_role) ??
        roles[0];
      setRoleId(defaultRole?.id ?? '');
    }
  }, [open, member, roles]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const check = validateStaffMemberForm({
      isEdit,
      outletId,
      roleId,
      fullName,
      username,
      phone,
      password,
      existingOutletStaff,
    });
    if (check.error || !check.normalized) {
      setError(check.error ?? 'Check highlighted fields.');
      return;
    }

    setBusy(true);
    try {
      const payload = isEdit
        ? {
            role_id: check.normalized.roleId,
            full_name: check.normalized.fullName,
            phone: check.normalized.phone ?? '',
            ...(check.normalized.password ? { password: check.normalized.password } : {}),
          }
        : {
            outlet_id: check.normalized.outletId,
            role_id: check.normalized.roleId,
            full_name: check.normalized.fullName,
            username: check.normalized.username,
            phone: check.normalized.phone,
            password: check.normalized.password,
          };

      const saved = await api.request<StaffDto>(
        isEdit && member ? `/api/v1/staff/${member.id}` : '/api/v1/staff',
        {
          method: isEdit ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      toast.success(isEdit ? 'Member updated.' : 'Member added.');
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save staff member.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${member?.full_name}` : 'Add staff member'}</DialogTitle>
          <DialogDescription>
            POS login account for <span className="font-medium">{outletName}</span>.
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
              <Label htmlFor="staff-full-name">Full name</Label>
              <Input
                id="staff-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Priya Nair"
                autoComplete="off"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-username">POS username</Label>
              <Input
                id="staff-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. biller1"
                autoComplete="off"
                disabled={isEdit}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-role">Role</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger id="staff-role" className="w-full">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-phone">Phone (optional)</Label>
              <Input
                id="staff-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-password">
              {isEdit ? 'New password (optional)' : 'POS password'}
            </Label>
            <div className="relative">
              <Input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? 'Leave blank to keep' : 'Min 6 characters'}
                autoComplete="new-password"
                className="pr-9"
                required={!isEdit}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="absolute right-1 top-1/2 -translate-y-1/2"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon className="size-3.5" /> : <EyeIcon className="size-3.5" />}
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : isEdit ? 'Save changes' : 'Add member'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
