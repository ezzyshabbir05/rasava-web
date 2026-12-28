import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBulkPreview,
  deriveSummary,
  getSectionStats,
  moveItemInList,
  nextSuggestedStartNumber,
  suggestPrefixForArea,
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

test('validateSectionName & validateTableCode enforce bounds and character rules', () => {
  assert.match(validateSectionName(' a ') ?? '', /at least 2/i);
  assert.match(validateSectionName('x'.repeat(61)) ?? '', /cannot exceed 60/i);
  assert.equal(validateSectionName('  Garden   Patio  '), null);

  assert.match(validateTableCode('   ') ?? '', /required/i);
  assert.match(validateTableCode('T'.repeat(17)) ?? '', /cannot exceed 16/i);
  assert.match(validateTableCode('T 1') ?? '', /letters, numbers/i);
  assert.equal(validateTableCode('vip_01-a'), null);
});

test('buildBulkPreview enforces limits, zero padding, and conflict detection', () => {
  const existing = new Set(['T02', 'T04']);

  // Batch size > 50 rejected (start=1, end=51 is 51 items)
  assert.match(buildBulkPreview('T', 1, 51, false, existing).error ?? '', /Maximum 50/i);

  // Batch size === 50 allowed (1..50)
  const fifty = buildBulkPreview('T', 1, 50, true, existing);
  assert.equal(fifty.error, null);
  assert.equal(fifty.codes.length, 50);
  assert.equal(fifty.codes[0], 'T01');
  assert.equal(fifty.codes[49], 'T50');

  // Invalid prefix
  assert.match(buildBulkPreview('TOO_LONG_9', 1, 3, false, existing).error ?? '', /up to 8/i);

  // Reversed range
  assert.match(buildBulkPreview('T', 5, 2, false, existing).error ?? '', /valid range/i);

  // Conflicts separated cleanly from newCodes
  const preview = buildBulkPreview('t', 1, 5, true, existing);
  assert.equal(preview.error, null);
  assert.deepEqual(preview.codes, ['T01', 'T02', 'T03', 'T04', 'T05']);
  assert.deepEqual(preview.conflicts, ['T02', 'T04']);
  assert.deepEqual(preview.newCodes, ['T01', 'T03', 'T05']);

  // Zero-pad width adapts dynamically to 3 digits when endNum >= 100
  const hundredRange = buildBulkPreview('R', 98, 101, true, new Set());
  assert.equal(hundredRange.error, null);
  assert.deepEqual(hundredRange.codes, ['R098', 'R099', 'R100', 'R101']);
});

test('deriveSummary & getSectionStats compute fallback stats accurately', () => {
  const sections: FloorSectionDto[] = [
    {
      id: 'sec-1',
      outlet_id: 'out-1',
      name: 'Main Hall',
      description: null,
      display_order: 1,
      is_active: true,
      service_charge_enabled: true,
      service_charge_rate: 5,
      default_tax_inclusive: null,
      updated_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'sec-2',
      outlet_id: 'out-1',
      name: 'Closed Patio',
      description: null,
      display_order: 2,
      is_active: false,
      service_charge_enabled: true,
      service_charge_rate: 10,
      default_tax_inclusive: null,
      updated_at: '2026-01-01T00:00:00Z',
    },
  ];
  const tables: DiningTableDto[] = [
    { id: 't1', outlet_id: 'out-1', section_id: 'sec-1', section_name: 'Main Hall', table_code: 'T1', seat_capacity: 4, display_order: 1, is_active: true, updated_at: '' },
    { id: 't2', outlet_id: 'out-1', section_id: 'sec-1', section_name: 'Main Hall', table_code: 'T2', seat_capacity: 6, display_order: 2, is_active: false, updated_at: '' },
  ];
  const bundle: TablesBundleDto = {
    sections,
    tables,
    table_active_orders: { t1: 2, t2: 0 },
  };

  assert.deepEqual(deriveSummary(bundle), {
    total_sections: 2,
    active_sections: 1,
    total_tables: 2,
    active_tables: 1,
    total_seats: 10,
    active_seats: 4,
    service_charge_sections: 1,
    tables_with_active_orders: 1,
  });

  assert.deepEqual(getSectionStats(bundle, sections[0]!), {
    table_count: 2,
    active_table_count: 1,
    total_seats: 10,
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
    { table_code: 'TA20' }, // must not match prefix 'T' because suffix is 'A20'
    { table_code: 'VIP3' },
  ] as DiningTableDto[];
  assert.equal(nextSuggestedStartNumber(tables, 't'), 10);
  assert.equal(nextSuggestedStartNumber(tables, 'VIP'), 4);
  assert.equal(nextSuggestedStartNumber(tables, 'NEW'), 1);
});
