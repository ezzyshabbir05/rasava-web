import type { RoleDto, StaffDto } from '@/lib/index';

export const FULL_NAME_MIN_LENGTH = 2;
export const FULL_NAME_MAX_LENGTH = 100;
export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 6;
export const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
export const PHONE_ALLOWED_REGEX = /^[+\d\s().-]+$/;

export type StaffStatusFilter = 'all' | 'active' | 'inactive';

export interface StaffCreateInput {
  fullName: string;
  username: string;
  phone?: string;
  roleId: string;
  password: string;
  outletIds: readonly string[];
  availableRolesCount: number;
  existingStaff: readonly Pick<StaffDto, 'id' | 'username'>[];
}

export interface NormalizedStaffCreatePayload {
  fullName: string;
  username: string;
  phone: string | undefined;
  roleId: string;
  password: string;
  outletIds: string[];
}

/**
 * Normalizes a staff username input by trimming whitespace and stripping any
 * accidental leading `@` prefixes (since UI displays `@username`).
 */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

/**
 * Validates a raw username string (normalization applied internally) and returns
 * a human-readable error message, or null when valid.
 */
export function validateUsername(raw: string): string | null {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return 'Username is required.';
  }
  if (normalized.length < USERNAME_MIN_LENGTH || normalized.length > USERNAME_MAX_LENGTH) {
    return `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`;
  }
  if (/\s/.test(normalized) || normalized.includes('@') || !USERNAME_REGEX.test(normalized)) {
    return 'Username may only use letters, numbers, dots, underscores, and hyphens (no spaces or @).';
  }
  return null;
}

/**
 * Validates a staff password on creation or password reset. Rejects leading or
 * trailing spaces explicitly so credentials match what the user typed.
 */
export function validateStaffPassword(raw: string): string | null {
  if (!raw) {
    return 'Password is required.';
  }
  if (raw !== raw.trim()) {
    return 'Password cannot start or end with spaces.';
  }
  if (raw.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return null;
}

/**
 * Validates optional phone numbers: allows blank, otherwise requires valid phone
 * punctuation and at least 7 digits.
 */
export function validateOptionalPhone(raw?: string): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (!PHONE_ALLOWED_REGEX.test(trimmed)) {
    return 'Phone number contains invalid characters.';
  }
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (digitCount < 7 || digitCount > 15) {
    return 'Phone number must contain between 7 and 15 digits.';
  }
  return null;
}

/**
 * Validates and normalizes the payload for creating a new staff account, including
 * case-insensitive duplicate-username detection against known brand/outlet staff.
 */
export function validateStaffCreate(input: StaffCreateInput): {
  error: string | null;
  normalized?: NormalizedStaffCreatePayload;
} {
  if (input.availableRolesCount <= 0) {
    return { error: 'No staff roles are available yet. Refresh and try again.' };
  }

  const cleanFullName = input.fullName.trim();
  if (cleanFullName.length < FULL_NAME_MIN_LENGTH) {
    return { error: `Full name must be at least ${FULL_NAME_MIN_LENGTH} characters.` };
  }
  if (cleanFullName.length > FULL_NAME_MAX_LENGTH) {
    return { error: `Full name must be ${FULL_NAME_MAX_LENGTH} characters or fewer.` };
  }

  const cleanUsername = normalizeUsername(input.username);
  const usernameError = validateUsername(cleanUsername);
  if (usernameError) {
    return { error: usernameError };
  }

  const duplicate = input.existingStaff.some(
    (member) => normalizeUsername(member.username).toLowerCase() === cleanUsername.toLowerCase(),
  );
  if (duplicate) {
    return { error: `Username @${cleanUsername} already exists.` };
  }

  const phoneError = validateOptionalPhone(input.phone);
  if (phoneError) {
    return { error: phoneError };
  }
  const cleanPhone = input.phone?.trim() ? input.phone.trim() : undefined;

  if (!input.roleId) {
    return { error: 'Select a staff role.' };
  }

  const passwordError = validateStaffPassword(input.password);
  if (passwordError) {
    return { error: passwordError };
  }

  const uniqueOutlets = Array.from(new Set(input.outletIds.filter(Boolean)));
  if (uniqueOutlets.length === 0) {
    return { error: 'Assign at least one outlet.' };
  }

  return {
    error: null,
    normalized: {
      fullName: cleanFullName,
      username: cleanUsername,
      phone: cleanPhone,
      roleId: input.roleId,
      password: input.password,
      outletIds: uniqueOutlets,
    },
  };
}

/**
 * Computes active staff counts per outlet ID, deduplicating each staff member's
 * outlet list so malformed duplicate entries cannot inflate counts.
 */
