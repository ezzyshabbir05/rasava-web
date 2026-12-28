import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUpiUri,
  collectComplianceAdvisories,
  computeSampleBill,
  evaluateInvoiceTemplate,
  formatTokenLabel,
  getFinancialYearCode,
  haveSettingsChanged,
  haveToggleConfigsChanged,
  normalizeLoadedSettings,
  parseStrictPercent,
  parseStrictPositiveInt,
  roundAmountPaise,
  toggleMinimumOneItem,
  validateAndPrepareSettingsSave,
  validateKotAndKds,
  validateUpiAndReceipt,
} from '../src/features/owner/billing/billing-utils.ts';
import type {
  OutletChannelConfigDto,
  OutletDto,
  OutletPaymentMethodConfigDto,
  OutletSettingsDto,
} from '../src/lib/types.ts';

function makeSettings(overrides: Partial<OutletSettingsDto> = {}): OutletSettingsDto {
  return {
    outlet_id: 'out-1',
    gst_registration_type: 'REGULAR',
    tax_pricing_mode: 'EXCLUSIVE',
    rounding_mode: 'NEAREST_WHOLE',
    discount_base: 'PRE_TAX',
    invoice_number_template: 'INV/{FY}/{SEQ:5}',
    kot_prefix: 'KOT',
    kot_daily_reset: true,
    kds_warning_minutes: 10,
    kds_overdue_minutes: 20,
    require_approval_for_cancel: true,
    require_approval_for_reprint: true,
    max_self_discount_bps: 1000,
    upi_vpa: 'rasava@okhdfcbank',
    upi_payee_name: 'Rasava Kitchen',
    receipt_header: 'Fresh South Indian',
    receipt_footer: 'Thank you! Visit again.',
    print_upi_qr: true,
    auto_print_kot: true,
    auto_print_bill: false,
    version: 3,
    ...overrides,
  };
}

