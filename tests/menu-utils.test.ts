import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cloneEditableAddonGroups,
  minMaxFromRule,
  moveArrayItem,
  ruleFromMinMax,
  shiftVarOverrideMapOnRemove,
  toApiAddonGroups,
  validateEditableAddonGroup,
  type EditableAddonGroup,
} from '../src/features/owner/menu/item-editor/editor-types.ts';
import {
  formatRestoreHint,
  isValidHHMM,
  normalizeScheduleForSave,
  presetToIso,
} from '../src/features/owner/menu/schedule-utils.ts';

test('normalizeScheduleForSave handles empty, invalid HH:MM, equal times, empty days, and overnight windows', () => {
  assert.deepEqual(normalizeScheduleForSave([]), { schedule: null });
  assert.deepEqual(normalizeScheduleForSave([{ days: [1, 2], start: ' ', end: '' }]), {
    schedule: null,
  });

  assert.match(
    normalizeScheduleForSave([{ days: [1], start: '24:00', end: '23:59' }]).error ?? '',
    /HH:MM/i,
  );
  assert.match(
    normalizeScheduleForSave([{ days: [1], start: '7:00', end: '11:00' }]).error ?? '',
    /HH:MM/i,
  );
  assert.match(
    normalizeScheduleForSave([{ days: [1], start: '12:00', end: '12:00' }]).error ?? '',
    /identical/i,
  );
  assert.match(
    normalizeScheduleForSave([{ days: [], start: '07:00', end: '11:00' }]).error ?? '',
    /at least one day/i,
  );

  // Overnight window (22:00 -> 02:00) + unsorted/duplicate/out-of-range days cleaned
  const saved = normalizeScheduleForSave([
    { days: [7, 0, 5, 5, 8, 1], start: '22:00', end: '02:00' },
  ]);
  assert.equal(saved.error, undefined);
  assert.deepEqual(saved.schedule, {
    windows: [{ days: [1, 5, 7], start: '22:00', end: '02:00' }],
  });

  assert.equal(isValidHHMM('00:00'), true);
  assert.equal(isValidHHMM('23:59'), true);
  assert.equal(isValidHHMM('23:60'), false);
});

test('presetToIso & formatRestoreHint handle presets and invalid timestamps safely', () => {
  assert.equal(presetToIso('manual'), null);
  const twoHours = presetToIso('2h');
  assert.ok(twoHours && !Number.isNaN(Date.parse(twoHours)));
  assert.ok(Date.parse(twoHours) > Date.now() + 115 * 60_000);

  const tomorrow6 = presetToIso('tomorrow6am');
  assert.ok(tomorrow6 && !Number.isNaN(Date.parse(tomorrow6)));

  assert.equal(formatRestoreHint(null), null);
  assert.equal(formatRestoreHint('not-a-date'), null);
  assert.match(formatRestoreHint('2026-01-01T12:00:00.000Z') ?? '', /^Back /);
});

test('ruleFromMinMax & minMaxFromRule map all 4 selection rule modes consistently', () => {
  for (const rule of ['opt_multi', 'opt_single', 'req_single', 'req_multi'] as const) {
    const mm = minMaxFromRule(rule);
    assert.equal(ruleFromMinMax(mm.min_select, mm.max_select), rule);
  }
});

test('validateEditableAddonGroup catches duplicates and missing/out-of-stock required options', () => {
  // Inactive group bypasses stock/option checks
  const inactiveGroup: EditableAddonGroup = {
    name: 'Paused Addons',
    rule: 'req_single',
    is_active: false,
    items: [],
  };
  assert.equal(validateEditableAddonGroup(inactiveGroup), null);

  // Short name rejected
  assert.match(
    validateEditableAddonGroup({ ...inactiveGroup, name: 'A', is_active: true }) ?? '',
    /at least 2/i,
  );

  // Active case-insensitive duplicate rejected, while inactive duplicate does not collide
  assert.match(
    validateEditableAddonGroup({
      name: 'Toppings',
      rule: 'opt_multi',
      is_active: true,
      items: [
        { name: 'Cheese', dietary_type: 'VEG', price_rupees: 30, is_default: false, is_available: true, is_active: true },
        { name: 'cheese', dietary_type: 'VEG', price_rupees: 30, is_default: false, is_available: true, is_active: true },
      ],
    }) ?? '',
    /Duplicate option/i,
  );

  // Required group with active option that is out-of-stock rejected
  assert.match(
    validateEditableAddonGroup({
      name: 'Crust',
      rule: 'req_single',
      is_active: true,
      items: [
        { name: 'Cheese', dietary_type: 'VEG', price_rupees: 30, is_default: false, is_available: true, is_active: false },
        { name: 'Thin Crust', dietary_type: 'VEG', price_rupees: 0, is_default: false, is_available: false, is_active: true },
      ],
    }) ?? '',
    /at least 1 option in stock/i,
  );

  // Required group with one in-stock active option passes
  assert.equal(
    validateEditableAddonGroup({
      name: 'Crust',
      rule: 'req_single',
      is_active: true,
      items: [
        { name: 'Thin Crust', dietary_type: 'VEG', price_rupees: 0, is_default: true, is_available: true, is_active: true },
      ],
    }),
    null,
  );
});

test('toApiAddonGroups, shiftVarOverrideMapOnRemove, cloneEditableAddonGroups, and moveArrayItem work cleanly', () => {
  const apiGroups = toApiAddonGroups([
    { name: '  ', rule: 'opt_multi', is_active: true, items: [] },
    {
      id: 'g1',
      name: '  Extras  ',
      rule: 'req_single',
      is_active: true,
      items: [
        { id: 'i1', name: '  Ghee  ', dietary_type: 'VEG', price_rupees: 49.99, is_default: true, is_available: true, is_active: true },
        { name: 'Neg', dietary_type: 'VEG', price_rupees: -10, is_default: false, is_available: true, is_active: true },
        { name: '   ', dietary_type: 'VEG', price_rupees: 10, is_default: false, is_available: true, is_active: true },
      ],
    },
  ]);

  assert.equal(apiGroups.length, 1);
  assert.equal(apiGroups[0]!.name, 'Extras');
  assert.equal(apiGroups[0]!.min_select, 1);
  assert.equal(apiGroups[0]!.max_select, 1);
  assert.equal(apiGroups[0]!.items.length, 2);
  assert.equal(apiGroups[0]!.items[0]!.price_minor, 4999);
  assert.equal(apiGroups[0]!.items[1]!.price_minor, 0);

  const shifted = shiftVarOverrideMapOnRemove(
    {
      base_price: '200',
      'varIdx:0:DINE_IN': '220',
      'varIdx:1:DINE_IN': '250',
      'varIdx:2:TAKEAWAY': '300',
    },
    1,
  );
  assert.deepEqual(shifted, {
    base_price: '200',
    'varIdx:0:DINE_IN': '220',
    'varIdx:1:TAKEAWAY': '300',
  });

  const cloned = cloneEditableAddonGroups([
    {
      id: 'g-orig',
      name: 'Spice',
      rule: 'opt_single',
      is_active: true,
      items: [
        { id: 'i-orig', name: 'Hot', dietary_type: 'VEG', price_rupees: 0, is_default: true, is_available: true, is_active: true },
      ],
    },
  ]);
  assert.equal(cloned[0]!.id, undefined);
  assert.equal(cloned[0]!.items[0]!.id, undefined);

  assert.deepEqual(moveArrayItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveArrayItem(['a', 'b'], 0, 5), ['a', 'b']);
});