export function computeActiveCountByOutlet(
  staffList: readonly Pick<StaffDto, 'is_active' | 'outlet_ids'>[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const member of staffList) {
    if (!member.is_active) continue;
    const uniqueOutlets = new Set(member.outlet_ids.filter(Boolean));
    for (const oid of uniqueOutlets) {
      counts.set(oid, (counts.get(oid) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Returns true when `staffRow` is active, assigned to `outletId`, and is the
 * sole active staff member on that outlet.
 */
export function isLastActiveForOutlet(
  staffRow: Pick<StaffDto, 'is_active' | 'outlet_ids'>,
  outletId: string | null | undefined,
  activeCountByOutlet: ReadonlyMap<string, number>,
): boolean {
  if (!staffRow.is_active || !outletId) return false;
  return (
    staffRow.outlet_ids.includes(outletId) && (activeCountByOutlet.get(outletId) ?? 0) <= 1
  );
}

/**
 * Lists every unique outlet ID for which disabling or deleting `staffRow` would
 * leave zero active staff accounts.
 */
export function getBlockingOutletIds(
  staffRow: Pick<StaffDto, 'is_active' | 'outlet_ids'>,
  activeCountByOutlet: ReadonlyMap<string, number>,
): string[] {
  if (!staffRow.is_active) return [];
  const uniqueOutlets = Array.from(new Set(staffRow.outlet_ids.filter(Boolean)));
  return uniqueOutlets.filter((oid) => (activeCountByOutlet.get(oid) ?? 0) <= 1);
}

/**
 * Checks whether `staffRow` can be quickly unassigned from `targetOutletId`.
 */
export function canUnassignStaffFromOutlet(
  staffRow: Pick<StaffDto, 'is_active' | 'outlet_ids'>,
  targetOutletId: string,
  activeCountByOutlet: ReadonlyMap<string, number>,
): { allowed: boolean; reason: string | null } {
  const uniqueOutlets = Array.from(new Set(staffRow.outlet_ids.filter(Boolean)));
  if (!uniqueOutlets.includes(targetOutletId)) {
    return { allowed: false, reason: 'Staff account is not assigned to this outlet.' };
  }
  if (uniqueOutlets.length <= 1) {
    return {
      allowed: false,
      reason: 'Staff must stay assigned to at least one outlet. Delete or reassign first.',
    };
  }
  if (isLastActiveForOutlet(staffRow, targetOutletId, activeCountByOutlet)) {
    return {
      allowed: false,
      reason: 'Cannot remove the last active staff account from this outlet.',
    };
  }
  return { allowed: true, reason: null };
}

/**
 * Validates saving a modified outlet list for `staffRow`, preventing removal from
 * any outlet where the staff member is the last active account.
 */
export function validateOutletAssignmentSave(
  staffRow: Pick<StaffDto, 'is_active' | 'outlet_ids'>,
  nextOutletIds: readonly string[],
  activeCountByOutlet: ReadonlyMap<string, number>,
): {
  ok: boolean;
  normalizedOutletIds: string[];
  blockedRemovedOutletIds: string[];
  reason: string | null;
} {
  const normalizedOutletIds = Array.from(new Set(nextOutletIds.filter(Boolean)));
  if (normalizedOutletIds.length === 0) {
    return {
      ok: false,
      normalizedOutletIds,
      blockedRemovedOutletIds: [],
      reason: 'Select at least one outlet.',
    };
  }

  const nextSet = new Set(normalizedOutletIds);
  const currentUnique = Array.from(new Set(staffRow.outlet_ids.filter(Boolean)));
  const blockedRemovedOutletIds = currentUnique.filter(
    (oid) => !nextSet.has(oid) && isLastActiveForOutlet(staffRow, oid, activeCountByOutlet),
  );

  if (blockedRemovedOutletIds.length > 0) {
    return {
      ok: false,
      normalizedOutletIds,
      blockedRemovedOutletIds,
      reason: 'Cannot unassign from an outlet where this is the last active staff account.',
    };
  }

  return {
    ok: true,
    normalizedOutletIds,
    blockedRemovedOutletIds: [],
    reason: null,
  };
}

/**
 * Filters staff rows by search query (supporting optional leading `@` for usernames),
 * role ID, and active/inactive status.
 */
export function filterStaffAccounts(
  staffList: readonly StaffDto[],
  filters: {
    search?: string;
    roleId?: string;
    status?: StaffStatusFilter;
  },
): StaffDto[] {
  const rawQuery = (filters.search ?? '').trim().toLowerCase();
  const normalizedHandleQuery = rawQuery.replace(/^@+/, '');
  const roleFilter = filters.roleId ?? 'all';
  const statusFilter = filters.status ?? 'all';

  return staffList.filter((member) => {
    if (roleFilter !== 'all' && member.role_id !== roleFilter) return false;
    if (statusFilter === 'active' && !member.is_active) return false;
    if (statusFilter === 'inactive' && member.is_active) return false;
    if (!rawQuery) return true;

    return (
      member.full_name.toLowerCase().includes(rawQuery) ||
      member.username.toLowerCase().includes(normalizedHandleQuery || rawQuery) ||
      member.role_name.toLowerCase().includes(rawQuery) ||
      (member.phone ?? '').toLowerCase().includes(rawQuery)
    );
  });
}

/**
 * Returns brand staff members not yet assigned to `outletId` when multiple outlets exist.
 */
export function getAssignableStaffForOutlet(
  allBrandStaff: readonly StaffDto[],
  outletId: string | null | undefined,
  totalOutlets: number,
): StaffDto[] {
  if (!outletId || totalOutlets <= 1) return [];
  return allBrandStaff.filter((member) => !member.outlet_ids.includes(outletId));
}

/**
 * Clamps a 1-based page number to `[1, totalPages]` for the given item count and page size.
 */
export function clampPage(page: number, totalItems: number, pageSize: number): number {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(Math.max(0, totalItems) / safeSize));
  return Math.min(Math.max(1, Math.floor(page)), totalPages);
}

/**
 * Resolves a human-readable role name from a role list, falling back to `fallbackName`.
 */
export function findRoleLabel(
  roles: readonly Pick<RoleDto, 'id' | 'name'>[],
  roleId: string,
  fallbackName?: string,
): string {
  return roles.find((r) => r.id === roleId)?.name ?? fallbackName ?? roleId;
}