function makeOutlet(overrides: Partial<OutletDto> = {}): OutletDto {
  return {
    id: 'out-1',
    tenant_id: 'ten-1',
    outlet_code: 'OUT-9FBCCE',
    trade_name: 'Rasava Demo Kitchen',
    legal_name: 'Rasava Foods Pvt Ltd',
    outlet_type: 'DINE_IN',
    setup_completed_at: '2026-01-01T00:00:00Z',
    setup_step: 4,
    gstin: '29ABCDE1234F1Z5',
    gst_state_code: '29',
    pan_number: 'ABCDE1234F',
    fssai_number: '11223344556677',
    address_line1: '100 MG Road',
    address_line2: null,
    city: 'Bengaluru',
    state_name: 'Karnataka',
    pincode: '560001',
    phone: '9876543210',
    email: null,
    timezone: 'Asia/Kolkata',
    fiscal_year_start_month: 4,
    day_cutoff_hour: 4,
    is_active: true,
    master_station_code: 'MS-01',
    master_station_status: 'ACTIVE',
    license: {
      id: 'lic-1',
      status: 'ACTIVE',
      stored_status: 'ACTIVE',
      allows_pos_access: true,
      plan_id: 'p1',
      plan_name: 'Pro',
      plan_code: 'PRO',
      price_minor: 99900,
      duration_days: 365,
      starts_at: null,
      valid_until: null,
      grace_until: null,
      days_remaining: 300,
      license_version: 1,
      suspended_reason: null,
    },
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('normalizeLoadedSettings sanitizes corrupted counts, null strings, and casing', () => {
  const dirty = makeSettings({
    gst_registration_type: ' regular ',
    tax_pricing_mode: ' inclusive ',
    rounding_mode: ' none ',
    kot_prefix: '  bar ',
    kds_warning_minutes: 25,
    kds_overdue_minutes: 15, // corrupted: smaller than warning
    max_self_discount_bps: 15000, // corrupted: > 100%
    upi_vpa: '   ',
    upi_payee_name: '  ',
    receipt_header: null as unknown as string,
    receipt_footer: null as unknown as string,
  });

  const clean = normalizeLoadedSettings(dirty);
  assert.equal(clean.gst_registration_type, 'REGULAR');
  assert.equal(clean.tax_pricing_mode, 'INCLUSIVE');
  assert.equal(clean.rounding_mode, 'NONE');
  assert.equal(clean.kot_prefix, 'BAR');
  assert.equal(clean.kds_warning_minutes, 25);
  assert.equal(clean.kds_overdue_minutes, 26); // forced > warning
  assert.equal(clean.max_self_discount_bps, 10_000);
  assert.equal(clean.upi_vpa, null);
  assert.equal(clean.upi_payee_name, null);
  assert.equal(clean.receipt_header, '');
  assert.equal(clean.receipt_footer, '');

  // NaN values fall back safely
  const withNaN = normalizeLoadedSettings(
    makeSettings({
      kds_warning_minutes: Number.NaN,
      kds_overdue_minutes: Number.NaN,
      max_self_discount_bps: -50,
    }),
  );
  assert.equal(withNaN.kds_warning_minutes, 10);
  assert.equal(withNaN.kds_overdue_minutes, 20);
  assert.equal(withNaN.max_self_discount_bps, 0);
});

test('getFinancialYearCode rolls cleanly on IST April 1 midnight and handles Jan FY', () => {
  // 2026-03-31 18:29:59 UTC == 2026-03-31 23:59:59 IST -> still FY 25-26
  const beforeCutoff = new Date('2026-03-31T18:29:59.000Z');
  assert.equal(getFinancialYearCode(beforeCutoff, 4), '25-26');

  // 2026-03-31 18:30:00 UTC == 2026-04-01 00:00:00 IST -> rolls to FY 26-27
  const atCutoff = new Date('2026-03-31T18:30:00.000Z');
  assert.equal(getFinancialYearCode(atCutoff, 4), '26-27');

  // Calendar year FY (start month = 1)
  assert.equal(getFinancialYearCode(new Date('2026-02-15T12:00:00.000Z'), 1), '2026');
});

test('evaluateInvoiceTemplate enforces Rule 46 tokens, chars, braces, and length warnings', () => {
  const fixedNow = new Date('2026-07-10T12:00:00.000Z'); // IST 2026-07-10 -> FY 26-27

  assert.match(evaluateInvoiceTemplate('   ').error ?? '', /required/i);
  assert.match(evaluateInvoiceTemplate('INV {FY}/{SEQ}').error ?? '', /spaces/i);
  assert.match(evaluateInvoiceTemplate('INV/{{FY}}/{SEQ}').error ?? '', /Nested/i);
  assert.match(evaluateInvoiceTemplate('INV/{FY/{SEQ}').error ?? '', /Nested/i);
  assert.match(evaluateInvoiceTemplate('INV/{FY}/{SEQ').error ?? '', /Unclosed/i);
  assert.match(evaluateInvoiceTemplate('INV/FY}/{SEQ}').error ?? '', /Unmatched/i);
  assert.match(evaluateInvoiceTemplate('INV/{FOO}/{SEQ}').error ?? '', /Unknown placeholder/i);
  assert.match(evaluateInvoiceTemplate('INV/{}/{SEQ}').error ?? '', /Unknown placeholder/i);
  assert.match(evaluateInvoiceTemplate('INV/{FY}/{SEQ:0}').error ?? '', /between 1 and 10/i);
  assert.match(evaluateInvoiceTemplate('INV/{FY}/{SEQ:11}').error ?? '', /between 1 and 10/i);
  assert.match(evaluateInvoiceTemplate('INV/{FY}').error ?? '', /must include \{SEQ\}/i);
  assert.match(evaluateInvoiceTemplate('INV_{FY}_{SEQ:4}').error ?? '', /GST Rule 46/i);

  // Full token set expansion ({YYYY}, {YY}, {MM}, {CODE}, {SEQ}, sampleSeq overflow)
  const fullTokens = evaluateInvoiceTemplate('{YYYY}-{YY}{MM}-{SEQ}', {
    now: fixedNow,
    sampleSeq: 42,
  });
  assert.equal(fullTokens.error, null);
  assert.equal(fullTokens.preview, '2026-2607-00042');
  assert.equal(fullTokens.length, 15);

  const overflowSeq = evaluateInvoiceTemplate('{CODE}-{SEQ:3}', {
    outletCode: 'out-1',
    sampleSeq: 1234,
    now: fixedNow,
  });
  assert.equal(overflowSeq.error, null);
  assert.equal(overflowSeq.preview, 'OUT-1-1234');

  // Empty outletCode falls back safely to OUT1
  const emptyOutletCode = evaluateInvoiceTemplate('{CODE}/{SEQ:2}', {
    outletCode: '',
    now: fixedNow,
  });
  assert.equal(emptyOutletCode.preview, 'OUT1/01');

  // Standard 15-char Rule 46 template passes cleanly with no warning
  const ok = evaluateInvoiceTemplate('INV/{FY}/{SEQ:5}', {
    outletCode: 'OUT-9FBCCE',
    fiscalStartMonth: 4,
    now: fixedNow,
  });
  assert.equal(ok.error, null);
  assert.equal(ok.warning, null);
  assert.equal(ok.preview, 'INV/26-27/00001');
  assert.equal(ok.length, 15);

  // Exact 16-char boundary passes without warning; 17-char warns without blocking save
  const len16 = evaluateInvoiceTemplate('ABC/{FY}/{SEQ:6}', { now: fixedNow });
  assert.equal(len16.length, 16);
  assert.equal(len16.warning, null);

  const len17 = evaluateInvoiceTemplate('{CODE}/{FY}/{SEQ:5}', {
    outletCode: 'OUT-9FBCCE',
    now: fixedNow,
  });
  assert.equal(len17.error, null);
  assert.equal(len17.preview, 'OUT-9FBCCE/26-27/00001');
  assert.match(len17.warning ?? '', /exceeds.*16|within 16 characters/i);
});

test('strict numeric parsers and validateKotAndKds enforce KOT, KDS, and discount bounds', () => {
  assert.equal(parseStrictPositiveInt('12'), 12);
  assert.equal(parseStrictPositiveInt('0'), 0);
  assert.equal(parseStrictPositiveInt('12.5'), null);
  assert.equal(parseStrictPositiveInt('-5'), null);
  assert.equal(parseStrictPositiveInt('12min'), null);

  assert.equal(parseStrictPercent('0'), 0);
  assert.equal(parseStrictPercent('12.5'), 12.5);
  assert.equal(parseStrictPercent('100'), 100);
  assert.equal(parseStrictPercent('100.01'), null);
  assert.equal(parseStrictPercent('5.125'), null);
  assert.equal(parseStrictPercent('-1'), null);

  assert.match(
    validateKotAndKds({ kotPrefix: '', kdsWarningMinutes: 10, kdsOverdueMinutes: 20, maxSelfDiscountPct: 10 }).error ?? '',
    /required/i,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'KOT 1', kdsWarningMinutes: 10, kdsOverdueMinutes: 20, maxSelfDiscountPct: 10 }).error ?? '',
    /letters, numbers/i,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'ABCDEFGHIJKLM', kdsWarningMinutes: 10, kdsOverdueMinutes: 20, maxSelfDiscountPct: 10 }).error ?? '',
    /1–12/,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'KOT', kdsWarningMinutes: 0, kdsOverdueMinutes: 20, maxSelfDiscountPct: 10 }).error ?? '',
    /warning threshold/i,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'KOT', kdsWarningMinutes: 15, kdsOverdueMinutes: 15, maxSelfDiscountPct: 10 }).error ?? '',
    /strictly greater/i,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'KOT', kdsWarningMinutes: 10, kdsOverdueMinutes: 400, maxSelfDiscountPct: 10 }).error ?? '',
    /overdue threshold/i,
  );
  assert.match(
    validateKotAndKds({ kotPrefix: 'KOT', kdsWarningMinutes: 10, kdsOverdueMinutes: 20, maxSelfDiscountPct: 101 }).error ?? '',
    /between 0% and 100%/i,
  );

  const valid = validateKotAndKds({
    kotPrefix: ' kot-a/1 ',
    kdsWarningMinutes: 10,
    kdsOverdueMinutes: 11,
    maxSelfDiscountPct: 7.5,
  });
  assert.equal(valid.error, null);
  assert.equal(valid.kotPrefix, 'KOT-A/1');
  assert.equal(valid.maxSelfDiscountBps, 750);
});

