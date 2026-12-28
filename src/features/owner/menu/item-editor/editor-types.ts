import type { CatalogBundleDto } from '../../../../lib/index.ts';

export type SelectionRule = 'opt_multi' | 'opt_single' | 'req_single' | 'req_multi';

export const SELECTION_RULE_OPTIONS: Array<{ value: SelectionRule; label: string }> = [
  { value: 'opt_multi', label: 'Optional · Multiple' },
  { value: 'opt_single', label: 'Optional · Pick 1' },
  { value: 'req_single', label: 'Required · Pick 1' },
  { value: 'req_multi', label: 'Required · Multiple' },
];

export function ruleFromMinMax(minSelect: number, maxSelect: number): SelectionRule {
  if (minSelect > 0 && maxSelect === 1) return 'req_single';
  if (minSelect > 0) return 'req_multi';
  if (maxSelect === 1) return 'opt_single';
  return 'opt_multi';
}

export function minMaxFromRule(rule: SelectionRule): { min_select: number; max_select: number } {
  switch (rule) {
    case 'req_single':
      return { min_select: 1, max_select: 1 };
    case 'req_multi':
      return { min_select: 1, max_select: 0 };
    case 'opt_single':
      return { min_select: 0, max_select: 1 };
    default:
      return { min_select: 0, max_select: 0 };
  }
}

export interface EditableAddonItem {
  id?: string;
  name: string;
  dietary_type: 'VEG' | 'NON_VEG' | 'EGG';
  price_rupees: number;
  is_default: boolean;
  is_available: boolean;
  is_active: boolean;
}

export interface EditableAddonGroup {
  id?: string;
  name: string;
  rule: SelectionRule;
  is_active: boolean;
  items: EditableAddonItem[];
}

export interface EditableVariation {
  id?: string;
  name: string;
  short_code: string;
  price_rupees: number;
  is_default: boolean;
  is_available: boolean;
  addon_groups: EditableAddonGroup[];
}

export interface EditableComboItem {
  menu_item_id: string;
  menu_item_variation_id: string;
  price_delta_rupees: number;
  is_default: boolean;
}

export interface EditableComboGroup {
  name: string;
  min_select: number;
  max_select: number;
  items: EditableComboItem[];
}

export function bundleToEditableAddonGroups(
  bundle: CatalogBundleDto,
  itemId: string,
  variationId: string | null = null,
): EditableAddonGroup[] {
  return bundle.addon_groups
    .filter(
      (g) =>
        g.menu_item_id === itemId &&
        (variationId ? g.menu_item_variation_id === variationId : !g.menu_item_variation_id),
    )
    .sort((a, b) => a.display_order - b.display_order)
    .map((g) => ({
      id: g.id,
      name: g.name,
      rule: ruleFromMinMax(g.min_select, g.max_select),
      is_active: g.is_active,
      items: bundle.addon_items
        .filter((ai) => ai.addon_group_id === g.id)
        .sort((a, b) => a.display_order - b.display_order)
        .map((ai) => ({
          id: ai.id,
          name: ai.name,
          dietary_type: ai.dietary_type,
          price_rupees: ai.price_minor / 100,
          is_default: ai.is_default,
          is_available: ai.is_available,
          is_active: ai.is_active,
        })),
    }));
}

export function validateEditableAddonGroup(g: EditableAddonGroup): string | null {
  const name = g.name.trim();
  if (name.length < 2) return 'Group name must be at least 2 characters.';
  if (!g.is_active) return null;

  const { min_select } = minMaxFromRule(g.rule);
  const seen = new Set<string>();
  let activeCount = 0;
  let availableCount = 0;

  for (const it of g.items) {
    const iname = it.name.trim();
    if (!iname || !it.is_active) continue;
    const key = iname.toLowerCase();
    if (seen.has(key)) return `Duplicate option "${iname}" in "${name}".`;
    seen.add(key);
    activeCount += 1;
    if (it.is_available) availableCount += 1;
  }

  if (min_select > 0 && activeCount === 0) {
    return `"${name}" is required — add at least 1 option.`;
  }
  if (min_select > 0 && availableCount < min_select) {
    return `"${name}" is required — mark at least 1 option in stock.`;
  }
  return null;
}

export function toApiAddonGroups(groups: EditableAddonGroup[]) {
  return groups
    .filter((g) => g.name.trim().length > 0)
    .map((g, gi) => {
      const { min_select, max_select } = minMaxFromRule(g.rule);
      return {
        id: g.id,
        name: g.name.trim(),
        min_select,
        max_select,
        allow_multiple_per_option: false,
        max_quantity_per_option: 1,
        display_order: gi + 1,
        is_active: g.is_active,
        items: g.items
          .filter((it) => it.name.trim().length > 0)
          .map((it, ii) => ({
            id: it.id,
            name: it.name.trim(),
            dietary_type: it.dietary_type,
            price_minor: Math.max(0, Math.round((Number(it.price_rupees) || 0) * 100)),
            is_default: it.is_default,
            is_available: it.is_available,
            is_active: it.is_active,
            display_order: ii + 1,
          })),
      };
    });
}

export function shiftVarOverrideMapOnRemove(prev: Record<string, string>, removedIdx: number): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(prev)) {
    if (!k.startsWith('varIdx:')) {
      next[k] = v;
      continue;
    }
    const rest = k.slice('varIdx:'.length);
    const sep = rest.indexOf(':');
    if (sep === -1) continue;
    const idx = Number(rest.slice(0, sep));
    const scope = rest.slice(sep + 1);
    if (!Number.isInteger(idx) || idx === removedIdx) continue;
    const newIdx = idx > removedIdx ? idx - 1 : idx;
    next[`varIdx:${newIdx}:${scope}`] = v;
  }
  return next;
}

export function cloneEditableAddonGroups(groups: EditableAddonGroup[]): EditableAddonGroup[] {
  return groups.map((g) => ({
    name: g.name,
    rule: g.rule,
    is_active: g.is_active,
    items: g.items.map((it) => ({
      name: it.name,
      dietary_type: it.dietary_type,
      price_rupees: it.price_rupees,
      is_default: it.is_default,
      is_available: it.is_available,
      is_active: it.is_active,
    })),
  }));
}

export function moveArrayItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item === undefined) return list;
  next.splice(to, 0, item);
  return next;
}
