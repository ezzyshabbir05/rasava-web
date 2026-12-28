import type {
  OutletChannelConfigDto,
  OutletDto,
  OutletPaymentMethodConfigDto,
  OutletSettingsDto,
} from '@/lib/index';

export type GstRegistrationType = 'UNREGISTERED' | 'REGULAR' | 'COMPOSITION';
export type TaxPricingMode = 'EXCLUSIVE' | 'INCLUSIVE';
export type RoundingMode = 'NEAREST_WHOLE' | 'NEAREST_HALF' | 'NONE';

export const GST_REGISTRATION_OPTIONS: Array<{
  value: GstRegistrationType;
  label: string;
  shortLabel: string;
  documentTitle: string;
  description: string;
}> = [
  {
    value: 'REGULAR',
    label: 'Regular GST (Tax Invoice)',
    shortLabel: 'Regular GST',
    documentTitle: 'TAX INVOICE',
    description: 'Charges item GST (CGST + SGST) and issues GST Rule 46 tax invoices.',
  },
  {
    value: 'COMPOSITION',
    label: 'Composition Scheme (Bill of Supply)',
    shortLabel: 'Composition',
    documentTitle: 'BILL OF SUPPLY',
    description: 'Pays fixed turnover tax; cannot collect GST separately from guests.',
  },
  {
    value: 'UNREGISTERED',
    label: 'Unregistered (Bill of Supply)',
    shortLabel: 'Unregistered',
    documentTitle: 'BILL OF SUPPLY',
    description: 'No GST collected or broken out on guest bills.',
  },
];

export const TAX_PRICING_OPTIONS: Array<{
  value: TaxPricingMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: 'EXCLUSIVE',
    label: 'Tax Exclusive (GST added on bill)',
    shortLabel: 'Exclusive',
    description: 'Menu prices are pre-tax; GST is added at checkout.',
  },
  {
    value: 'INCLUSIVE',
    label: 'Tax Inclusive (GST inside price)',
    shortLabel: 'Inclusive',
    description: 'Displayed menu prices already include GST; tax is back-calculated.',
  },
];

export const ROUNDING_MODE_OPTIONS: Array<{
  value: RoundingMode;
  label: string;
  shortLabel: string;
}> = [
  { value: 'NEAREST_WHOLE', label: 'Nearest ₹1 (Recommended)', shortLabel: 'Nearest ₹1' },
  { value: 'NEAREST_HALF', label: 'Nearest ₹0.50', shortLabel: 'Nearest ₹0.50' },
  { value: 'NONE', label: 'Exact paise (No rounding)', shortLabel: 'Exact paise' },
];

export const INVOICE_TEMPLATE_PRESETS: Array<{ label: string; template: string }> = [
  { label: 'Standard GST FY', template: 'INV/{FY}/{SEQ:5}' },
  { label: 'Compact FY', template: 'INV/{YY}/{SEQ:5}' },
  { label: 'Monthly Seq', template: 'RS-{YY}{MM}-{SEQ:4}' },
  { label: 'Outlet Code', template: '{CODE}/{FY}/{SEQ:4}' },
];

export const KOT_PREFIX_REGEX = /^[A-Z0-9/_-]+$/;
export const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const MAX_INVOICE_RULE46_LENGTH = 16;
export const MAX_KOT_PREFIX_LENGTH = 12;
export const MAX_RECEIPT_LINE_LENGTH = 200;
export const MAX_UPI_PAYEE_NAME_LENGTH = 99;
export const KDS_WARNING_MAX_MINUTES = 240;
export const KDS_OVERDUE_MAX_MINUTES = 360;

export interface NormalizedSettingsResult {
  settings: OutletSettingsDto;
}

/**
 * Safely normalizes nullable or out-of-range settings fields received from the API
 * into clean controlled form state.
 */