test('validateUpiAndReceipt & buildUpiUri validate UPI VPA, payee length, and multiline copy', () => {
  assert.match(
    validateUpiAndReceipt({
      printUpiQr: true,
      upiVpa: '   ',
      upiPayeeName: 'Rasava',
      receiptHeader: '',
      receiptFooter: '',
    }).error ?? '',
    /Enter a UPI ID/i,
  );

  assert.match(
    validateUpiAndReceipt({
      printUpiQr: false,
      upiVpa: 'bad vpa@bank',
      upiPayeeName: '',
      receiptHeader: '',
      receiptFooter: '',
    }).error ?? '',
    /valid UPI ID/i,
  );

  assert.match(
    validateUpiAndReceipt({
      printUpiQr: false,
      upiVpa: '',
      upiPayeeName: 'X'.repeat(100),
      receiptHeader: '',
      receiptFooter: '',
    }).error ?? '',
    /99 characters/i,
  );

  assert.match(
    validateUpiAndReceipt({
      printUpiQr: false,
      upiVpa: '',
      upiPayeeName: '',
      receiptHeader: 'H'.repeat(201),
      receiptFooter: '',
    }).error ?? '',
    /200 characters/i,
  );

  const clean = validateUpiAndReceipt({
    printUpiQr: true,
    upiVpa: '  Rasava.Kitchen@OKHDFCBank ',
    upiPayeeName: '  Rasava Foods & Co  ',
    receiptHeader: 'Line 1\nLine 2',
    receiptFooter: ' Visit again ',
  });
  assert.equal(clean.error, null);
  assert.equal(clean.upiVpa, 'rasava.kitchen@okhdfcbank');
  assert.equal(clean.upiPayeeName, 'Rasava Foods & Co');
  assert.equal(clean.receiptHeader, 'Line 1\nLine 2');
  assert.equal(clean.receiptFooter, 'Visit again');

  const uri = buildUpiUri({
    vpa: 'Rasava@OKAxis',
    payeeName: 'Rasava & Co',
    amountPaise: 47_300,
    invoiceNumber: 'INV/26-27/00001',
  });
  assert.ok(uri?.startsWith('upi://pay?'));
  assert.ok(uri?.includes('pa=rasava%40okaxis'));
  assert.ok(uri?.includes('am=473.00'));
  assert.ok(uri?.includes('cu=INR'));
  assert.equal(buildUpiUri({ vpa: 'invalid', payeeName: 'X', amountPaise: 100 }), null);

  const minimalUri = buildUpiUri({ vpa: 'shop@upi', payeeName: null, amountPaise: 0 });
  assert.equal(minimalUri, 'upi://pay?pa=shop%40upi&am=0.00&cu=INR');
});

