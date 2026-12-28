import { ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  DIETARY_OPTIONS,
  MENU_TAG_OPTIONS,
  UNIT_LABEL_OPTIONS,
} from '@/lib/index';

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
  const [advancedOpen, setAdvancedOpen] = useState(
    Boolean(prepTimeMin > 0 || externalCode.trim() || description.trim() || imageUrl.trim()),
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="item-name">Dish Name</Label>
          <Input
            id="item-name"
            required
            placeholder="e.g. Paneer Butter Masala"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categoryOptions.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="item-short-code">Short Code</Label>
          <Input
            id="item-short-code"
            placeholder="e.g. 101"
            value={shortCode}
            onChange={(e) => setShortCode(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Dietary Type</Label>
          <Select
            value={dietaryType}
            onValueChange={(v) => setDietaryType(v as 'VEG' | 'NON_VEG' | 'EGG')}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIETARY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Kitchen Station</Label>
          <Select value={kitchenStation} onValueChange={setKitchenStation}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stationOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Item Type</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            value={itemType}
            onValueChange={(v) => {
              if (v) setItemType(v as 'SINGLE' | 'COMBO');
            }}
            className="w-full"
          >
            <ToggleGroupItem value="SINGLE" className="flex-1">
              Single Dish
            </ToggleGroupItem>
            <ToggleGroupItem value="COMBO" className="flex-1">
              Combo Meal
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="space-y-1.5">
          <Label>Item Kind</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            value={itemKind}
            onValueChange={(v) => {
              if (v) setItemKind(v as 'PREPARED' | 'PACKAGED');
            }}
            className="w-full"
          >
            <ToggleGroupItem value="PREPARED" className="flex-1">
              Prepared
            </ToggleGroupItem>
            <ToggleGroupItem value="PACKAGED" className="flex-1">
              Packaged
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="space-y-1.5">
          <Label>Unit</Label>
          <Select value={unitLabel} onValueChange={setUnitLabel}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIT_LABEL_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Tags</Label>
        <ToggleGroup
          type="multiple"
          variant="outline"
          size="sm"
          value={tags}
          onValueChange={setTags}
          className="flex-wrap"
        >
          {MENU_TAG_OPTIONS.map((tag) => (
            <ToggleGroupItem key={tag.value} value={tag.value}>
              {tag.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-wrap gap-6 pt-1">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={allowDecimals}
            onCheckedChange={(v) => setAllowDecimals(v === true)}
          />
          <span>Allow decimal quantities (e.g. 0.5 kg)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={isFavorite}
            onCheckedChange={(v) => setIsFavorite(v === true)}
          />
          <span>Pin as Favorite on POS</span>
        </label>
      </div>

      <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
        <CollapsibleTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="-ml-2 gap-1.5">
            <ChevronDownIcon
              className={`size-4 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
            />
            Advanced &amp; optional display details
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 pt-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-prep-time">Prep Time (min)</Label>
              <Input
                id="item-prep-time"
                type="number"
                min={0}
                value={prepTimeMin}
                onChange={(e) => setPrepTimeMin(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-ext-code">External Code / SKU</Label>
              <Input
                id="item-ext-code"
                placeholder="Aggregator or ERP code"
                value={externalCode}
                onChange={(e) => setExternalCode(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-desc">Description</Label>
            <Textarea
              id="item-desc"
              rows={2}
              placeholder="Optional description shown on menu"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-image">Image URL</Label>
            <Input
              id="item-image"
              placeholder="https://..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
