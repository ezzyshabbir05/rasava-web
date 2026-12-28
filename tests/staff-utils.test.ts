import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canUnassignStaffFromOutlet,
  clampPage,
  computeActiveCountByOutlet,
  filterStaffAccounts,
  findRoleLabel,
  getAssignableStaffForOutlet,
  getBlockingOutletIds,
  isLastActiveForOutlet,
  normalizeUsername,
  validateOptionalPhone,
  validateOutletAssignmentSave,
  validateStaffCreate,
  validateStaffPassword,
  validateUsername,
} from '../src/features/owner/staff/staff-utils.ts';
import type { RoleDto, StaffDto } from '../src/lib/types.ts';

function makeStaff(overrides: Partial<StaffDto> = {}): StaffDto {
  return {
    id: 'staff-1',
    username: 'rahul',
    full_name: 'Rahul Sharma',
    phone: '+91 98765 43210',
    role_id: 'role-cashier',
    role_name: 'Cashier',
    outlet_ids: ['out-1'],
    is_active: true,
    ...overrides,
  };
}

test('normalizeUsername & validateUsername handle whitespace, @ prefixes, and invalid chars', () => {
  assert.equal(normalizeUsername('  @@rahul.sharma  '), 'rahul.sharma');
  assert.equal(validateUsername('  @rahul_01-a '), null);
  assert.match(validateUsername('   ') ?? '', /required/i);
  assert.match(validateUsername('@a') ?? '', /between 2 and 64/i);
  assert.match(validateUsername('a'.repeat(65)) ?? '', /between 2 and 64/i);
  assert.match(validateUsername('rahul sharma') ?? '', /no spaces/i);
  assert.match(validateUsername('rahul@pos') ?? '', /no spaces/i);
  assert.match(validateUsername('rahul$1') ?? '', /only use/i);
});

test('validateStaffPassword rejects empty, surrounding whitespace, and short passwords', () => {
  assert.match(validateStaffPassword('') ?? '', /required/i);
  assert.match(validateStaffPassword('  secret') ?? '', /start or end with spaces/i);
  assert.match(validateStaffPassword('secret ') ?? '', /start or end with spaces/i);
  assert.match(validateStaffPassword('12345') ?? '', /at least 6/i);
  assert.equal(validateStaffPassword('pos 123'), null);
});

test('validateOptionalPhone accepts blank or international phone numbers and rejects junk', () => {
  assert.equal(validateOptionalPhone(undefined), null);
  assert.equal(validateOptionalPhone('   '), null);
  assert.equal(validateOptionalPhone('+91 (080) 2345-6789'), null);
  assert.match(validateOptionalPhone('98abc43210') ?? '', /invalid characters/i);
  assert.match(validateOptionalPhone('12345') ?? '', /7 and 15 digits/i);
});

test('validateStaffCreate catches missing roles, duplicate usernames (case-insensitive & @), and normalizes payload', () => {
  const existing = [makeStaff({ id: 's-1', username: 'Rahul.Cashier' })];

  assert.match(
    validateStaffCreate({
      fullName: 'Anita',
      username: 'anita',
      roleId: 'r1',
      password: 'password1',
      outletIds: ['out-1'],
      availableRolesCount: 0,
      existingStaff: existing,
    }).error ?? '',
    /No staff roles/i,
  );

  assert.match(
    validateStaffCreate({
      fullName: 'Anita',
      username: '  @rahul.cashier ',
      roleId: 'r1',
      password: 'password1',
      outletIds: ['out-1'],
      availableRolesCount: 2,
      existingStaff: existing,
    }).error ?? '',
    /already exists/i,
  );

  assert.match(
    validateStaffCreate({
      fullName: 'Anita Rao',
      username: 'anita',
      roleId: 'r1',
      password: 'password1',
      outletIds: [],
      availableRolesCount: 2,
      existingStaff: existing,
    }).error ?? '',
    /at least one outlet/i,
  );

  const valid = validateStaffCreate({
    fullName: '  Anita   Rao  ',
    username: '  @anita.rao  ',
    phone: '   ',
    roleId: 'r1',
    password: 'secret99',
    outletIds: ['out-1', 'out-1', 'out-2'],
    availableRolesCount: 2,
    existingStaff: existing,
  });
  assert.equal(valid.error, null);
  assert.deepEqual(valid.normalized, {
    fullName: 'Anita   Rao',
    username: 'anita.rao',
    phone: undefined,
    roleId: 'r1',
    password: 'secret99',
    outletIds: ['out-1', 'out-2'],
  });
});