test('validateAndPrepareSettingsSave routes errors to exact tab and preserves server metadata', () => {
  const errGst = validateAndPrepareSettingsSave(makeSettings({ invoice_number_template: 'NOSEQ' }));
  assert.equal(errGst.fieldTab, 'gst');
  assert.ok(errGst.error);

  const errOps = validateAndPrepareSettingsSave(
    makeSettings({ kds_warning_minutes: 20, kds_overdue_minutes: 20 }),
  );
  assert.equal(errOps.fieldTab, 'operations');
  assert.ok(errOps.error);

  const errReceipts = validateAndPrepareSettingsSave(
    makeSettings({ print_upi_qr: true, upi_vpa: null }),
  );
  assert.equal(errReceipts.fieldTab, 'receipts');
  assert.ok(errReceipts.error);

  const ok = validateAndPrepareSettingsSave(
    makeSettings({
      discount_base: 'POST_TAX',
      kot_prefix: ' kit ',
      upi_vpa: ' Pay@ICICI ',
    }),
    { outletCode: 'OUT-1', fiscalStartMonth: 4, maxSelfDiscountPctInput: 12.5 },
  );
  assert.equal(ok.error, null);
  assert.equal(ok.payload?.discount_base, 'POST_TAX');
  assert.equal(ok.payload?.kot_prefix, 'KIT');
  assert.equal(ok.payload?.upi_vpa, 'pay@icici');
  assert.equal(ok.payload?.max_self_discount_bps, 1250);
});

