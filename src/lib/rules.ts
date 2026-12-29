import { useEffect, useState } from 'react';
import type { RasavaApiClient } from './api.ts';
import type { PlatformRulesResponse, TaxSlabDto } from './types.ts';

export const DEFAULT_GST_STATES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

const DEFAULT_SPLIT = [
  { code: 'CGST', name: 'CGST', share_bps: 5000 },
  { code: 'SGST', name: 'SGST', share_bps: 5000 },
];

export const FALLBACK_RULES: PlatformRulesResponse = {
  version: 0,
  tax_slabs: [
    { code: 'GST_0', label: '0% (Exempt)', rate_bps: 0, cess_bps: 0, components: [], is_default: false, effective_from: null, effective_to: null, sort_order: 1, is_active: true },
    { code: 'GST_5', label: 'GST 5%', rate_bps: 500, cess_bps: 0, components: DEFAULT_SPLIT, is_default: true, effective_from: null, effective_to: null, sort_order: 2, is_active: true },
    { code: 'GST_12', label: 'GST 12%', rate_bps: 1200, cess_bps: 0, components: DEFAULT_SPLIT, is_default: false, effective_from: null, effective_to: null, sort_order: 3, is_active: true },
    { code: 'GST_18', label: 'GST 18%', rate_bps: 1800, cess_bps: 0, components: DEFAULT_SPLIT, is_default: false, effective_from: null, effective_to: null, sort_order: 4, is_active: true },
    { code: 'GST_28', label: 'GST 28%', rate_bps: 2800, cess_bps: 0, components: DEFAULT_SPLIT, is_default: false, effective_from: null, effective_to: null, sort_order: 5, is_active: true },
  ],
  rules: {
    'tax.default_sac_code': '996331',
    'tax.gst_states': DEFAULT_GST_STATES,
    'billing.rounding_modes': [
      { code: 'NEAREST_WHOLE', label: 'Nearest ₹1 (Recommended)', short_label: 'Nearest ₹1', step_minor: 100 },
      { code: 'NONE', label: 'Exact paise (No rounding)', short_label: 'Exact paise', step_minor: 0 },
    ],
    'billing.invoice_rule46_max_length': 16,
    'billing.invoice_template_max_length': 24,
    'kds.limits': { warning_min: 1, warning_max: 240, overdue_min: 1, overdue_max: 360 },
  },
};

let cachedRules: PlatformRulesResponse | null = null;
let inflight: Promise<PlatformRulesResponse> | null = null;

export function formatSlabLabel(slab: TaxSlabDto): string {
  const pct = slab.rate_bps / 100;
  if (slab.rate_bps === 0 || slab.components.length === 0) {
    return `${pct}% (${slab.label.includes('Exempt') ? 'Exempt' : slab.label})`;
  }
  const parts = slab.components.map((c) => {
    const cPct = Number(((slab.rate_bps * c.share_bps) / 10_000 / 100).toFixed(2));
    return `${cPct}% ${c.name}`;
  });
  return `${pct}% (${parts.join(' + ')})`;
}

export function usePlatformRules(api: RasavaApiClient) {
  const [data, setData] = useState<PlatformRulesResponse>(cachedRules ?? FALLBACK_RULES);

  useEffect(() => {
    let active = true;
    if (cachedRules) {
      setData(cachedRules);
    }
    if (!inflight) {
      inflight = api
        .request<PlatformRulesResponse>('/api/v1/config/rules')
        .then((res) => {
          cachedRules = res;
          return res;
        })
        .catch(() => cachedRules ?? FALLBACK_RULES)
        .finally(() => {
          inflight = null;
        });
    }
    void inflight.then((res) => {
      if (active) setData(res);
    });
    return () => {
      active = false;
    };
  }, [api]);

  const defaultSacCode =
    typeof data.rules['tax.default_sac_code'] === 'string'
      ? data.rules['tax.default_sac_code']
      : '996331';

  const gstStates =
    data.rules['tax.gst_states'] && typeof data.rules['tax.gst_states'] === 'object'
      ? (data.rules['tax.gst_states'] as Record<string, string>)
      : DEFAULT_GST_STATES;

  return {
    version: data.version,
    taxSlabs: data.tax_slabs,
    rules: data.rules,
    defaultSacCode,
    gstStates,
  };
}