export function normalizeLoadedSettings(raw: OutletSettingsDto): OutletSettingsDto {
  const warn = Number.isFinite(raw.kds_warning_minutes)
    ? Math.max(1, Math.min(KDS_WARNING_MAX_MINUTES, Math.round(raw.kds_warning_minutes)))
    : 10;
  const overdueRaw = Number.isFinite(raw.kds_overdue_minutes)
    ? Math.max(2, Math.min(KDS_OVERDUE_MAX_MINUTES, Math.round(raw.kds_overdue_minutes)))
    : 20;
  const overdue = Math.max(warn + 1, overdueRaw);
  const maxDiscountBps = Number.isFinite(raw.max_self_discount_bps)
    ? Math.max(0, Math.min(10_000, Math.round(raw.max_self_discount_bps)))
    : 0;

  return {
    ...raw,
    gst_registration_type: (raw.gst_registration_type || 'REGULAR').trim().toUpperCase(),
    tax_pricing_mode: (raw.tax_pricing_mode || 'EXCLUSIVE').trim().toUpperCase(),
    rounding_mode: (raw.rounding_mode || 'NEAREST_WHOLE').trim().toUpperCase(),
    discount_base: raw.discount_base || 'PRE_TAX',
    invoice_number_template: (raw.invoice_number_template ?? '').trim(),
    kot_prefix: (raw.kot_prefix ?? 'KOT').trim().toUpperCase() || 'KOT',
    kot_daily_reset: Boolean(raw.kot_daily_reset),
    kds_warning_minutes: warn,
    kds_overdue_minutes: overdue,
    require_approval_for_cancel: Boolean(raw.require_approval_for_cancel),
    require_approval_for_reprint: Boolean(raw.require_approval_for_reprint),
    max_self_discount_bps: maxDiscountBps,
    upi_vpa: raw.upi_vpa?.trim() ? raw.upi_vpa.trim() : null,
    upi_payee_name: raw.upi_payee_name?.trim() ? raw.upi_payee_name.trim() : null,
    receipt_header: raw.receipt_header ?? '',
    receipt_footer: raw.receipt_footer ?? '',
    print_upi_qr: Boolean(raw.print_upi_qr),
    auto_print_kot: Boolean(raw.auto_print_kot),
    auto_print_bill: Boolean(raw.auto_print_bill),
  };
}

/**
 * Computes the Indian financial year short label (e.g. `26-27`) using IST date and
 * outlet fiscal start month (defaults to April = 4).
 */
export function getFinancialYearCode(date: Date = new Date(), fiscalStartMonth = 4): string {
  const ist = new Date(date.getTime() + 5.5 * 3600_000);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const startMonth = Math.min(12, Math.max(1, Math.floor(fiscalStartMonth) || 4));
  if (startMonth === 1) {
    return String(year);
  }
  const fyStartYear = month >= startMonth ? year : year - 1;
  const a = String(fyStartYear).slice(-2);
  const b = String(fyStartYear + 1).slice(-2);
  return `${a}-${b}`;
}

/**
 * Expands an invoice number template using sample sequence `1` and returns the
 * rendered example string plus token validation diagnostics.
 */
