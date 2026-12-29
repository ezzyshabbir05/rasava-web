import type { PermissionDef, RoleDto, StaffDto } from '@/lib/types';

export const FULL_NAME_MIN_LENGTH = 2;
export const FULL_NAME_MAX_LENGTH = 100;
export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 6;
export const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
export const PHONE_ALLOWED_REGEX = /^[+\d\s().-]+$/;

export type StaffStatusFilter = 'all' | 'active' | 'inactive';

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

export function validateUsername(raw: string): string | null {
  const normalized = normalizeUsername(raw);
  if (!normalized) return 'Username is required.';
  if (normalized.length < USERNAME_MIN_LENGTH || normalized.length > USERNAME_MAX_LENGTH) {
    return `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`;
  }
  if (/\s/.test(normalized) || normalized.includes('@') || !USERNAME_REGEX.test(normalized)) {
    return 'Username may only use letters, numbers, dots, underscores, and hyphens (no spaces or @).';
  }
  return null;
}

export function validateStaffPassword(raw: string): string | null {
  if (!raw) return 'Password is required.';
  if (raw !== raw.trim()) return 'Password cannot start or end with spaces.';
  if (raw.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return null;
}

export function validateOptionalPhone(raw?: string): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (!PHONE_ALLOWED_REGEX.test(trimmed)) return 'Phone number contains invalid characters.';
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (digitCount < 7 || digitCount > 15) return 'Phone number must contain between 7 and 15 digits.';
  return null;
}

export function validateStaffMemberForm(input: {
  isEdit: boolean;
  outletId: string;
  roleId: string;
  fullName: string;
  username: string;
  phone?: string;
  password: string;
  existingOutletStaff: readonly Pick<StaffDto, 'id' | 'outlet_id' | 'username'>[];
}): {
  error: string | null;
  normalized?: {
    outletId: string;
    roleId: string;
    fullName: string;
    username: string;
    phone: string | undefined;
    password: string | undefined;
  };
} {
  if (!input.outletId) {
    return { error: 'Select an outlet first.' };
  }

  const cleanFullName = input.fullName.trim();
  if (cleanFullName.length < FULL_NAME_MIN_LENGTH) {
    return { error: `Full name must be at least ${FULL_NAME_MIN_LENGTH} characters.` };
  }
  if (cleanFullName.length > FULL_NAME_MAX_LENGTH) {
    return { error: `Full name must be ${FULL_NAME_MAX_LENGTH} characters or fewer.` };
  }

  const cleanUsername = normalizeUsername(input.username);
  if (!input.isEdit) {
    const usernameError = validateUsername(cleanUsername);
    if (usernameError) return { error: usernameError };
    const dup = input.existingOutletStaff.some(
      (s) =>
        s.outlet_id === input.outletId &&
        normalizeUsername(s.username).toLowerCase() === cleanUsername.toLowerCase(),
    );
    if (dup) return { error: `Username @${cleanUsername} already exists in this outlet.` };
  }

  const phoneError = validateOptionalPhone(input.phone);
  if (phoneError) return { error: phoneError };
  const cleanPhone = input.phone?.trim() ? input.phone.trim() : undefined;

  let cleanPassword: string | undefined;
  if (!input.isEdit || input.password.length > 0) {
    const pwErr = validateStaffPassword(input.password);
    if (pwErr) return { error: pwErr };
    cleanPassword = input.password;
  }

  if (!input.roleId) {
    return { error: 'Select a role.' };
  }

  return {
    error: null,
    normalized: {
      outletId: input.outletId,
      roleId: input.roleId,
      fullName: cleanFullName,
      username: cleanUsername,
      phone: cleanPhone,
      password: cleanPassword,
    },
  };
}

export function filterStaffAccounts(
  staffList: readonly StaffDto[],
  filters: {
    search?: string;
    roleId?: string;
    status?: StaffStatusFilter;
  },
): StaffDto[] {
  const rawQuery = (filters.search ?? '').trim().toLowerCase();
  const handleQuery = rawQuery.replace(/^@+/, '');
  const roleFilter = filters.roleId ?? 'all';
  const statusFilter = filters.status ?? 'all';

  return staffList.filter((member) => {
    if (statusFilter === 'active' && !member.is_active) return false;
    if (statusFilter === 'inactive' && member.is_active) return false;
    if (roleFilter !== 'all' && member.role_id !== roleFilter) return false;

    if (!rawQuery) return true;
    return (
      member.full_name.toLowerCase().includes(rawQuery) ||
      member.username.toLowerCase().includes(handleQuery || rawQuery) ||
      member.role_name.toLowerCase().includes(rawQuery) ||
      (member.phone ?? '').toLowerCase().includes(rawQuery)
    );
  });
}

export function groupPermissionsByCategory(
  permissions: readonly PermissionDef[],
  search = '',
): Array<{ category: string; items: PermissionDef[] }> {
  const q = search.trim().toLowerCase();
  const map = new Map<string, PermissionDef[]>();
  for (const perm of permissions) {
    if (
      q &&
      !perm.label.toLowerCase().includes(q) &&
      !perm.description.toLowerCase().includes(q) &&
      !perm.code.toLowerCase().includes(q) &&
      !perm.category.toLowerCase().includes(q)
    ) {
      continue;
    }
    const list = map.get(perm.category) ?? [];
    list.push(perm);
    map.set(perm.category, list);
  }
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

export function sameStringSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((x) => setB.has(x));
}

export function isRoleDraftDirty(
  saved: Pick<RoleDto, 'name' | 'description' | 'permissions' | 'max_discount_bps' | 'max_void_minor'>,
  draft: Pick<RoleDto, 'name' | 'description' | 'permissions' | 'max_discount_bps' | 'max_void_minor'>,
): boolean {
  return (
    saved.name.trim() !== draft.name.trim() ||
    saved.description.trim() !== draft.description.trim() ||
    saved.max_discount_bps !== draft.max_discount_bps ||
    saved.max_void_minor !== draft.max_void_minor ||
    !sameStringSet(saved.permissions, draft.permissions)
  );
}

export function formatRupeesFromMinor(minor: number): string {
  const rupees = Math.max(0, Math.round(minor)) / 100;
  return rupees % 1 === 0 ? `₹${rupees.toFixed(0)}` : `₹${rupees.toFixed(2)}`;
}
