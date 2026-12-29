import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBulkPreview,
  deriveSummary,
  getSectionStats,
  moveItemInList,
  nextSuggestedStartNumber,
  suggestPrefixForArea,
  validateOptionalSeatCapacity,
  validateSectionName,
  validateTableCode,
} from '../src/features/owner/floorplan/floorplan-utils.ts';
import type { DiningTableDto, FloorSectionDto, TablesBundleDto } from '../src/lib/types.ts';

test('suggestPrefixForArea handles common dining area names and edge strings', () => {
  assert.equal(suggestPrefixForArea('Main Hall'), 'T');
  assert.equal(suggestPrefixForArea('Ground Floor'), 'T');
  assert.equal(suggestPrefixForArea('Rooftop'), 'RO');
  assert.equal(suggestPrefixForArea('VIP Lounge'), 'VL');
  assert.equal(suggestPrefixForArea('  A!  '), 'A');
  assert.equal(suggestPrefixForArea('   '), 'T');
});

test('validateSectionName, validateTableCode, and validateOptionalSeatCapacity enforce bounds', () => {
  assert.match(validateSectionName(' a ') ?? '', /at least 2/i);
  assert.match(validateSectionName('x'.repeat(61)) ?? '', /cannot exceed 60/i);
  assert.equal(validateSectionName('  Garden   Patio  '), null);

  assert.match(validateTableCode('   ') ?? '', /required/i);
  assert.match(validateTableCode('T'.repeat(17)) ?? '', /cannot exceed 16/i);
  assert.match(validateTableCode('T 1') ?? '', /letters, numbers/i);
  assert.equal(validateTableCode('vip_01-a'), null);

  assert.deepEqual(validateOptionalSeatCapacity(''), { value: null, error: null });
  assert.deepEqual(validateOptionalSeatCapacity('   '), { value: null, error: null });
  assert.deepEqual(validateOptionalSeatCapacity('6'), { value: 6, error: null });
  assert.ok(validateOptionalSeatCapacity('0').error);
  assert.ok(validateOptionalSeatCapacity('51').error);
  assert.ok(validateOptionalSeatCapacity('4.5').error);
});

test('buildBulkPreview enforces limits, zero padding, and conflict detection', () => {
  const existing = new Set(['T02', 'T04']);

  assert.match(buildBulkPreview('T', 1, 51, false, existing).error ?? '', /Maximum 50/i);

  const fifty = buildBulkPreview('T', 1, 50, true, existing);
  assert.equal(fifty.error, null);
  assert.equal(fifty.codes.length, 50);
  assert.equal(fifty.codes[0], 'T01');
  assert.equal(fifty.codes[49], 'T50');

  assert.match(buildBulkPreview('TOO_LONG_9', 1, 3, false, existing).error ?? '', /up to 8/i);
  assert.match(buildBulkPreview('T', 5, 2, false, existing).error ?? '', /valid range/i);

  const preview = buildBulkPreview('t', 1, 5, true, existing);
  assert.equal(preview.error, null);
  assert.deepEqual(preview.codes, ['T01', 'T02', 'T03', 'T04', 'T05']);
  assert.deepEqual(preview.conflicts, ['T02', 'T04']);
  assert.deepEqual(preview.newCodes, ['T01', 'T03', 'T05']);

  const hundredRange = buildBulkPreview('R', 98, 101, true, new Set());
  assert.equal(hundredRange.error, null);
  assert.deepEqual(hundredRange.codes, ['R098', 'R099', 'R100', 'R101']);
});

test('deriveSummary & getSectionStats handle nullable section_id and seat_capacity', () => {
  const sections: FloorSectionDto[] = [
    {
      id: 'sec-1',
      outlet_id: 'out-1',
      name: 'Main Hall',
      service_charge_enabled: false,
      service_charge_bps: 0,
      display_order: 1,
      is_active: true,
      version: 1,
    },
  ];
  const tables: DiningTableDto[] = [
    { id: 't1', outlet_id: 'out-1', section_id: 'sec-1', table_code: 'T1', seat_capacity: 4, display_order: 1, is_active: true, version: 1 },
    { id: 't2', outlet_id: 'out-1', section_id: 'sec-1', table_code: 'T2', seat_capacity: null, display_order: 2, is_active: false, version: 1 },
    { id: 't3', outlet_id: 'out-1', section_id: null, table_code: 'T3', seat_capacity: null, display_order: 1, is_active: true, version: 1 },
  ];
  const bundle: TablesBundleDto = {
    sections,
    tables,
    table_active_orders: { t1: 2, t2: 0 },
  };

  assert.deepEqual(deriveSummary(bundle), {
    total_sections: 1,
    active_sections: 1,
    total_tables: 3,
    active_tables: 2,
    total_seats: 4,
    active_seats: 4,
    service_charge_sections: 0,
    tables_with_active_orders: 1,
  });

  assert.deepEqual(getSectionStats(bundle, sections[0]!), {
    table_count: 2,
    active_table_count: 1,
    total_seats: 4,
    active_seats: 4,
    price_override_count: 0,
    active_order_count: 2,
  });
});

test('moveItemInList & nextSuggestedStartNumber handle boundary conditions', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(moveItemInList(items, 'a', 'up'), null);
  assert.equal(moveItemInList(items, 'c', 'down'), null);
  assert.equal(moveItemInList(items, 'missing', 'up'), null);
  assert.deepEqual(
    moveItemInList(items, 'b', 'up')?.map((x) => x.id),
    ['b', 'a', 'c'],
  );

  const tables = [
    { table_code: 'T1' },
    { table_code: 'T09' },
    { table_code: 'TA20' },
    { table_code: 'VIP3' },
  ] as DiningTableDto[];
  assert.equal(nextSuggestedStartNumber(tables, 't'), 10);
  assert.equal(nextSuggestedStartNumber(tables, 'VIP'), 4);
  assert.equal(nextSuggestedStartNumber(tables, 'NEW'), 1);
});