export function evaluateInvoiceTemplate(
  templateRaw: string,
  options?: {
    outletCode?: string;
    fiscalStartMonth?: number;
    sampleSeq?: number;
    now?: Date;
  },
): {
  error: string | null;
  warning: string | null;
  preview: string;
  length: number;
} {
  const template = templateRaw.trim();
  if (!template) {
    return {
      error: 'Invoice number template is required.',
      warning: null,
      preview: '',
      length: 0,
    };
  }
  if (/\s/.test(template)) {
    return {
      error: 'Invoice template cannot contain spaces.',
      warning: null,
      preview: '',
      length: 0,
    };
  }

  // Validate balanced braces first so nested or dangling `{` / `}` fails fast.
  let depth = 0;
  for (const ch of template) {
    if (ch === '{') {
      depth += 1;
      if (depth > 1) {
        return {
          error: 'Nested placeholder braces are not allowed.',
          warning: null,
          preview: '',
          length: 0,
        };
      }
    } else if (ch === '}') {
      depth -= 1;
      if (depth < 0) {
        return {
          error: 'Unmatched closing brace "}" in invoice template.',
          warning: null,
          preview: '',
          length: 0,
        };
      }
    }
  }
  if (depth !== 0) {
    return {
      error: 'Unclosed placeholder brace "{" in invoice template.',
      warning: null,
      preview: '',
      length: 0,
    };
  }

  const now = options?.now ?? new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const fullYear = String(ist.getUTCFullYear());
  const shortYear = fullYear.slice(-2);
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const fy = getFinancialYearCode(now, options?.fiscalStartMonth ?? 4);
  const cleanCode = (options?.outletCode || 'OUT1').trim().toUpperCase();
  const seqNum = Math.max(1, Math.floor(options?.sampleSeq ?? 1));

  let hasSeqToken = false;
  let tokenError: string | null = null;

  const preview = template.replace(/\{([^}]*)\}/g, (_match, rawToken: string) => {
    if (tokenError) return '';
    const token = rawToken.trim();
    if (token === 'FY') return fy;
    if (token === 'YYYY') return fullYear;
    if (token === 'YY') return shortYear;
    if (token === 'MM') return month;
    if (token === 'CODE') return cleanCode;
    if (token === 'SEQ') {
      hasSeqToken = true;
      return String(seqNum).padStart(5, '0');
    }
    const seqSized = /^SEQ:(\d+)$/.exec(token);
    if (seqSized) {
      const width = Number.parseInt(seqSized[1]!, 10);
      if (width < 1 || width > 10) {
        tokenError = 'Sequence padding in {SEQ:N} must be between 1 and 10.';
        return '';
      }
      hasSeqToken = true;
      return String(seqNum).padStart(width, '0');
    }
    tokenError = `Unknown placeholder "{${token}}". Supported: {FY}, {YYYY}, {YY}, {MM}, {CODE}, {SEQ}, {SEQ:N}.`;
    return '';
  });

  if (tokenError) {
    return { error: tokenError, warning: null, preview: '', length: 0 };
  }
  if (!hasSeqToken) {
    return {
      error: 'Invoice template must include {SEQ} or {SEQ:N} so every bill gets a unique number.',
      warning: null,
      preview,
      length: preview.length,
    };
  }
  if (!/^[A-Za-z0-9/-]+$/.test(preview)) {
    return {
      error: 'Invoice numbers may only output letters, numbers, "/" and "-" (GST Rule 46).',
      warning: null,
      preview,
      length: preview.length,
    };
  }

  const warning =
    preview.length > MAX_INVOICE_RULE46_LENGTH
      ? `Sample "${preview}" is ${preview.length} chars — GST Rule 46 requires invoice numbers to stay within ${MAX_INVOICE_RULE46_LENGTH} characters.`
      : null;

  return {
    error: null,
    warning,
    preview,
    length: preview.length,
  };
}

/**
 * Validates KOT prefix, daily reset policy context, and KDS warning/overdue minute thresholds.
 */