test('collectComplianceAdvisories detects GSTIN, composition, UPI QR, and Cloud Kitchen mismatches', () => {
  const baseChannels: OutletChannelConfigDto[] = [
    { code: 'DINE_IN', label: 'Dine-In', requires_table: true, requires_address: false, requires_phone: false, is_enabled: true, display_order: 1 },
    { code: 'DELIVERY', label: 'Delivery', requires_table: false, requires_address: true, requires_phone: true, is_enabled: true, display_order: 2 },
  ];
  const basePayments: OutletPaymentMethodConfigDto[] = [
    { code: 'CASH', name: 'Cash', is_credit_account: false, requires_reference: false, requires_customer: false, is_enabled: true, display_order: 1 },
    { code: 'UPI', name: 'UPI', is_credit_account: false, requires_reference: true, requires_customer: false, is_enabled: false, display_order: 2 },
  ];

  // Clean Regular GST outlet with UPI tender ON produces zero warnings
  const clean = collectComplianceAdvisories({
    outlet: makeOutlet(),
    settings: makeSettings(),
    channels: baseChannels,
    paymentMethods: [{ ...basePayments[0]! }, { ...basePayments[1]!, is_enabled: true }],
  });
  assert.equal(clean.length, 0);

  // Composition + missing GSTIN + Exclusive tax + UPI disabled + Cloud Kitchen Dine-In
  const warnings = collectComplianceAdvisories({
    outlet: makeOutlet({ gstin: null, outlet_type: 'CLOUD_KITCHEN' }),
    settings: makeSettings({ gst_registration_type: 'COMPOSITION', tax_pricing_mode: 'EXCLUSIVE', print_upi_qr: true }),
    channels: baseChannels,
    paymentMethods: basePayments,
  }).map((w) => w.id);
  assert.deepEqual(warnings, [
    'missing-gstin',
    'composition-exclusive',
    'upi-qr-tender-disabled',
    'cloud-kitchen-dine-in',
  ]);

  // GSTIN state prefix mismatch
  const stateMismatch = collectComplianceAdvisories({
    outlet: makeOutlet({ gstin: '27ABCDE1234F1Z5', gst_state_code: '29' }),
    settings: makeSettings(),
  });
  assert.deepEqual(stateMismatch.map((w) => w.id), ['state-code-mismatch']);

  // Malformed GSTIN
  const badFormat = collectComplianceAdvisories({
    outlet: makeOutlet({ gstin: 'INVALIDGST' }),
    settings: makeSettings(),
  });
  assert.deepEqual(badFormat.map((w) => w.id), ['invalid-gstin']);
});

test('roundAmountPaise & computeSampleBill satisfy exact paise & CGST+SGST invariants', () => {
  assert.deepEqual(roundAmountPaise(47_250, 'NEAREST_WHOLE'), {
    roundedPaise: 47_300,
    roundOffPaise: 50,
  });
  assert.deepEqual(roundAmountPaise(47_249, 'NEAREST_WHOLE'), {
    roundedPaise: 47_200,
    roundOffPaise: -49,
  });
  assert.deepEqual(roundAmountPaise(47_225, 'NEAREST_HALF'), {
    roundedPaise: 47_250,
    roundOffPaise: 25,
  });
  assert.deepEqual(roundAmountPaise(47_224, 'NEAREST_HALF'), {
    roundedPaise: 47_200,
    roundOffPaise: -24,
  });
  assert.deepEqual(roundAmountPaise(47_237, 'NONE'), {
    roundedPaise: 47_237,
    roundOffPaise: 0,
  });

  // Regular + Exclusive: ₹450 @ 5% GST -> ₹450 + ₹22.50 = ₹472.50, rounded nearest ₹1 = ₹473 (+0.50)
  const excl = computeSampleBill({
    menuTotalPaise: 45_000,
    taxRateBps: 500,
    gstRegistrationType: 'REGULAR',
    taxPricingMode: 'EXCLUSIVE',
    roundingMode: 'NEAREST_WHOLE',
  });
  assert.equal(excl.documentTitle, 'TAX INVOICE');
  assert.equal(excl.taxablePaise, 45_000);
  assert.equal(excl.cgstPaise, 1_125);
  assert.equal(excl.sgstPaise, 1_125);
  assert.equal(excl.totalTaxPaise, 2_250);
  assert.equal(excl.roundOffPaise, 50);
  assert.equal(excl.grandTotalPaise, 47_300);

  // Odd paise split invariant: ₹3.00 (300p) @ 5% = 15p total tax -> 7p CGST + 8p SGST === 15p
  const oddSplit = computeSampleBill({
    menuTotalPaise: 300,
    taxRateBps: 500,
    gstRegistrationType: 'REGULAR',
    taxPricingMode: 'EXCLUSIVE',
    roundingMode: 'NONE',
  });
  assert.equal(oddSplit.cgstPaise + oddSplit.sgstPaise, oddSplit.totalTaxPaise);
  assert.equal(oddSplit.totalTaxPaise, 15);

  // Regular + Inclusive: ₹450 @ 5% -> taxable + CGST + SGST === 45000 exact!
  const incl = computeSampleBill({
    menuTotalPaise: 45_000,
    taxRateBps: 500,
    gstRegistrationType: 'REGULAR',
    taxPricingMode: 'INCLUSIVE',
    roundingMode: 'NEAREST_WHOLE',
  });
  assert.equal(incl.taxablePaise + incl.cgstPaise + incl.sgstPaise, 45_000);
  assert.equal(incl.roundOffPaise, 0);
  assert.equal(incl.grandTotalPaise, 45_000);

  // Composition & Unregistered produce Bill of Supply with zero tax breakup
  const comp = computeSampleBill({
    menuTotalPaise: 45_000,
    taxRateBps: 500,
    gstRegistrationType: 'COMPOSITION',
    taxPricingMode: 'INCLUSIVE',
    roundingMode: 'NONE',
  });
  assert.equal(comp.documentTitle, 'BILL OF SUPPLY');
  assert.equal(comp.totalTaxPaise, 0);
  assert.equal(comp.grandTotalPaise, 45_000);

  // Zero/negative totals & 18% inclusive GST remain deterministic
  const neg = computeSampleBill({
    menuTotalPaise: -500,
    taxRateBps: 1800,
    gstRegistrationType: 'REGULAR',
    taxPricingMode: 'EXCLUSIVE',
    roundingMode: 'NEAREST_WHOLE',
  });
  assert.equal(neg.grandTotalPaise, 0);
  const incl18 = computeSampleBill({
    menuTotalPaise: 11_800,
    taxRateBps: 1800,
    gstRegistrationType: 'REGULAR',
    taxPricingMode: 'INCLUSIVE',
    roundingMode: 'NEAREST_WHOLE',
  });
  assert.equal(incl18.taxablePaise, 10_000);
  assert.equal(incl18.cgstPaise, 900);
  assert.equal(incl18.sgstPaise, 900);
  assert.equal(incl18.grandTotalPaise, 11_800);
});

