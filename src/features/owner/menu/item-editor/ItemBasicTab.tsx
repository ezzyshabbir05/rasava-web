import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  UNIT_LABEL_OPTIONS,
} from '../../../../lib/index.ts';

export function ItemBasicTab({
  name,
  setName,
  categoryId,
  setCategoryId,
  categoryOptions,
  shortCode,
  setShortCode,
  dietaryType,
  setDietaryType,
  kitchenStation,
  setKitchenStation,
  stationOptions,
  itemType,
  setItemType,
  itemKind,
  setItemKind,
  tags,
  setTags,
  unitLabel,
  setUnitLabel,
  prepTimeMin,
  setPrepTimeMin,
  externalCode,
  setExternalCode,
  description,
  setDescription,
  imageUrl,
  setImageUrl,
  allowDecimals,
  setAllowDecimals,
  isFavorite,
  setIsFavorite,
}: {
  name: string;
  setName: (v: string) => void;
  categoryId: string;
  setCategoryId: (v: string) => void;
  categoryOptions: Array<{ value: string; label: string }>;
  shortCode: string;
  setShortCode: (v: string) => void;
  dietaryType: 'VEG' | 'NON_VEG' | 'EGG';
  setDietaryType: (v: 'VEG' | 'NON_VEG' | 'EGG') => void;
  kitchenStation: string;
  setKitchenStation: (v: string) => void;
  stationOptions: Array<{ value: string; label: string }>;
  itemType: 'SINGLE' | 'COMBO';
  setItemType: (v: 'SINGLE' | 'COMBO') => void;
  itemKind: 'PREPARED' | 'PACKAGED';
  setItemKind: (v: 'PREPARED' | 'PACKAGED') => void;
  tags: string[];
  setTags: (v: string[]) => void;
  unitLabel: string;
  setUnitLabel: (v: string) => void;
  prepTimeMin: number;
  setPrepTimeMin: (v: number) => void;
  externalCode: string;
  setExternalCode: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  allowDecimals: boolean;
  setAllowDecimals: (v: boolean) => void;
  isFavorite: boolean;
  setIsFavorite: (v: boolean) => void;
}) {
  const hasAdvancedValues = Boolean(
    prepTimeMin > 0 || externalCode.trim() || description.trim() || imageUrl.trim(),
  );

  return (
    <VStack gap={3} width="100%">
      <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} gap={3}>
        <TextInput
          label="Dish Name"
          isRequired
          placeholder="e.g. Paneer Butter Masala"
          value={name}
          onChange={setName}
        />
        <Selector
          label="Category"
          options={categoryOptions}
          value={categoryId}
          onChange={(v) => v && setCategoryId(v)}
        />
      </Grid>

      <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
        <TextInput
          label="Short Code"
          isOptional
          placeholder="e.g. 101"
          value={shortCode}
          onChange={setShortCode}
        />
        <Selector
          label="Dietary Type"
          options={DIETARY_OPTIONS}
          value={dietaryType}
          onChange={(v) => v && setDietaryType(v as 'VEG' | 'NON_VEG' | 'EGG')}
        />
        <Selector
          label="Kitchen Station"
          options={stationOptions}
          value={kitchenStation}
          onChange={(v) => v && setKitchenStation(v)}
        />
      </Grid>

      <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={3}>
        <VStack gap={1}>
          <Text size="sm" weight="medium">Item Type</Text>
          <SegmentedControl
            label="Item type"
            value={itemType}
            onChange={(v) => setItemType(v as 'SINGLE' | 'COMBO')}
          >
            <SegmentedControlItem value="SINGLE" label="Single Dish" />
            <SegmentedControlItem value="COMBO" label="Combo Meal" />
          </SegmentedControl>
        </VStack>
        <VStack gap={1}>
          <Text size="sm" weight="medium">Item Kind</Text>
          <SegmentedControl
            label="Item kind"
            value={itemKind}
            onChange={(v) => setItemKind(v as 'PREPARED' | 'PACKAGED')}
          >
            <SegmentedControlItem value="PREPARED" label="Prepared" />
            <SegmentedControlItem value="PACKAGED" label="Packaged" />
          </SegmentedControl>
        </VStack>
      </Grid>

      <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={3}>
        <MultiSelector
          label="Tags"
          placeholder="Jain, Vegan, Spicy, Bestseller..."
          options={MENU_TAG_OPTIONS}
          value={tags}
          onChange={setTags}
        />
        <Selector
          label="Unit"
          options={UNIT_LABEL_OPTIONS}
          value={unitLabel}
          onChange={(v) => v && setUnitLabel(v)}
        />
      </Grid>

      <HStack gap={4} wrap="wrap">
        <CheckboxInput
          label="Allow decimal quantities (e.g. 0.5 kg)"
          value={allowDecimals}
          onChange={setAllowDecimals}
        />
        <CheckboxInput
          label="Pin as Favorite on POS"
          value={isFavorite}
          onChange={setIsFavorite}
        />
      </HStack>

      <Collapsible
        trigger={<Text size="sm" weight="medium">Advanced &amp; optional display details</Text>}
        defaultIsOpen={hasAdvancedValues}
      >
        <VStack gap={3} width="100%">
          <Grid columns={{ minWidth: 160, max: 2, repeat: 'fit' }} gap={3}>
            <NumberInput
              label="Prep Time (min)"
              value={prepTimeMin}
              min={0}
              onChange={(v) => setPrepTimeMin(v ?? 0)}
            />
            <TextInput
              label="External Code / SKU"
              isOptional
              placeholder="Aggregator or ERP code"
              value={externalCode}
              onChange={setExternalCode}
            />
          </Grid>
          <TextInput label="Description" isOptional value={description} onChange={setDescription} />
          <TextInput label="Image URL" isOptional placeholder="https://..." value={imageUrl} onChange={setImageUrl} />
        </VStack>
      </Collapsible>
    </VStack>
  );
}