export function validateKotAndKds(input: {
  kotPrefix: string;
  kdsWarningMinutes: number;
  kdsOverdueMinutes: number;
  maxSelfDiscountPct: number;
}): {
  error: string | null;
  kotPrefix: string;
  kdsWarningMinutes: number;
  kdsOverdueMinutes: number;
  maxSelfDiscountBps: number;
} {
  const kotPrefix = input.kotPrefix.trim().toUpperCase();
  if (!kotPrefix) {
    return {
      error: 'KOT prefix is required.',
      kotPrefix: '',
      kdsWarningMinutes: 10,
      kdsOverdueMinutes: 20,
      maxSelfDiscountBps: 0,
    };
  }
  if (kotPrefix.length > MAX_KOT_PREFIX_LENGTH || !KOT_PREFIX_REGEX.test(kotPrefix)) {
    return {
      error: `KOT prefix must be 1–${MAX_KOT_PREFIX_LENGTH} chars using letters, numbers, "/", "-" or "_".`,
      kotPrefix,
      kdsWarningMinutes: 10,
      kdsOverdueMinutes: 20,
      maxSelfDiscountBps: 0,
    };
  }

  const warn = Number(input.kdsWarningMinutes);
  const overdue = Number(input.kdsOverdueMinutes);
  if (!Number.isInteger(warn) || warn < 1 || warn > KDS_WARNING_MAX_MINUTES) {
    return {
      error: `KDS warning threshold must be a whole number from 1 to ${KDS_WARNING_MAX_MINUTES} minutes.`,
      kotPrefix,
      kdsWarningMinutes: warn,
      kdsOverdueMinutes: overdue,
      maxSelfDiscountBps: 0,
    };
  }
  if (!Number.isInteger(overdue) || overdue < 2 || overdue > KDS_OVERDUE_MAX_MINUTES) {
    return {
      error: `KDS overdue threshold must be a whole number from 2 to ${KDS_OVERDUE_MAX_MINUTES} minutes.`,
      kotPrefix,
      kdsWarningMinutes: warn,
      kdsOverdueMinutes: overdue,
      maxSelfDiscountBps: 0,
    };
  }
  if (overdue <= warn) {
    return {
      error: 'KDS overdue minutes must be strictly greater than warning minutes.',
      kotPrefix,
      kdsWarningMinutes: warn,
      kdsOverdueMinutes: overdue,
      maxSelfDiscountBps: 0,
    };
  }

  const pct = Number(input.maxSelfDiscountPct);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return {
      error: 'Cashier self-discount cap must be between 0% and 100%.',
      kotPrefix,
      kdsWarningMinutes: warn,
      kdsOverdueMinutes: overdue,
      maxSelfDiscountBps: 0,
    };
  }

  return {
    error: null,
    kotPrefix,
    kdsWarningMinutes: warn,
    kdsOverdueMinutes: overdue,
    maxSelfDiscountBps: Math.round(pct * 100),
  };
}

/**
 * Validates receipt header/footer text lengths and dynamic UPI QR configuration.
 */
export function validateUpiAndReceipt(input: {
  printUpiQr: boolean;
  upiVpa: string;
  upiPayeeName: string;
  receiptHeader: string;
  receiptFooter: string;
}): {
  error: string | null;
  upiVpa: string | null;
  upiPayeeName: string | null;
  receiptHeader: string;
  receiptFooter: string;
} {
  const vpa = input.upiVpa.trim().toLowerCase();
  const payee = input.upiPayeeName.trim();
  const header = input.receiptHeader.trim();
  const footer = input.receiptFooter.trim();

  if (input.printUpiQr && !vpa) {
    return {
      error: 'Enter a UPI ID (VPA) before enabling UPI QR printing on bills.',
      upiVpa: null,
      upiPayeeName: payee || null,
      receiptHeader: header,
      receiptFooter: footer,
    };
  }
  if (vpa && !UPI_VPA_REGEX.test(vpa)) {
    return {
      error: 'Enter a valid UPI ID (for example: rasava@okhdfcbank).',
      upiVpa: vpa,
      upiPayeeName: payee || null,
      receiptHeader: header,
      receiptFooter: footer,
    };
  }
  if (payee.length > MAX_UPI_PAYEE_NAME_LENGTH) {
    return {
      error: `UPI payee name cannot exceed ${MAX_UPI_PAYEE_NAME_LENGTH} characters.`,
      upiVpa: vpa || null,
      upiPayeeName: payee,
      receiptHeader: header,
      receiptFooter: footer,
    };
  }
  if (header.length > MAX_RECEIPT_LINE_LENGTH) {
    return {
      error: `Receipt header cannot exceed ${MAX_RECEIPT_LINE_LENGTH} characters.`,
      upiVpa: vpa || null,
      upiPayeeName: payee || null,
      receiptHeader: header,
      receiptFooter: footer,
    };
  }
  if (footer.length > MAX_RECEIPT_LINE_LENGTH) {
    return {
      error: `Receipt footer cannot exceed ${MAX_RECEIPT_LINE_LENGTH} characters.`,
      upiVpa: vpa || null,
      upiPayeeName: payee || null,
      receiptHeader: header,
      receiptFooter: footer,
    };
  }

  return {
    error: null,
    upiVpa: vpa || null,
    upiPayeeName: payee || null,
    receiptHeader: header,
    receiptFooter: footer,
  };
}

