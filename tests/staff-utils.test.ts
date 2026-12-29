import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterStaffAccounts,
  formatRupeesFromMinor,
  groupPermissionsByCategory,
  isRoleDraftDirty,
  normalizeUsername,
  validateOptionalPhone,
  validateStaffMemberForm,
  validateStaffPassword,
  validateUsername,
} from '../src/features/owner/staff/staff-utils.ts';
import type { PermissionDef, RoleDto, StaffDto } from '../src/lib/types.ts';

function makeRole(overrides: Partial<RoleDto> = {}): RoleDto {
  return {
    id: 'r-biller',
    name: 'Biller',
    description: 'Billing',
    is_owner_role: false,
    permissions: ['pos.order', 'pos.settle'],
    max_discount_bps: 1000,
    max_void_minor: 0,
    member_count: 1,
    version: 1,
    ...overrides,
  };
}

function makeStaff(overrides: Partial<StaffDto> = {}): StaffDto {
  return {
    id: 'staff-1',
    outlet_id: 'o1',
    role_id: 'r-biller',
    role_name: 'Biller',
    username: 'rahul',
    full_name: 'Rahul Sharma',
    phone: '+91 98765 43210',
    is_active: true,
    version: 1,
    ...overrides,
  };
}

test('username, password, and phone validation rules', () => {
  assert.equal(normalizeUsername('  @@rahul.sharma  '), 'rahul.sharma');
  assert.equal(validateUsername(' @rahul_01-a '), null);
  assert.match(validateUsername('rahul sharma') ?? '', /no spaces/i);
  assert.match(validateStaffPassword('  secret') ?? '', /spaces/i);
  assert.match(validateStaffPassword('12345') ?? '', /at least 6/i);
  assert.equal(validateOptionalPhone('+91 98765 43210'), null);
  assert.match(validateOptionalPhone('abc') ?? '', /invalid/i);
});

test('validateStaffMemberForm enforces uniqueness per outlet and single role', () => {
  const existing = [makeStaff({ id: 's1', outlet_id: 'o1', username: 'biller1' })];

  assert.match(
    validateStaffMemberForm({
      isEdit: false,
      outletId: 'o1',
      roleId: 'r1',
      fullName: 'Anita Rao',
      username: '@BILLER1',
      password: 'password1',
      existingOutletStaff: existing,
    }).error ?? '',
    /already exists in this outlet/i,
  );

  assert.equal(
    validateStaffMemberForm({
      isEdit: false,
      outletId: 'o2',
      roleId: 'r1',
      fullName: 'Anita Rao',
      username: 'biller1',
      password: 'password1',
      existingOutletStaff: existing,
    }).error,
    null,
  );

  assert.match(
    validateStaffMemberForm({
      isEdit: false,
      outletId: 'o1',
      roleId: '',
      fullName: 'Anita Rao',
      username: 'anita',
      password: 'password1',
      existingOutletStaff: existing,
    }).error ?? '',
    /select a role/i,
  );

  const editOk = validateStaffMemberForm({
    isEdit: true,
    outletId: 'o1',
    roleId: 'r1',
    fullName: 'Rahul S.',
    username: 'biller1',
    password: '',
    existingOutletStaff: existing,
  });
  assert.equal(editOk.error, null);
  assert.equal(editOk.normalized?.password, undefined);
});

test('filterStaffAccounts filters by role, status, and search', () => {
  const list = [
    makeStaff({ id: '1', full_name: 'Priya', username: 'priya', role_id: 'r-mgr', role_name: 'Manager' }),
    makeStaff({ id: '2', full_name: 'Amit', username: 'amit', is_active: false, role_id: 'r-biller', role_name: 'Biller' }),
  ];

  assert.deepEqual(filterStaffAccounts(list, { roleId: 'r-mgr' }).map((s) => s.id), ['1']);
  assert.deepEqual(filterStaffAccounts(list, { search: '@ami', status: 'inactive' }).map((s) => s.id), ['2']);
  assert.deepEqual(filterStaffAccounts(list, { search: 'manager' }).map((s) => s.id), ['1']);
});

test('groupPermissionsByCategory, isRoleDraftDirty, and formatRupeesFromMinor', () => {
  const perms: PermissionDef[] = [
    { code: 'pos.order', category: 'Orders', label: 'Take orders', description: 'Seat tables', is_dangerous: false },
    { code: 'pos.refund', category: 'Voids', label: 'Refunds', description: 'Issue credit notes', is_dangerous: true },
  ];
  assert.equal(groupPermissionsByCategory(perms).length, 2);
  assert.equal(groupPermissionsByCategory(perms, 'credit').length, 1);

  const saved = makeRole();
  assert.equal(isRoleDraftDirty(saved, { ...saved, permissions: ['pos.settle', 'pos.order'] }), false);
  assert.equal(isRoleDraftDirty(saved, { ...saved, permissions: ['pos.order'] }), true);
  assert.equal(formatRupeesFromMinor(50000), '₹500');
  assert.equal(formatRupeesFromMinor(12550), '₹125.50');
});
