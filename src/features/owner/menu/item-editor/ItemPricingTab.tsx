import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  formatINR,
  type FloorSectionDto,
  type TaxGroupDto,
} from '../../../../lib/index.ts';
import type { EditableVariation } from './editor-types.ts';

const CHANNELS = [
  { code: 'TAKEAWAY', label: 'Takeaway' },
  { code: 'DELIVERY', label: 'Delivery' },
];

export function ItemPricingTab({
  hasVariations,
  variations,
  basePriceRupees,
  setBasePriceRupees,
  containerRupees,
  setContainerRupees,
  containerMode,
  setContainerMode,
  taxGroupId,
  setTaxGroupId,
  taxGroups,
  taxInclusiveMode,
  setTaxInclusiveMode,
  hsnCode,
  setHsnCode,
  isDiscountable,
  setIsDiscountable,
  isOpenPrice,
  setIsOpenPrice,
  sections,
  overrideMap,
  setOverrideMap,
}: {
  hasVariations: boolean;
  variations: EditableVariation[];
  basePriceRupees: number;
  setBasePriceRupees: (v: number) => void;
  containerRupees: number;
  setContainerRupees: (v: number) => void;
  containerMode: 'PER_ITEM' | 'FLAT';
  setContainerMode: (v: 'PER_ITEM' | 'FLAT') => void;
  taxGroupId: string;
  setTaxGroupId: (v: string) => void;
  taxGroups: TaxGroupDto[];
  taxInclusiveMode: 'DEFAULT' | 'INCLUSIVE' | 'EXCLUSIVE';
  setTaxInclusiveMode: (v: 'DEFAULT' | 'INCLUSIVE' | 'EXCLUSIVE') => void;
  hsnCode: string;
  setHsnCode: (v: string) => void;
  isDiscountable: boolean;
  setIsDiscountable: (v: boolean) => void;
  isOpenPrice: boolean;
  setIsOpenPrice: (v: boolean) => void;
  sections: FloorSectionDto[];
  overrideMap: Record<string, string>;
  setOverrideMap: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
}) {
  const validVarPrices = variations
    .filter((v) => v.name.trim().length > 0)
    .map((v) => Math.max(0, Math.round((Number(v.price_rupees) || 0) * 100)));
  const minVarPrice = validVarPrices.length > 0 ? Math.min(...validVarPrices) : 0;
  const maxVarPrice = validVarPrices.length > 0 ? Math.max(...validVarPrices) : 0;

  const overrideTargets = !hasVariations
    ? [{ key: 'base', label: 'Base Price' }]
    : variations.map((v, idx) => ({
        key: `varIdx:${idx}`,
        label: v.name.trim() || `Variation #${idx + 1}`,
      }));

  return (
    <VStack gap={3} width="100%">
      {hasVariations && (
        <Banner
          status="info"
          title="Prices configured per variation"
          description={
            validVarPrices.length > 0
              ? `Current variation range: ${minVarPrice === maxVarPrice ? formatINR(minVarPrice) : `${formatINR(minVarPrice)} – ${formatINR(maxVarPrice)}`}. Base price is ignored while variations are enabled.`
              : 'Add variations on the Variations tab to set prices.'
          }
        />
      )}

      <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
        <NumberInput
          label="Base Price (₹)"
          value={basePriceRupees}
          min={0}
          isDisabled={hasVariations}
          onChange={(v) => setBasePriceRupees(v ?? 0)}
        />
        <NumberInput
          label="Packing Charge (₹)"
          value={containerRupees}
          min={0}
          onChange={(v) => setContainerRupees(v ?? 0)}
        />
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
          options={[
            { value: '', label: 'Outlet Default / Exempt' },
            ...taxGroups.map((t) => ({ value: t.id, label: t.name })),
          ]}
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
        <CheckboxInput
          label="Allow bill discounts on this item"
          value={isDiscountable}
          onChange={setIsDiscountable}
        />
        <CheckboxInput
          label="Open price (cashier enters price at POS)"
          value={isOpenPrice}
          onChange={setIsOpenPrice}
        />
      </HStack>

      {(sections.length > 0 || CHANNELS.length > 0) && (
        <Card variant="muted" padding={3}>
          <VStack gap={2} width="100%">
            <Text weight="semibold" size="sm">Area &amp; Channel Prices (Optional Overrides)</Text>
            <Text size="xsm" color="secondary">
              Leave blank to use the base or variation price.
            </Text>
            {overrideTargets.length === 0 ? (
              <Text size="sm" color="secondary">
                Add variations on the Variations tab to configure per-variation area/channel prices.
              </Text>
            ) : (
              overrideTargets.map((target) => (
                <VStack key={target.key} gap={2} width="100%">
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
              ))
            )}
          </VStack>
        </Card>
      )}
    </VStack>
  );
}