/**
 * Validates and builds the complete normalized `OutletSettingsDto` payload for `PUT /settings`.
 */
export function validateAndPrepareSettingsSave(
  draft: OutletSettingsDto,
  options?: {
    outletCode?: string;
    fiscalStartMonth?: number;
    maxSelfDiscountPctInput?: number;
  },
): {
  error: string | null;
  fieldTab: 'gst' | 'operations' | 'receipts' | null;
  warning: string | null;
  payload?: OutletSettingsDto;
} {
  const invoiceEval = evaluateInvoiceTemplate(draft.invoice_number_template, {
    outletCode: options?.outletCode,
    fiscalStartMonth: options?.fiscalStartMonth,
  });
  if (invoiceEval.error) {
    return {
      error: invoiceEval.error,
      fieldTab: 'gst',
      warning: null,
    };
  }

  const maxPct =
    options?.maxSelfDiscountPctInput !== undefined
      ? options.maxSelfDiscountPctInput
      : draft.max_self_discount_bps / 100;

  const opsEval = validateKotAndKds({
    kotPrefix: draft.kot_prefix,
    kdsWarningMinutes: draft.kds_warning_minutes,
    kdsOverdueMinutes: draft.kds_overdue_minutes,
    maxSelfDiscountPct: maxPct,
  });
  if (opsEval.error) {
    return {
      error: opsEval.error,
      fieldTab: 'operations',
      warning: invoiceEval.warning,
    };
  }

  const receiptEval = validateUpiAndReceipt({
    printUpiQr: draft.print_upi_qr,
    upiVpa: draft.upi_vpa ?? '',
    upiPayeeName: draft.upi_payee_name ?? '',
    receiptHeader: draft.receipt_header,
    receiptFooter: draft.receipt_footer,
  });
  if (receiptEval.error) {
    return {
      error: receiptEval.error,
      fieldTab: 'receipts',
      warning: invoiceEval.warning,
    };
  }

  return {
    error: null,
    fieldTab: null,
    warning: invoiceEval.warning,
    payload: {
      ...draft,
      invoice_number_template: draft.invoice_number_template.trim(),
      kot_prefix: opsEval.kotPrefix,
      kds_warning_minutes: opsEval.kdsWarningMinutes,
      kds_overdue_minutes: opsEval.kdsOverdueMinutes,
      max_self_discount_bps: opsEval.maxSelfDiscountBps,
      upi_vpa: receiptEval.upiVpa,
      upi_payee_name: receiptEval.upiPayeeName,
      receipt_header: receiptEval.receiptHeader,
      receipt_footer: receiptEval.receiptFooter,
    },
  };
}

/**
 * Generates GST & cross-setting compliance advisories for the current outlet + settings state.
 */