test('last-active-staff protection handles multi-outlet accounts and duplicate outlet_ids cleanly', () => {
  const brandStaff = [
    // Active on out-1 AND out-2 (with accidental duplicate out-1 entry)
    makeStaff({ id: 's-1', is_active: true, outlet_ids: ['out-1', 'out-1', 'out-2'] }),
    // Second active staff on out-1 only -> out-1 has 2 active, out-2 has only s-1!
    makeStaff({ id: 's-2', username: 'neha', is_active: true, outlet_ids: ['out-1'] }),
    // Inactive staff on out-2 -> must NOT count toward active minimum!
    makeStaff({ id: 's-3', username: 'vikram', is_active: false, outlet_ids: ['out-2'] }),
  ];

  const counts = computeActiveCountByOutlet(brandStaff);
  assert.equal(counts.get('out-1'), 2);
  assert.equal(counts.get('out-2'), 1);

  // Viewing out-1: s-1 is NOT last active on out-1, IS last active on out-2
  assert.equal(isLastActiveForOutlet(brandStaff[0]!, 'out-1', counts), false);
  assert.equal(isLastActiveForOutlet(brandStaff[0]!, 'out-2', counts), true);
  assert.deepEqual(getBlockingOutletIds(brandStaff[0]!, counts), ['out-2']);

  // Inactive account never blocks anything
  assert.deepEqual(getBlockingOutletIds(brandStaff[2]!, counts), []);

  // Unassign s-1 from out-1 is allowed (still keeps out-2 and out-1 has s-2)
  assert.equal(canUnassignStaffFromOutlet(brandStaff[0]!, 'out-1', counts).allowed, true);
  // Unassign s-1 from out-2 is blocked (sole active staff on out-2)
  assert.equal(canUnassignStaffFromOutlet(brandStaff[0]!, 'out-2', counts).allowed, false);
  // Unassign s-2 from out-1 is blocked (only assigned to 1 outlet)
  assert.equal(canUnassignStaffFromOutlet(brandStaff[1]!, 'out-1', counts).allowed, false);

  // Saving outlet assignment edits blocks removing out-2 from s-1
  const blockedSave = validateOutletAssignmentSave(brandStaff[0]!, ['out-1'], counts);
  assert.equal(blockedSave.ok, false);
  assert.deepEqual(blockedSave.blockedRemovedOutletIds, ['out-2']);

  // Saving outlet assignment removing out-1 (keeping out-2) succeeds
  const allowedSave = validateOutletAssignmentSave(brandStaff[0]!, ['out-2', 'out-3'], counts);
  assert.equal(allowedSave.ok, true);
  assert.deepEqual(allowedSave.normalizedOutletIds, ['out-2', 'out-3']);
});

test('filterStaffAccounts supports @handle search, phone, role, and status filters', () => {
  const list = [
    makeStaff({ id: '1', full_name: 'Asha', username: 'asha_m', role_id: 'r-mgr', role_name: 'Manager', is_active: true }),
    makeStaff({ id: '2', full_name: 'Bilal', username: 'bilal_c', role_id: 'r-cash', role_name: 'Cashier', phone: '9988776655', is_active: false }),
  ];

  assert.deepEqual(
    filterStaffAccounts(list, { search: '@ASHA' }).map((s) => s.id),
    ['1'],
  );
  assert.deepEqual(
    filterStaffAccounts(list, { search: '998877' }).map((s) => s.id),
    ['2'],
  );
  assert.deepEqual(
    filterStaffAccounts(list, { status: 'inactive' }).map((s) => s.id),
    ['2'],
  );
  assert.deepEqual(
    filterStaffAccounts(list, { roleId: 'r-mgr', status: 'active' }).map((s) => s.id),
    ['1'],
  );
});

test('getAssignableStaffForOutlet, clampPage, and findRoleLabel handle edge boundaries', () => {
  const s1 = makeStaff({ id: '1', outlet_ids: ['out-1'] });
  const s2 = makeStaff({ id: '2', outlet_ids: ['out-2'] });

  assert.deepEqual(getAssignableStaffForOutlet([s1, s2], 'out-1', 1), []);
  assert.deepEqual(
    getAssignableStaffForOutlet([s1, s2], 'out-1', 2).map((s) => s.id),
    ['2'],
  );

  assert.equal(clampPage(5, 0, 10), 1);
  assert.equal(clampPage(0, 25, 10), 1);
  assert.equal(clampPage(4, 25, 10), 3);
  assert.equal(clampPage(2, 25, 10), 2);

  const roles: RoleDto[] = [
    { id: 'r1', name: 'Manager', description: 'All outlet ops', is_super_role: false },
  ];
  assert.equal(findRoleLabel(roles, 'r1'), 'Manager');
  assert.equal(findRoleLabel(roles, 'missing', 'Legacy Role'), 'Legacy Role');
});
