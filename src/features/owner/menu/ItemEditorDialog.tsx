import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Plus, Trash2 } from 'lucide-react';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  ORDER_TYPE_OPTIONS,
  UNIT_LABEL_OPTIONS,
  type CatalogBundleDto,
  type FloorSectionDto,
  type MenuItemDto,
  type MenuScheduleWindow,
  type RasavaApiClient,
  type TaxGroupDto,
} from '../../../lib/index.ts';

interface EditableVariation {
  id?: string;
  variation_group_id?: string | null;
  name: string;
  short_code: string;
  price_rupees: number;
  container_charge_rupees: number;
  kitchen_station: string;
  is_default: boolean;
  is_available: boolean;
  addon_group_ids: string[];
}

interface EditableComboGroup {
  name: string;
  min_select: number;
  max_select: number;
  items: Array<{ item_id: string; price_delta_rupees: number; is_default: boolean }>;
}

const CHANNELS = [
  { code: 'TAKEAWAY', label: 'Takeaway' },
  { code: 'DELIVERY', label: 'Delivery' },
];

type EditorTab = 'basic' | 'pricing' | 'variations' | 'addons' | 'combo' | 'availability';

export function ItemEditorDialog({
  api,
  outletId,
  isOpen,
  editing,
  bundle,
  taxGroups,
  sections,
  onClose,
  onSaved,
}: {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  editing: MenuItemDto | null;
  bundle: CatalogBundleDto;
  taxGroups: TaxGroupDto[];
  sections: FloorSectionDto[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<EditorTab>('basic');
  const [busy, setBusy] = useState(false);

  // Basic
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [itemType, setItemType] = useState<'SINGLE' | 'COMBO'>('SINGLE');
  const [itemKind, setItemKind] = useState<'PREPARED' | 'PACKAGED'>('PREPARED');
  const [dietaryType, setDietaryType] = useState<'VEG' | 'NON_VEG' | 'EGG'>('VEG');
  const [tags, setTags] = useState<string[]>([]);
  const [prepTimeMin, setPrepTimeMin] = useState<number>(0);
  const [unitLabel, setUnitLabel] = useState('pcs');
  const [allowDecimals, setAllowDecimals] = useState(false);
  const [kitchenStation, setKitchenStation] = useState('KITCHEN');
  const [externalCode, setExternalCode] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);

  // Pricing & Tax
  const [basePriceRupees, setBasePriceRupees] = useState(0);
  const [containerRupees, setContainerRupees] = useState(0);
  const [containerMode, setContainerMode] = useState<'PER_ITEM' | 'FLAT'>('PER_ITEM');
  const [taxGroupId, setTaxGroupId] = useState('');
  const [taxInclusiveMode, setTaxInclusiveMode] = useState<'DEFAULT' | 'INCLUSIVE' | 'EXCLUSIVE'>('DEFAULT');
  const [hsnCode, setHsnCode] = useState('');
  const [isDiscountable, setIsDiscountable] = useState(true);
  const [isOpenPrice, setIsOpenPrice] = useState(false);
  // key = `${varIdx|base}:${section:${id}|channel:${code}}` -> rupees string
  const [overrideMap, setOverrideMap] = useState<Record<string, string>>({});

  // Variations & Add-ons & Combo
  const [hasVariations, setHasVariations] = useState(false);
  const [variations, setVariations] = useState<EditableVariation[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [itemAddonGroupIds, setItemAddonGroupIds] = useState<string[]>([]);
  const [comboGroups, setComboGroups] = useState<EditableComboGroup[]>([]);

  // Availability
  const [orderTypes, setOrderTypes] = useState<string[]>(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
  const [isAvailable, setIsAvailable] = useState(true);
  const [windows, setWindows] = useState<MenuScheduleWindow[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setTab('basic');
    setSelectedTemplateId('');
    if (editing) {
      setCategoryId(editing.category_id);
      setName(editing.name);
      setShortCode(editing.short_code ?? '');
      setDescription(editing.description);
      setImageUrl(editing.image_url ?? '');
      setItemType(editing.item_type);
      setItemKind(editing.item_kind);
      setDietaryType(editing.dietary_type);
      setTags(editing.tags ?? []);
      setPrepTimeMin(editing.prep_time_min ?? 0);
      setUnitLabel(editing.unit_label || 'pcs');
      setAllowDecimals(editing.allow_decimals);
      setKitchenStation(editing.kitchen_station || 'KITCHEN');
      setExternalCode(editing.external_code ?? '');
      setIsFavorite(editing.is_favorite);

      setBasePriceRupees(editing.base_price_minor / 100);
      setContainerRupees(editing.container_charge_minor / 100);
      setContainerMode(editing.container_charge_mode);
      setTaxGroupId(editing.tax_group_id ?? '');
      setTaxInclusiveMode(
        editing.tax_inclusive_override === true
          ? 'INCLUSIVE'
          : editing.tax_inclusive_override === false
            ? 'EXCLUSIVE'
            : 'DEFAULT',
      );
      setHsnCode(editing.hsn_sac_code ?? '');
      setIsDiscountable(editing.is_discountable);
      setIsOpenPrice(editing.is_open_price);

      setHasVariations(editing.has_variations);
      const vars = bundle.item_variations
        .filter((v) => v.item_id === editing.id)
        .sort((a, b) => a.display_order - b.display_order);
      setVariations(
        vars.map((v) => ({
          id: v.id,
          variation_group_id: v.variation_group_id,
          name: v.name,
          short_code: v.short_code ?? '',
          price_rupees: v.price_minor / 100,
          container_charge_rupees: v.container_charge_minor / 100,
          kitchen_station: v.kitchen_station ?? '',
          is_default: v.is_default,
          is_available: v.is_available,
          addon_group_ids: bundle.item_variation_addon_groups
            .filter((l) => l.variation_id === v.id)
            .sort((a, b) => a.display_order - b.display_order)
            .map((l) => l.addon_group_id),
        })),
      );
      setItemAddonGroupIds(
        bundle.item_addon_groups
          .filter((l) => l.item_id === editing.id)
          .sort((a, b) => a.display_order - b.display_order)
          .map((l) => l.addon_group_id),
      );
      const cgs = bundle.combo_groups
        .filter((g) => g.combo_item_id === editing.id)
        .sort((a, b) => a.display_order - b.display_order);
      setComboGroups(
        cgs.map((cg) => ({
          name: cg.name,
          min_select: cg.min_select,
          max_select: cg.max_select,
          items: bundle.combo_group_items
            .filter((ci) => ci.combo_group_id === cg.id)
            .sort((a, b) => a.display_order - b.display_order)
            .map((ci) => ({
              item_id: ci.item_id,
              price_delta_rupees: ci.price_delta_minor / 100,
              is_default: ci.is_default,
            })),
        })),
      );

      // Build existing price overrides map
      const map: Record<string, string> = {};
      for (const po of bundle.price_overrides.filter((p) => p.item_id === editing.id)) {
        const target = po.variation_id ? `var:${po.variation_id}` : 'base';
        const scope = po.section_id ? `section:${po.section_id}` : po.channel_code ? `channel:${po.channel_code}` : '';
        if (scope) map[`${target}:${scope}`] = String(po.price_minor / 100);
      }
      setOverrideMap(map);

      setOrderTypes(editing.order_types.length > 0 ? editing.order_types : ['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
      setIsAvailable(editing.is_available);
      setWindows(editing.schedule_json?.windows ?? []);
    } else {
      setCategoryId(bundle.categories[0]?.id ?? '');
      setName('');
      setShortCode('');
      setDescription('');
      setImageUrl('');
      setItemType('SINGLE');
      setItemKind('PREPARED');
      setDietaryType('VEG');
      setTags([]);
      setPrepTimeMin(0);
      setUnitLabel('pcs');
      setAllowDecimals(false);
      setKitchenStation('KITCHEN');
      setExternalCode('');
      setIsFavorite(false);

      setBasePriceRupees(0);
      setContainerRupees(0);
      setContainerMode('PER_ITEM');
      setTaxGroupId(taxGroups.find((t) => t.is_default)?.id ?? '');
      setTaxInclusiveMode('DEFAULT');
      setHsnCode('');
      setIsDiscountable(true);
      setIsOpenPrice(false);
      setOverrideMap({});

      setHasVariations(false);
      setVariations([]);
      setItemAddonGroupIds([]);
      setComboGroups([]);

      setOrderTypes(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
      setIsAvailable(true);
      setWindows([]);
    }
  }, [isOpen, editing, bundle, taxGroups]);

  function applyVariationTemplate() {
    if (!selectedTemplateId) return;
    const opts = bundle.variation_group_options
      .filter((o) => o.group_id === selectedTemplateId)
      .sort((a, b) => a.display_order - b.display_order);
    if (opts.length === 0) return;
    setVariations(
      opts.map((o, idx) => ({
        variation_group_id: selectedTemplateId,
        name: o.name,
        short_code: '',
        price_rupees: idx === 0 ? basePriceRupees : 0,
        container_charge_rupees: 0,
        kitchen_station: '',
        is_default: idx === 0,
        is_available: true,
        addon_group_ids: [],
      })),
    );
    setHasVariations(true);
    setSelectedTemplateId('');
  }

  async function handleSave() {
    if (!categoryId) {
      toast({ type: 'error', body: 'Select a category first.' });
      setTab('basic');
      return;
    }
    if (name.trim().length < 2) {
      toast({ type: 'error', body: 'Dish name must be at least 2 characters.' });
      setTab('basic');
      return;
    }
    const cleanVars = hasVariations
      ? variations
          .filter((v) => v.name.trim().length > 0)
          .map((v, idx) => ({
            id: v.id,
            variation_group_id: v.variation_group_id ?? null,
            name: v.name.trim(),
            short_code: v.short_code.trim() || null,
            price_minor: Math.max(0, Math.round((Number(v.price_rupees) || 0) * 100)),
            container_charge_minor: Math.max(0, Math.round((Number(v.container_charge_rupees) || 0) * 100)),
            kitchen_station: v.kitchen_station.trim() || null,
            is_default: v.is_default,
            is_available: v.is_available,
            display_order: idx + 1,
            addon_group_ids: v.addon_group_ids,
          }))
      : [];
    if (hasVariations && cleanVars.length === 0) {
      toast({ type: 'error', body: 'Add at least one variation or turn off Variations.' });
      setTab('variations');
      return;
    }
    const cleanCombos =
      itemType === 'COMBO'
        ? comboGroups
            .filter((cg) => cg.name.trim().length > 0 && cg.items.length > 0)
            .map((cg, gi) => ({
              name: cg.name.trim(),
              min_select: Math.max(0, cg.min_select),
              max_select: Math.max(1, cg.max_select),
              display_order: gi + 1,
              items: cg.items
                .filter((ci) => Boolean(ci.item_id))
                .map((ci, ii) => ({
                  item_id: ci.item_id,
                  price_delta_minor: Math.round((Number(ci.price_delta_rupees) || 0) * 100),
                  is_default: ci.is_default,
                  display_order: ii + 1,
                })),
            }))
        : [];
    const cleanWindows = windows.filter((w) => w.start && w.end);

    setBusy(true);
    try {
      const body = {
        category_id: categoryId,
        name: name.trim(),
        short_code: shortCode.trim() || null,
        description: description.trim(),
        image_url: imageUrl.trim() || null,
        item_type: itemType,
        item_kind: itemKind,
        dietary_type: dietaryType,
        tags,
        order_types: orderTypes.length > 0 ? orderTypes : ['DINE_IN', 'TAKEAWAY', 'DELIVERY'],
        prep_time_min: prepTimeMin > 0 ? prepTimeMin : null,
        allow_decimals: allowDecimals,
        unit_label: unitLabel,
        base_price_minor: Math.max(0, Math.round((Number(basePriceRupees) || 0) * 100)),
        container_charge_minor: Math.max(0, Math.round((Number(containerRupees) || 0) * 100)),
        container_charge_mode: containerMode,
        tax_group_id: taxGroupId || null,
        tax_inclusive_override:
          taxInclusiveMode === 'INCLUSIVE' ? true : taxInclusiveMode === 'EXCLUSIVE' ? false : null,
        hsn_sac_code: hsnCode.trim() || null,
        kitchen_station: kitchenStation.trim() || 'KITCHEN',
        schedule_json: cleanWindows.length > 0 ? { windows: cleanWindows } : null,
        external_code: externalCode.trim() || null,
        has_variations: hasVariations,
        is_favorite: isFavorite,
        is_discountable: isDiscountable,
        is_open_price: isOpenPrice,
        is_available: isAvailable,
        variations: cleanVars,
        addon_group_ids: itemAddonGroupIds,
        combo_groups: cleanCombos,
      };
      const path = editing ? `/api/v1/items/${editing.id}` : `/api/v1/outlets/${outletId}/items`;
      const saved = await api.request<MenuItemDto>(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });

      // Save area & channel price overrides for existing item or newly created base item
      const targetItemId = editing?.id ?? saved?.id;
      if (targetItemId) {
        const overrides: Array<{
          variation_id: string | null;
          section_id: string | null;
          channel_code: string | null;
          price_minor: number;
        }> = [];
        for (const [k, raw] of Object.entries(overrideMap)) {
          const val = raw.trim();
          if (!val) continue;
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0) continue;
          const parts = k.split(':');
          let variation_id: string | null = null;
          let scopeType = '';
          let scopeVal = '';
          if (parts[0] === 'base') {
            scopeType = parts[1] ?? '';
            scopeVal = parts[2] ?? '';
          } else if (parts[0] === 'var') {
            variation_id = parts[1] ?? null;
            scopeType = parts[2] ?? '';
            scopeVal = parts[3] ?? '';
          }
          if (!scopeType || !scopeVal) continue;
          overrides.push({
            variation_id,
            section_id: scopeType === 'section' ? scopeVal : null,
            channel_code: scopeType === 'channel' ? scopeVal : null,
            price_minor: Math.round(num * 100),
          });
        }
        if (overrides.length > 0 || editing) {
          await api.request(`/api/v1/outlets/${outletId}/items/${targetItemId}/prices`, {
            method: 'PUT',
            body: JSON.stringify({ overrides }),
          });
        }
      }

      toast({ type: 'info', body: editing ? 'Dish updated.' : 'Dish added to outlet menu.' });
      onClose();
      await onSaved();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Failed to save dish' });
    } finally {
      setBusy(false);
    }
  }

  const addonOptions = bundle.addon_groups.map((g) => ({ value: g.id, label: g.name }));
  const comboItemOptions = bundle.items
    .filter((i) => i.item_type === 'SINGLE' && i.id !== editing?.id)
    .map((i) => ({ value: i.id, label: i.name }));
  const categoryOptions = bundle.categories.map((c) => {
    const parent = c.parent_id ? bundle.categories.find((p) => p.id === c.parent_id) : undefined;
    return { value: c.id, label: parent ? `${parent.name} → ${c.name}` : c.name };
  });

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'Add Dish'}
      subtitle="Configure item details, pricing, variations, add-ons, and availability."
      width={760}
      submitLabel={editing ? 'Save Dish' : 'Create Dish'}
      isSubmitting={busy}
      onSubmit={() => void handleSave()}
    >
      <VStack gap={4} width="100%">
        <TabList
          value={tab}
          onChange={(v) => setTab(v as EditorTab)}
          hasDivider
        >
          <Tab value="basic" label="Basic" />
          <Tab value="pricing" label="Pricing & Tax" />
          <Tab value="variations" label={`Variations${hasVariations ? ` (${variations.length})` : ''}`} />
          <Tab value="addons" label={`Add-ons${itemAddonGroupIds.length > 0 ? ` (${itemAddonGroupIds.length})` : ''}`} />
          {itemType === 'COMBO' && <Tab value="combo" label="Combo" />}
          <Tab value="availability" label="Availability" />
        </TabList>

        <FormLayout>
          {tab === 'basic' && (
            <VStack gap={3} width="100%">
              <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
                <TextInput label="Dish Name" isRequired placeholder="e.g. Paneer Butter Masala" value={name} onChange={setName} />
                <Selector label="Category" options={categoryOptions} value={categoryId} onChange={(v) => v && setCategoryId(v)} />
              </Grid>
              <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                <TextInput label="Short Code" isOptional placeholder="e.g. 101" value={shortCode} onChange={setShortCode} />
                <Selector label="Dietary Type" options={DIETARY_OPTIONS} value={dietaryType} onChange={(v) => v && setDietaryType(v as 'VEG' | 'NON_VEG' | 'EGG')} />
                <TextInput label="Kitchen Station" placeholder="KITCHEN" value={kitchenStation} onChange={setKitchenStation} />
              </Grid>
              <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={3}>
                <VStack gap={1}>
                  <Text size="sm" weight="medium">Item Type</Text>
                  <SegmentedControl label="Item type" value={itemType} onChange={(v) => setItemType(v as 'SINGLE' | 'COMBO')}>
                    <SegmentedControlItem value="SINGLE" label="Single Dish" />
                    <SegmentedControlItem value="COMBO" label="Combo Meal" />
                  </SegmentedControl>
                </VStack>
                <VStack gap={1}>
                  <Text size="sm" weight="medium">Item Kind</Text>
                  <SegmentedControl label="Item kind" value={itemKind} onChange={(v) => setItemKind(v as 'PREPARED' | 'PACKAGED')}>
                    <SegmentedControlItem value="PREPARED" label="Prepared" />
                    <SegmentedControlItem value="PACKAGED" label="Packaged" />
                  </SegmentedControl>
                </VStack>
              </Grid>
              <MultiSelector
                label="Tags"
                placeholder="Jain, Vegan, Spicy, Bestseller..."
                options={MENU_TAG_OPTIONS}
                value={tags}
                onChange={setTags}
              />
              <Grid columns={{ minWidth: 140, max: 3, repeat: 'fit' }} gap={3}>
                <Selector label="Unit" options={UNIT_LABEL_OPTIONS} value={unitLabel} onChange={(v) => v && setUnitLabel(v)} />
                <NumberInput label="Prep Time (min)" value={prepTimeMin} min={0} onChange={(v) => setPrepTimeMin(v ?? 0)} />
                <TextInput label="External Code" isOptional placeholder="Swiggy / Zomato SKU" value={externalCode} onChange={setExternalCode} />
              </Grid>
              <TextInput label="Description" isOptional value={description} onChange={setDescription} />
              <TextInput label="Image URL" isOptional placeholder="https://..." value={imageUrl} onChange={setImageUrl} />
              <HStack gap={4} wrap="wrap">
                <CheckboxInput label="Allow decimal quantities (e.g. 0.5 kg)" value={allowDecimals} onChange={setAllowDecimals} />
                <CheckboxInput label="Pin as Favorite on POS" value={isFavorite} onChange={setIsFavorite} />
              </HStack>
            </VStack>
          )}

          {tab === 'pricing' && (
            <VStack gap={3} width="100%">
              <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                <NumberInput label="Base Price (₹)" value={basePriceRupees} min={0} onChange={(v) => setBasePriceRupees(v ?? 0)} />
                <NumberInput label="Packing Charge (₹)" value={containerRupees} min={0} onChange={(v) => setContainerRupees(v ?? 0)} />
                <Selector
                  label="Packing Mode"
                  options={[
                    { value: 'PER_ITEM', label: 'Per Item Qty' },
                    { value: 'FLAT', label: 'Flat per Line' },
                  ]}
                  value={containerMode}
                  onChange={(v) => v && setContainerMode(v as 'PER_ITEM' | 'FLAT')}
                />
              </Grid>
              <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
                <Selector
                  label="Tax Group"
                  options={[{ value: '', label: 'Outlet Default / Exempt' }, ...taxGroups.map((t) => ({ value: t.id, label: t.name }))]}
                  value={taxGroupId}
                  onChange={(v) => setTaxGroupId(v ?? '')}
                />
                <Selector
                  label="Tax Pricing Mode"
                  options={[
                    { value: 'DEFAULT', label: 'Use Outlet Default' },
                    { value: 'INCLUSIVE', label: 'Tax Inclusive' },
                    { value: 'EXCLUSIVE', label: 'Tax Exclusive' },
                  ]}
                  value={taxInclusiveMode}
                  onChange={(v) => v && setTaxInclusiveMode(v as 'DEFAULT' | 'INCLUSIVE' | 'EXCLUSIVE')}
                />
                <TextInput label="HSN / SAC Code" isOptional value={hsnCode} onChange={setHsnCode} />
              </Grid>
              <HStack gap={4} wrap="wrap">
                <CheckboxInput label="Allow bill discounts on this item" value={isDiscountable} onChange={setIsDiscountable} />
                <CheckboxInput label="Open price (cashier enters price at POS)" value={isOpenPrice} onChange={setIsOpenPrice} />
              </HStack>

              {(sections.length > 0 || CHANNELS.length > 0) && (
                <Card variant="muted" padding={3}>
                  <VStack gap={2} width="100%">
                    <Text weight="semibold" size="sm">Area &amp; Channel Prices (Optional Overrides)</Text>
                    <Text size="xsm" color="secondary">
                      Leave blank to use the base or variation price.
                    </Text>
                    {(!hasVariations ? [{ key: 'base', label: 'Base Price' }] : variations.filter((v) => v.id).map((v) => ({ key: `var:${v.id}`, label: v.name }))).map((target) => (
                      <VStack key={target.key} gap={1.5} width="100%">
                        <Text size="sm" weight="medium">{target.label}</Text>
                        <Grid columns={{ minWidth: 130, max: 4, repeat: 'fit' }} gap={2}>
                          {sections.map((s) => {
                            const k = `${target.key}:section:${s.id}`;
                            return (
                              <TextInput
                                key={k}
                                label={s.name}
                                placeholder="Default"
                                value={overrideMap[k] ?? ''}
                                onChange={(val) => setOverrideMap((prev) => ({ ...prev, [k]: val }))}
                              />
                            );
                          })}
                          {CHANNELS.map((c) => {
                            const k = `${target.key}:channel:${c.code}`;
                            return (
                              <TextInput
                                key={k}
                                label={c.label}
                                placeholder="Default"
                                value={overrideMap[k] ?? ''}
                                onChange={(val) => setOverrideMap((prev) => ({ ...prev, [k]: val }))}
                              />
                            );
                          })}
                        </Grid>
                      </VStack>
                    ))}
                  </VStack>
                </Card>
              )}
            </VStack>
          )}

          {tab === 'variations' && (
            <VStack gap={3} width="100%">
              <Switch
                label="This dish has multiple variations (e.g. Half / Full, Regular / Large)"
                value={hasVariations}
                onChange={setHasVariations}
              />
              {hasVariations && (
                <>
                  {bundle.variation_groups.length > 0 && (
                    <HStack gap={2} vAlign="end" wrap="wrap">
                      <Selector
                        label="Quick-apply from template"
                        options={[
                          { value: '', label: 'Select a template...' },
                          ...bundle.variation_groups.map((g) => ({ value: g.id, label: g.name })),
                        ]}
                        value={selectedTemplateId}
                        onChange={(v) => setSelectedTemplateId(v ?? '')}
                      />
                      <Button label="Apply Template" size="sm" variant="secondary" isDisabled={!selectedTemplateId} onClick={applyVariationTemplate} />
                    </HStack>
                  )}

                  {variations.map((v, idx) => (
                    <Card key={idx} variant="muted" padding={3}>
                      <VStack gap={2} width="100%">
                        <HStack gap={2} vAlign="end" wrap="wrap" width="100%">
                          <StackItem size="fill">
                            <TextInput
                              label="Variation Name"
                              placeholder="e.g. Full"
                              value={v.name}
                              onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, name: val } : x)))}
                            />
                          </StackItem>
                          <NumberInput
                            label="Price (₹)"
                            value={v.price_rupees}
                            min={0}
                            onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, price_rupees: val ?? 0 } : x)))}
                          />
                          <TextInput
                            label="Short Code"
                            placeholder="Optional"
                            value={v.short_code}
                            onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, short_code: val } : x)))}
                          />
                          <IconButton
                            icon={<Icon icon={Trash2} size="sm" />}
                            label="Remove variation"
                            variant="ghost"
                            size="sm"
                            onClick={() => setVariations((prev) => prev.filter((_, i) => i !== idx))}
                          />
                        </HStack>
                        <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={2}>
                          <NumberInput
                            label="Packing Override (₹)"
                            value={v.container_charge_rupees}
                            min={0}
                            onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, container_charge_rupees: val ?? 0 } : x)))}
                          />
                          <TextInput
                            label="Station Override"
                            placeholder="Use dish default"
                            value={v.kitchen_station}
                            onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, kitchen_station: val } : x)))}
                          />
                        </Grid>
                        {addonOptions.length > 0 && (
                          <MultiSelector
                            label="Variation-Specific Add-on Groups (overrides dish add-ons)"
                            placeholder="Leave empty to inherit dish add-ons"
                            options={addonOptions}
                            value={v.addon_group_ids}
                            onChange={(val) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, addon_group_ids: val } : x)))}
                          />
                        )}
                        <HStack gap={4}>
                          <CheckboxInput
                            label="Default selection"
                            value={v.is_default}
                            onChange={(checked) =>
                              setVariations((prev) => prev.map((x, i) => ({ ...x, is_default: i === idx ? checked : checked ? false : x.is_default })))
                            }
                          />
                          <Switch
                            label={v.is_available ? 'In stock' : '86 / Out'}
                            value={v.is_available}
                            onChange={(checked) => setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, is_available: checked } : x)))}
                          />
                        </HStack>
                      </VStack>
                    </Card>
                  ))}

                  <Button
                    label="Add Variation"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={Plus} size="sm" />}
                    onClick={() =>
                      setVariations((prev) => [
                        ...prev,
                        {
                          name: '',
                          short_code: '',
                          price_rupees: 0,
                          container_charge_rupees: 0,
                          kitchen_station: '',
                          is_default: prev.length === 0,
                          is_available: true,
                          addon_group_ids: [],
                        },
                      ])
                    }
                  />
                </>
              )}
            </VStack>
          )}

          {tab === 'addons' && (
            <VStack gap={3} width="100%">
              <Text size="sm" color="secondary">
                Link reusable add-on groups to this dish. Variations that specify their own add-on groups override these automatically.
              </Text>
              {addonOptions.length === 0 ? (
                <Text size="sm" color="secondary">
                  No add-on groups created yet. Use the &quot;Add-on Groups&quot; tab to create reusable groups first.
                </Text>
              ) : (
                <MultiSelector
                  label="Attached Add-on Groups"
                  placeholder="Select add-on groups..."
                  options={addonOptions}
                  value={itemAddonGroupIds}
                  onChange={setItemAddonGroupIds}
                />
              )}
            </VStack>
          )}

          {tab === 'combo' && itemType === 'COMBO' && (
            <VStack gap={3} width="100%">
              <HStack justify="between" vAlign="center" width="100%">
                <Text size="sm" color="secondary">Define meal slots (e.g. Main Course, Beverage, Dessert).</Text>
                <Button
                  label="Add Slot"
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={Plus} size="sm" />}
                  onClick={() =>
                    setComboGroups((prev) => [...prev, { name: '', min_select: 1, max_select: 1, items: [] }])
                  }
                />
              </HStack>
              {comboGroups.map((cg, gi) => (
                <Card key={gi} variant="muted" padding={3}>
                  <VStack gap={2} width="100%">
                    <HStack gap={2} vAlign="end" width="100%">
                      <StackItem size="fill">
                        <TextInput
                          label="Slot Name"
                          placeholder="e.g. Choose Main"
                          value={cg.name}
                          onChange={(val) => setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, name: val } : x)))}
                        />
                      </StackItem>
                      <NumberInput
                        label="Min"
                        value={cg.min_select}
                        min={0}
                        onChange={(val) => setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, min_select: val ?? 1 } : x)))}
                      />
                      <NumberInput
                        label="Max"
                        value={cg.max_select}
                        min={1}
                        onChange={(val) => setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, max_select: val ?? 1 } : x)))}
                      />
                      <IconButton
                        icon={<Icon icon={Trash2} size="sm" />}
                        label="Remove slot"
                        variant="ghost"
                        size="sm"
                        onClick={() => setComboGroups((prev) => prev.filter((_, i) => i !== gi))}
                      />
                    </HStack>
                    {cg.items.map((ci, ii) => (
                      <HStack key={ii} gap={2} vAlign="end" width="100%">
                        <StackItem size="fill">
                          <Selector
                            label="Dish"
                            isLabelHidden={ii > 0}
                            options={comboItemOptions}
                            value={ci.item_id}
                            onChange={(val) =>
                              val &&
                              setComboGroups((prev) =>
                                prev.map((x, i) =>
                                  i === gi ? { ...x, items: x.items.map((it, j) => (j === ii ? { ...it, item_id: val } : it)) } : x,
                                ),
                              )
                            }
                          />
                        </StackItem>
                        <NumberInput
                          label="Extra (₹)"
                          isLabelHidden={ii > 0}
                          value={ci.price_delta_rupees}
                          min={0}
                          onChange={(val) =>
                            setComboGroups((prev) =>
                              prev.map((x, i) =>
                                i === gi
                                  ? { ...x, items: x.items.map((it, j) => (j === ii ? { ...it, price_delta_rupees: val ?? 0 } : it)) }
                                  : x,
                              ),
                            )
                          }
                        />
                        <CheckboxInput
                          label="Default"
                          value={ci.is_default}
                          onChange={(val) =>
                            setComboGroups((prev) =>
                              prev.map((x, i) =>
                                i === gi ? { ...x, items: x.items.map((it, j) => (j === ii ? { ...it, is_default: val } : it)) } : x,
                              ),
                            )
                          }
                        />
                        <IconButton
                          icon={<Icon icon={Trash2} size="sm" />}
                          label="Remove combo choice"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setComboGroups((prev) =>
                              prev.map((x, i) => (i === gi ? { ...x, items: x.items.filter((_, j) => j !== ii) } : x)),
                            )
                          }
                        />
                      </HStack>
                    ))}
                    <Button
                      label="Add Choice"
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Plus} size="sm" />}
                      onClick={() =>
                        setComboGroups((prev) =>
                          prev.map((x, i) =>
                            i === gi
                              ? { ...x, items: [...x.items, { item_id: comboItemOptions[0]?.value ?? '', price_delta_rupees: 0, is_default: x.items.length === 0 }] }
                              : x,
                          ),
                        )
                      }
                    />
                  </VStack>
                </Card>
              ))}
            </VStack>
          )}

          {tab === 'availability' && (
            <VStack gap={3} width="100%">
              <MultiSelector
                label="Available Order Types"
                options={ORDER_TYPE_OPTIONS}
                value={orderTypes}
                onChange={setOrderTypes}
              />
              <Switch
                label={isAvailable ? 'Currently In Stock' : 'Currently Out of Stock (86)'}
                value={isAvailable}
                onChange={setIsAvailable}
              />
              <VStack gap={2} width="100%">
                <HStack justify="between" vAlign="center" width="100%">
                  <VStack gap={0}>
                    <Text weight="semibold" size="sm">Serving Hours (Optional)</Text>
                    <Text size="xsm" color="secondary">Override category hours (HH:MM 24h). Leave empty for all day.</Text>
                  </VStack>
                  <Button
                    label="Add Window"
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={Plus} size="sm" />}
                    onClick={() => setWindows((prev) => [...prev, { start: '12:00', end: '16:00' }])}
                  />
                </HStack>
                {windows.map((w, idx) => (
                  <HStack key={idx} gap={2} vAlign="end" width="100%">
                    <TextInput
                      label="Start"
                      isLabelHidden={idx > 0}
                      placeholder="12:00"
                      value={w.start}
                      onChange={(val) => setWindows((prev) => prev.map((x, i) => (i === idx ? { ...x, start: val } : x)))}
                    />
                    <TextInput
                      label="End"
                      isLabelHidden={idx > 0}
                      placeholder="16:00"
                      value={w.end}
                      onChange={(val) => setWindows((prev) => prev.map((x, i) => (i === idx ? { ...x, end: val } : x)))}
                    />
                    <IconButton
                      icon={<Icon icon={Trash2} size="sm" />}
                      label="Remove window"
                      variant="ghost"
                      size="sm"
                      onClick={() => setWindows((prev) => prev.filter((_, i) => i !== idx))}
                    />
                  </HStack>
                ))}
              </VStack>
            </VStack>
          )}
        </FormLayout>
      </VStack>
    </FormDialog>
  );
}