export function collectComplianceAdvisories(input: {
  outlet: Pick<OutletDto, 'gstin' | 'gst_state_code' | 'outlet_type'>;
  settings: Pick<
    OutletSettingsDto,
    'gst_registration_type' | 'tax_pricing_mode' | 'print_upi_qr' | 'upi_vpa'
  >;
  channels?: readonly Pick<OutletChannelConfigDto, 'code' | 'is_enabled'>[];
  paymentMethods?: readonly Pick<OutletPaymentMethodConfigDto, 'code' | 'is_enabled'>[];
}): Array<{ id: string; severity: 'warning' | 'info'; title: string; detail: string }> {
  const notes: Array<{ id: string; severity: 'warning' | 'info'; title: string; detail: string }> =
    [];
  const regType = input.settings.gst_registration_type;
  const gstin = input.outlet.gstin?.trim().toUpperCase() ?? '';

  if ((regType === 'REGULAR' || regType === 'COMPOSITION') && !gstin) {
    notes.push({
      id: 'missing-gstin',
      severity: 'warning',
      title: 'GSTIN missing on Outlet Profile',
      detail: `${regType === 'REGULAR' ? 'Regular GST Tax Invoices' : 'Composition Bills of Supply'} should display your 15-character GSTIN.`,
    });
  } else if (gstin) {
    if (!GSTIN_REGEX.test(gstin)) {
      notes.push({
        id: 'invalid-gstin',
        severity: 'warning',
        title: 'Check Outlet GSTIN format',
        detail: `Configured GSTIN "${gstin}" does not match the standard 15-character GSTIN pattern.`,
      });
    } else if (
      input.outlet.gst_state_code &&
      gstin.slice(0, 2) !== input.outlet.gst_state_code.trim()
    ) {
      notes.push({
        id: 'state-code-mismatch',
        severity: 'warning',
        title: 'GSTIN state prefix differs from outlet state code',
        detail: `GSTIN starts with ${gstin.slice(0, 2)}, while outlet GST state code is ${input.outlet.gst_state_code}.`,
      });
    }
  }

  if (regType === 'COMPOSITION' && input.settings.tax_pricing_mode === 'EXCLUSIVE') {
    notes.push({
      id: 'composition-exclusive',
      severity: 'warning',
      title: 'Composition scheme usually uses Tax Inclusive pricing',
      detail:
        'Composition taxpayers cannot add GST separately on customer bills. Consider switching Menu Tax Pricing to Inclusive.',
    });
  }

  if (input.paymentMethods && input.paymentMethods.length > 0) {
    const upiMethod = input.paymentMethods.find((m) => m.code.toUpperCase() === 'UPI');
    if (input.settings.print_upi_qr && upiMethod && !upiMethod.is_enabled) {
      notes.push({
        id: 'upi-qr-tender-disabled',
        severity: 'warning',
        title: 'UPI tender is disabled while UPI QR printing is ON',
        detail:
          'Guests will see a UPI QR code on printed bills even though UPI settlement is turned off in Payment Methods.',
      });
    }
  }

  if (input.channels && input.channels.length > 0) {
    const dineIn = input.channels.find((c) => c.code === 'DINE_IN');
    if (input.outlet.outlet_type === 'CLOUD_KITCHEN' && dineIn?.is_enabled) {
      notes.push({
        id: 'cloud-kitchen-dine-in',
        severity: 'info',
        title: 'Dine-In channel enabled on a Cloud Kitchen',
        detail:
          'Cloud Kitchen outlets typically operate with Takeaway and Delivery only unless walk-in counter orders are accepted.',
      });
    }
  }

  return notes;
}

/**
 * Rounds a monetary amount in paise according to the outlet's configured rounding mode.
 */
export function roundAmountPaise(
  amountPaise: number,
  roundingMode: string,
): { roundedPaise: number; roundOffPaise: number } {
  const safeAmount = Math.round(amountPaise);
  if (roundingMode === 'NEAREST_WHOLE') {
    const roundedPaise = Math.round(safeAmount / 100) * 100;
    return { roundedPaise, roundOffPaise: roundedPaise - safeAmount };
  }
  if (roundingMode === 'NEAREST_HALF') {
    const roundedPaise = Math.round(safeAmount / 50) * 50;
    return { roundedPaise, roundOffPaise: roundedPaise - safeAmount };
  }
  return { roundedPaise: safeAmount, roundOffPaise: 0 };
}