test('toggleMinimumOneItem & dirty-check helpers guard last tender and ignore formatting noise', () => {
  const oneOn = [
    { code: 'DINE_IN', is_enabled: true },
    { code: 'DELIVERY', is_enabled: false },
  ];
  const blocked = toggleMinimumOneItem(oneOn, 'DINE_IN', false);
  assert.equal(blocked.blockedLast, true);
  assert.equal(blocked.items[0]!.is_enabled, true);

  const enabledSecond = toggleMinimumOneItem(oneOn, 'DELIVERY', true);
  assert.equal(enabledSecond.blockedLast, false);
  assert.equal(enabledSecond.items[1]!.is_enabled, true);

  const unblocked = toggleMinimumOneItem(enabledSecond.items, 'DINE_IN', false);
  assert.equal(unblocked.blockedLast, false);
  assert.equal(unblocked.items[0]!.is_enabled, false);

  const base = makeSettings();
  // Whitespace/case-equivalent VPA and kot_prefix are NOT dirty
  assert.equal(
    haveSettingsChanged(
      makeSettings({ kot_prefix: ' kot ', upi_vpa: ' RASAVA@OKHDFCBANK ', receipt_footer: ' Thank you! Visit again. ' }),
      base,
    ),
    false,
  );
  // Real change triggers dirty
  assert.equal(haveSettingsChanged(makeSettings({ kot_daily_reset: false }), base), true);
  assert.equal(haveSettingsChanged(makeSettings({ max_self_discount_bps: 500 }), base), true);
  assert.equal(haveSettingsChanged(null, base), false);
  for (const fieldPatch of [
    { gst_registration_type: 'COMPOSITION' },
    { tax_pricing_mode: 'INCLUSIVE' },
    { rounding_mode: 'NONE' },
    { discount_base: 'POST_TAX' },
    { invoice_number_template: 'POS/{YY}/{SEQ:4}' },
    { kds_warning_minutes: 12 },
    { kds_overdue_minutes: 25 },
    { require_approval_for_cancel: false },
    { require_approval_for_reprint: false },
    { upi_payee_name: 'New Name' },
    { receipt_header: 'Updated header' },
    { print_upi_qr: false },
    { auto_print_kot: false },
    { auto_print_bill: true },
  ] satisfies Array<Partial<OutletSettingsDto>>) {
    assert.equal(haveSettingsChanged(makeSettings(fieldPatch), base), true);
  }

  // Reordered toggle lists with identical enablement stay clean; flipped state is dirty
  assert.equal(
    haveToggleConfigsChanged(
      [
        { code: 'DELIVERY', is_enabled: false },
        { code: 'DINE_IN', is_enabled: true },
      ],
      oneOn,
    ),
    false,
  );
  assert.equal(haveToggleConfigsChanged(enabledSecond.items, oneOn), true);

  assert.equal(formatTokenLabel('PRE_TAX'), 'Pre Tax');
  assert.equal(formatTokenLabel('GST'), 'GST');
  assert.equal(formatTokenLabel('cgst_sgst'), 'CGST SGST');
  assert.equal(formatTokenLabel(''), '—');
});
