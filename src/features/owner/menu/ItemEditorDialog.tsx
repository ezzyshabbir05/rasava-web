import { useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { useToast } from '@astryxdesign/core/Toast';
import { FormDialog } from '../../../components/ui/FormDialog.tsx';
import {
  ApiError,
  ORDER_TYPE_OPTIONS,
  type CatalogBundleDto,
  type FloorSectionDto,
  type KitchenStationDto,
  type MenuItemDto,
  type MenuScheduleWindow,
  type RasavaApiClient,
  type TaxGroupDto,
} from '../../../lib/index.ts';
import {
  bundleToEditableAddonGroups,
  cloneEditableAddonGroups,
  shiftVarOverrideMapOnRemove,
  toApiAddonGroups,
  validateEditableAddonGroup,
  type EditableAddonGroup,
  type EditableComboGroup,
  type EditableVariation,
} from './item-editor/editor-types.ts';
import { InlineAddonGroupsEditor } from './item-editor/InlineAddonGroupsEditor.tsx';
import { ItemBasicTab } from './item-editor/ItemBasicTab.tsx';
import { ItemComboTab } from './item-editor/ItemComboTab.tsx';
import { ItemPricingTab } from './item-editor/ItemPricingTab.tsx';
import { ItemVariationsTab } from './item-editor/ItemVariationsTab.tsx';
import { ALL_SCHEDULE_DAYS, normalizeScheduleForSave, ScheduleWindowsEditor } from './menu-utils.tsx';

type EditorTab = 'basic' | 'pricing' | 'variations' | 'addons' | 'combo' | 'availability';

export function ItemEditorDialog({
  api,
  outletId,
  isOpen,
  editing,
  defaultCategoryId,
  bundle,
  taxGroups,
  sections,
  kitchenStations,
  onClose,
  onSaved,
}: {
  api: RasavaApiClient;
  outletId: string;
  isOpen: boolean;
  editing: MenuItemDto | null;
  defaultCategoryId?: string;
  bundle: CatalogBundleDto;
  taxGroups: TaxGroupDto[];
  sections: FloorSectionDto[];
  kitchenStations: KitchenStationDto[];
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
  const [overrideMap, setOverrideMap] = useState<Record<string, string>>({});

  // Inline Variations, Inline Add-ons & Combos
  const [hasVariations, setHasVariations] = useState(false);
  const [hasVariationAddons, setHasVariationAddons] = useState(false);
  const [variations, setVariations] = useState<EditableVariation[]>([]);
  const [addonGroups, setAddonGroups] = useState<EditableAddonGroup[]>([]);
  const [comboGroups, setComboGroups] = useState<EditableComboGroup[]>([]);

  // Availability
  const [orderTypes, setOrderTypes] = useState<string[]>(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
  const [isAvailable, setIsAvailable] = useState(true);
  const [windows, setWindows] = useState<MenuScheduleWindow[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setTab('basic');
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
      setPrepTimeMin(editing.prep_time_minutes ?? 0);
      setUnitLabel(editing.unit_label || 'pcs');
      setAllowDecimals(editing.allow_decimals);
      setKitchenStation(editing.kitchen_station || 'KITCHEN');
      setExternalCode(editing.external_code ?? '');
      setIsFavorite(editing.is_favorite);

      setBasePriceRupees(editing.base_price_minor / 100);
      setContainerRupees(editing.packing_charge_minor / 100);
      setContainerMode(editing.packing_charge_mode);
      setTaxGroupId(editing.tax_group_id ?? '');
      setTaxInclusiveMode(
        editing.is_tax_inclusive === true
          ? 'INCLUSIVE'
          : editing.is_tax_inclusive === false
            ? 'EXCLUSIVE'
            : 'DEFAULT',
      );
      setHsnCode(editing.hsn_sac_code ?? '');
      setIsDiscountable(editing.is_discountable);
      setIsOpenPrice(editing.is_open_price);

      setHasVariations(editing.has_variations);
      setHasVariationAddons(Boolean(editing.has_variations && editing.has_variation_addons));
      const vars = bundle.menu_item_variations
        .filter((v) => v.menu_item_id === editing.id)
        .sort((a, b) => a.display_order - b.display_order);
      setVariations(
        vars.map((v) => ({
          id: v.id,
          name: v.name,
          short_code: v.short_code ?? '',
          price_rupees: v.price_minor / 100,
          is_default: v.is_default,
          is_available: v.is_available,
          addon_groups: bundleToEditableAddonGroups(bundle, editing.id, v.id),
        })),
      );
      setAddonGroups(bundleToEditableAddonGroups(bundle, editing.id, null));

      const cgs = bundle.menu_item_combo_groups
        .filter((g) => g.combo_menu_item_id === editing.id)
        .sort((a, b) => a.display_order - b.display_order);
      setComboGroups(
        cgs.map((cg) => ({
          name: cg.name,
          min_select: cg.min_select,
          max_select: cg.max_select,
          items: bundle.menu_item_combo_options
            .filter((ci) => ci.combo_group_id === cg.id)
            .sort((a, b) => a.display_order - b.display_order)
            .map((ci) => ({
              menu_item_id: ci.menu_item_id,
              menu_item_variation_id: ci.menu_item_variation_id ?? '',
              price_delta_rupees: ci.price_delta_minor / 100,
              is_default: ci.is_default,
            })),
        })),
      );

      const varIdxById = new Map<string, number>();
      vars.forEach((v, idx) => varIdxById.set(v.id, idx));
      const map: Record<string, string> = {};
      for (const po of bundle.price_overrides.filter((p) => p.menu_item_id === editing.id)) {
        const target = po.menu_item_variation_id
          ? varIdxById.has(po.menu_item_variation_id)
            ? `varIdx:${varIdxById.get(po.menu_item_variation_id)}`
            : ''
          : 'base';
        if (!target) continue;
        const scope = po.section_id
          ? `section:${po.section_id}`
          : po.channel_code
            ? `channel:${po.channel_code}`
            : '';
        if (scope) map[`${target}:${scope}`] = String(po.price_minor / 100);
      }
      setOverrideMap(map);

      setOrderTypes(editing.order_types.length > 0 ? editing.order_types : ['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
      setIsAvailable(editing.is_available);
      setWindows(
        (editing.availability_schedule?.windows ?? []).map((w) => ({
          ...w,
          days: Array.isArray(w.days) && w.days.length > 0 ? w.days : [...ALL_SCHEDULE_DAYS],
        })),
      );
    } else {
      setCategoryId(defaultCategoryId || bundle.categories[0]?.id || '');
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
      setKitchenStation(kitchenStations.find((s) => s.is_active)?.code ?? 'KITCHEN');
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
      setHasVariationAddons(false);
      setVariations([]);
      setAddonGroups([]);
      setComboGroups([]);

      setOrderTypes(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
      setIsAvailable(true);
      setWindows([]);
    }
  }, [isOpen, editing, defaultCategoryId, bundle, taxGroups, kitchenStations]);

  const stationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of kitchenStations.filter((k) => k.is_active)) {
      map.set(s.code, `${s.name} (${s.code})`);
    }
    if (!map.has('KITCHEN')) map.set('KITCHEN', 'Kitchen (KITCHEN)');
    if (kitchenStation && !map.has(kitchenStation)) {
      map.set(kitchenStation, `${kitchenStation} (Custom)`);
    }
    return [...map.entries()].map(([value, label]) => ({ value, label }));
  }, [kitchenStations, kitchenStation]);

  const categoryOptions = useMemo(
    () => bundle.categories.map((c) => ({ value: c.id, label: c.name })),
    [bundle.categories],
  );

  const comboItemOptions = useMemo(
    () =>
      bundle.items
        .filter((i) => i.item_type === 'SINGLE' && i.is_active && i.id !== editing?.id)
        .map((i) => ({ value: i.id, label: i.name })),
    [bundle.items, editing?.id],
  );

  function handleToggleVariationAddons(next: boolean) {
    if (next && addonGroups.length > 0) {
      // One-time copy of dish add-ons into each variant for a fast starting point.
      setVariations((prev) =>
        prev.map((v) =>
          v.addon_groups.length === 0 ? { ...v, addon_groups: cloneEditableAddonGroups(addonGroups) } : v,
        ),
      );
    } else if (!next && addonGroups.length === 0) {
      // Keep the first variant's groups as the dish-level add-ons so nothing is lost.
      const firstWithGroups = variations.find((v) => v.addon_groups.length > 0);
      if (firstWithGroups) {
        setAddonGroups(cloneEditableAddonGroups(firstWithGroups.addon_groups));
      }
    }
    setHasVariationAddons(next);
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
    const perVarAddons = hasVariations && hasVariationAddons;
    if (!perVarAddons) {
      for (const g of addonGroups) {
        if (g.name.trim().length === 0 && g.items.every((it) => it.name.trim().length === 0)) continue;
        const err = validateEditableAddonGroup(g);
        if (err) {
          toast({ type: 'error', body: err });
          setTab('addons');
          return;
        }
      }
    }
    const { schedule, error: schedError } = normalizeScheduleForSave(windows);
    if (schedError) {
      toast({ type: 'error', body: schedError });
      setTab('availability');
      return;
    }

    const keptVarIndexRemap = new Map<number, number>();
    const cleanVars: Array<Record<string, unknown>> = [];
    if (hasVariations) {
      for (let origIdx = 0; origIdx < variations.length; origIdx += 1) {
        const v = variations[origIdx]!;
        if (v.name.trim().length === 0) continue;
        if (perVarAddons) {
          for (const g of v.addon_groups) {
            if (g.name.trim().length === 0 && g.items.every((it) => it.name.trim().length === 0)) continue;
            const err = validateEditableAddonGroup(g);
            if (err) {
              toast({ type: 'error', body: `${v.name.trim()}: ${err}` });
              setTab('variations');
              return;
            }
          }
        }
        keptVarIndexRemap.set(origIdx, cleanVars.length);
        cleanVars.push({
          id: v.id,
          name: v.name.trim(),
          short_code: v.short_code.trim() || null,
          price_minor: Math.max(0, Math.round((Number(v.price_rupees) || 0) * 100)),
          is_default: v.is_default,
          is_available: v.is_available,
          display_order: cleanVars.length + 1,
          addon_groups: perVarAddons ? toApiAddonGroups(v.addon_groups) : [],
        });
      }
    }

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
                .filter((ci) => Boolean(ci.menu_item_id))
                .map((ci, ii) => ({
                  menu_item_id: ci.menu_item_id,
                  menu_item_variation_id: ci.menu_item_variation_id || null,
                  price_delta_minor: Math.round((Number(ci.price_delta_rupees) || 0) * 100),
                  is_default: ci.is_default,
                  display_order: ii + 1,
                })),
            }))
        : [];

    const priceOverrides: Array<{
      variation_id: string | null;
      variation_index: number | null;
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
      let variation_index: number | null = null;
      let scopeType = '';
      let scopeVal = '';
      if (parts[0] === 'base') {
        if (hasVariations) continue;
        scopeType = parts[1] ?? '';
        scopeVal = parts[2] ?? '';
      } else if (parts[0] === 'varIdx') {
        if (!hasVariations) continue;
        const origIdx = Number(parts[1]);
        const mapped = keptVarIndexRemap.get(origIdx);
        if (mapped === undefined) continue;
        variation_index = mapped;
        scopeType = parts[2] ?? '';
        scopeVal = parts[3] ?? '';
      }
      if (!scopeType || !scopeVal) continue;
      priceOverrides.push({
        variation_id: null,
        variation_index,
        section_id: scopeType === 'section' ? scopeVal : null,
        channel_code: scopeType === 'channel' ? scopeVal : null,
        price_minor: Math.round(num * 100),
      });
    }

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
        prep_time_minutes: prepTimeMin > 0 ? prepTimeMin : null,
        allow_decimals: allowDecimals,
        unit_label: unitLabel,
        base_price_minor: Math.max(0, Math.round((Number(basePriceRupees) || 0) * 100)),
        packing_charge_minor: Math.max(0, Math.round((Number(containerRupees) || 0) * 100)),
        packing_charge_mode: containerMode,
        tax_group_id: taxGroupId || null,
        is_tax_inclusive:
          taxInclusiveMode === 'INCLUSIVE' ? true : taxInclusiveMode === 'EXCLUSIVE' ? false : null,
        hsn_sac_code: hsnCode.trim() || null,
        kitchen_station: kitchenStation.trim() || 'KITCHEN',
        availability_schedule: schedule,
        external_code: externalCode.trim() || null,
        has_variations: hasVariations,
        has_variation_addons: perVarAddons,
        is_favorite: isFavorite,
        is_discountable: isDiscountable,
        is_open_price: isOpenPrice,
        is_available: isAvailable,
        variations: cleanVars,
        addon_groups: perVarAddons ? [] : toApiAddonGroups(addonGroups),
        menu_item_combo_groups: cleanCombos,
        price_overrides: priceOverrides,
      };
      const path = editing ? `/api/v1/items/${editing.id}` : `/api/v1/outlets/${outletId}/items`;
      await api.request<MenuItemDto>(path, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });

      toast({ type: 'info', body: editing ? 'Dish updated.' : 'Dish added to outlet menu.' });
      onClose();
      await onSaved();
    } catch (e) {
      toast({ type: 'error', body: e instanceof ApiError ? e.message : 'Failed to save dish' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'Add Dish'}
      subtitle="Inline dish details, variations, add-ons, and pricing."
      width={800}
      submitLabel={editing ? 'Save Dish' : 'Create Dish'}
      isSubmitting={busy}
      onSubmit={() => void handleSave()}
    >
      <VStack gap={4} width="100%">
        <TabList value={tab} onChange={(v) => setTab(v as EditorTab)} hasDivider>
          <Tab value="basic" label="Basic" />
          <Tab value="pricing" label="Pricing & Tax" />
          <Tab value="variations" label={`Variations${hasVariations ? ` (${variations.length})` : ''}`} />
          <Tab value="addons" label={`Add-ons${addonGroups.length > 0 ? ` (${addonGroups.length})` : ''}`} />
          {itemType === 'COMBO' && <Tab value="combo" label="Combo" />}
          <Tab value="availability" label="Availability" />
        </TabList>

        <FormLayout>
          {tab === 'basic' && (
            <ItemBasicTab
              name={name}
              setName={setName}
              categoryId={categoryId}
              setCategoryId={setCategoryId}
              categoryOptions={categoryOptions}
              shortCode={shortCode}
              setShortCode={setShortCode}
              dietaryType={dietaryType}
              setDietaryType={setDietaryType}
              kitchenStation={kitchenStation}
              setKitchenStation={setKitchenStation}
              stationOptions={stationOptions}
              itemType={itemType}
              setItemType={setItemType}
              itemKind={itemKind}
              setItemKind={setItemKind}
              tags={tags}
              setTags={setTags}
              unitLabel={unitLabel}
              setUnitLabel={setUnitLabel}
              prepTimeMin={prepTimeMin}
              setPrepTimeMin={setPrepTimeMin}
              externalCode={externalCode}
              setExternalCode={setExternalCode}
              description={description}
              setDescription={setDescription}
              imageUrl={imageUrl}
              setImageUrl={setImageUrl}
              allowDecimals={allowDecimals}
              setAllowDecimals={setAllowDecimals}
              isFavorite={isFavorite}
              setIsFavorite={setIsFavorite}
            />
          )}

          {tab === 'pricing' && (
            <ItemPricingTab
              hasVariations={hasVariations}
              variations={variations}
              basePriceRupees={basePriceRupees}
              setBasePriceRupees={setBasePriceRupees}
              containerRupees={containerRupees}
              setContainerRupees={setContainerRupees}
              containerMode={containerMode}
              setContainerMode={setContainerMode}
              taxGroupId={taxGroupId}
              setTaxGroupId={setTaxGroupId}
              taxGroups={taxGroups}
              taxInclusiveMode={taxInclusiveMode}
              setTaxInclusiveMode={setTaxInclusiveMode}
              hsnCode={hsnCode}
              setHsnCode={setHsnCode}
              isDiscountable={isDiscountable}
              setIsDiscountable={setIsDiscountable}
              isOpenPrice={isOpenPrice}
              setIsOpenPrice={setIsOpenPrice}
              sections={sections}
              overrideMap={overrideMap}
              setOverrideMap={setOverrideMap}
            />
          )}

          {tab === 'variations' && (
            <ItemVariationsTab
              hasVariations={hasVariations}
              setHasVariations={(next) => {
                setHasVariations(next);
                if (!next) setHasVariationAddons(false);
              }}
              hasVariationAddons={hasVariationAddons}
              onToggleVariationAddons={handleToggleVariationAddons}
              variations={variations}
              setVariations={setVariations}
              onRemoveVariation={(idx) => {
                setVariations((prev) => prev.filter((_, i) => i !== idx));
                setOverrideMap((prev) => shiftVarOverrideMapOnRemove(prev, idx));
              }}
            />
          )}

          {tab === 'addons' && (
            <VStack gap={3} width="100%">
              {hasVariations && hasVariationAddons ? (
                <VStack gap={2} width="100%">
                  <Banner
                    status="info"
                    title="Per-variant add-ons are enabled"
                    description="Edit each variant's add-ons on the Variations tab. Turn off 'Different add-ons per variant' to share one list across all sizes."
                  />
                  <HStack gap={2}>
                    <Button
                      label="Open Variations Tab"
                      size="sm"
                      variant="secondary"
                      onClick={() => setTab('variations')}
                    />
                  </HStack>
                </VStack>
              ) : (
                <>
                  <Text size="sm" color="secondary">
                    Simple add-on groups for this dish. Every variant shares these add-ons.
                  </Text>
                  <InlineAddonGroupsEditor
                    groups={addonGroups}
                    onChange={setAddonGroups}
                  />
                </>
              )}
            </VStack>
          )}

          {tab === 'combo' && itemType === 'COMBO' && (
            <ItemComboTab
              bundle={bundle}
              comboItemOptions={comboItemOptions}
              comboGroups={comboGroups}
              setComboGroups={setComboGroups}
            />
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
                label={isAvailable ? 'Available' : 'Unavailable'}
                value={isAvailable}
                onChange={setIsAvailable}
              />
              <ScheduleWindowsEditor
                windows={windows}
                onChange={setWindows}
                subtitle="Leave empty to follow category hours."
                defaultStart="12:00"
                defaultEnd="16:00"
              />
            </VStack>
          )}
        </FormLayout>
      </VStack>
    </FormDialog>
  );
}