/**
 * Calculates a deterministic sample GST bill breakdown in paise (no float drift)
 * for previewing Regular/Composition/Unregistered + Exclusive/Inclusive + Rounding rules.
 */
export function computeSampleBill(input: {
  menuTotalPaise: number;
  taxRateBps: number;
  gstRegistrationType: string;
  taxPricingMode: string;
  roundingMode: string;
}): {
  documentTitle: 'TAX INVOICE' | 'BILL OF SUPPLY';
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalTaxPaise: number;
  rawTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
} {
  const menuPaise = Math.max(0, Math.round(input.menuTotalPaise));
  const rateBps = Math.max(0, Math.round(input.taxRateBps));
  const isRegular = input.gstRegistrationType === 'REGULAR';
  const documentTitle: 'TAX INVOICE' | 'BILL OF SUPPLY' = isRegular
    ? 'TAX INVOICE'
    : 'BILL OF SUPPLY';

  let taxablePaise = menuPaise;
  let totalTaxPaise = 0;
  let rawTotalPaise = menuPaise;

  if (isRegular && rateBps > 0) {
    if (input.taxPricingMode === 'INCLUSIVE') {
      taxablePaise = Math.round((menuPaise * 10_000) / (10_000 + rateBps));
      totalTaxPaise = menuPaise - taxablePaise;
      rawTotalPaise = menuPaise;
    } else {
      taxablePaise = menuPaise;
      totalTaxPaise = Math.round((menuPaise * rateBps) / 10_000);
      rawTotalPaise = taxablePaise + totalTaxPaise;
    }
  }

  const cgstPaise = Math.floor(totalTaxPaise / 2);
  const sgstPaise = totalTaxPaise - cgstPaise;
  const { roundedPaise, roundOffPaise } = roundAmountPaise(rawTotalPaise, input.roundingMode);

  return {
    documentTitle,
    taxablePaise,
    cgstPaise,
    sgstPaise,
    totalTaxPaise,
    rawTotalPaise,
    roundOffPaise,
    grandTotalPaise: roundedPaise,
  };
}

/**
 * Formats a dynamic NPCI UPI deep link URI for previewing bill QR payloads.
 */
export function buildUpiUri(input: {
  vpa: string | null | undefined;
  payeeName: string | null | undefined;
  amountPaise: number;
  invoiceNumber?: string;
}): string | null {
  const cleanVpa = input.vpa?.trim().toLowerCase() ?? '';
  if (!cleanVpa || !UPI_VPA_REGEX.test(cleanVpa)) return null;
  const params = new URLSearchParams();
  params.set('pa', cleanVpa);
  if (input.payeeName?.trim()) {
    params.set('pn', input.payeeName.trim());
  }
  if (input.invoiceNumber?.trim()) {
    params.set('tr', input.invoiceNumber.trim());
  }
  params.set('am', (Math.max(0, Math.round(input.amountPaise)) / 100).toFixed(2));
  params.set('cu', 'INR');
  return `upi://pay?${params.toString()}`;
}

/**
 * Safely toggles an item in a boolean-enabled config list (channels or payment methods),
 * blocking deactivation of the final remaining enabled entry.
 */
export function toggleMinimumOneItem<T extends { code: string; is_enabled: boolean }>(
  list: readonly T[],
  code: string,
  nextEnabled: boolean,
): { items: T[]; blockedLast: boolean } {
  const current = list.find((x) => x.code === code);
  if (!current) return { items: [...list], blockedLast: false };
  const enabledCount = list.filter((x) => x.is_enabled).length;
  if (!nextEnabled && current.is_enabled && enabledCount <= 1) {
    return { items: [...list], blockedLast: true };
  }
  return {
    blockedLast: false,
    items: list.map((item) =>
      item.code === code ? { ...item, is_enabled: nextEnabled } : item,
    ),
  };
}

/**
 * Checks whether the current edited settings differ meaningfully from the last synced snapshot.
 */
export function haveSettingsChanged(
  draft: OutletSettingsDto | null,
  saved: OutletSettingsDto | null,
): boolean {
  if (!draft || !saved) return false;
  return (
    draft.gst_registration_type !== saved.gst_registration_type ||
    draft.tax_pricing_mode !== saved.tax_pricing_mode ||
    draft.rounding_mode !== saved.rounding_mode ||
    draft.discount_base !== saved.discount_base ||
    draft.invoice_number_template.trim() !== saved.invoice_number_template.trim() ||
    draft.kot_prefix.trim().toUpperCase() !== saved.kot_prefix.trim().toUpperCase() ||
    draft.kot_daily_reset !== saved.kot_daily_reset ||
    draft.kds_warning_minutes !== saved.kds_warning_minutes ||
    draft.kds_overdue_minutes !== saved.kds_overdue_minutes ||
    draft.require_approval_for_cancel !== saved.require_approval_for_cancel ||
    draft.require_approval_for_reprint !== saved.require_approval_for_reprint ||
    draft.max_self_discount_bps !== saved.max_self_discount_bps ||
    (draft.upi_vpa?.trim().toLowerCase() ?? '') !==
      (saved.upi_vpa?.trim().toLowerCase() ?? '') ||
    (draft.upi_payee_name?.trim() ?? '') !== (saved.upi_payee_name?.trim() ?? '') ||
    draft.receipt_header.trim() !== saved.receipt_header.trim() ||
    draft.receipt_footer.trim() !== saved.receipt_footer.trim() ||
    draft.print_upi_qr !== saved.print_upi_qr ||
    draft.auto_print_kot !== saved.auto_print_kot ||
    draft.auto_print_bill !== saved.auto_print_bill
  );
}

/**
 * Checks whether an ordered config list (channels or payment methods) has changed enablement states.
 */
export function haveToggleConfigsChanged<T extends { code: string; is_enabled: boolean }>(
  draft: readonly T[],
  saved: readonly T[],
): boolean {
  if (draft.length !== saved.length) return true;
  const savedByCode = new Map(saved.map((item) => [item.code, item.is_enabled]));
  return draft.some((item) => savedByCode.get(item.code) !== item.is_enabled);
}

const UPPERCASE_TOKENS = new Set([
  'GST',
  'CGST',
  'SGST',
  'IGST',
  'UPI',
  'QR',
  'KOT',
  'KDS',
  'POS',
  'SAC',
  'HSN',
  'B2B',
  'B2C',
  'FY',
]);

/**
 * Formats an uppercase snake_case backend token (e.g. `PRE_TAX`, `GST`) into
 * readable label text while preserving standard acronyms.
 */
export function formatTokenLabel(token: string): string {
  if (!token) return '—';
  return token
    .trim()
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => {
      const upper = part.toUpperCase();
      return UPPERCASE_TOKENS.has(upper) ? upper : upper.charAt(0) + part.slice(1);
    })
    .join(' ');
}

/**
 * Parses an unsigned whole integer string strictly (rejects decimals, signs, and trailing text).
 */
export function parseStrictPositiveInt(raw: string): number | null {
  const clean = raw.trim();
  if (!/^\d+$/.test(clean)) return null;
  const val = Number.parseInt(clean, 10);
  return Number.isSafeInteger(val) ? val : null;
}

/**
 * Parses a percentage string with up to 2 decimal places (`0`–`100`) strictly.
 */
export function parseStrictPercent(raw: string): number | null {
  const clean = raw.trim();
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(clean)) return null;
  const val = Number(clean);
  if (!Number.isFinite(val) || val < 0 || val > 100) return null;
  return val;
}
