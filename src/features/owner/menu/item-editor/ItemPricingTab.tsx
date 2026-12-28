import { InfoIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatINR, type FloorSectionDto, type TaxGroupDto } from '@/lib/index';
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
    <div className="space-y-4">
      {hasVariations ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Prices configured per variation</AlertTitle>
          <AlertDescription>
            {validVarPrices.length > 0
              ? `Current variation range: ${
                  minVarPrice === maxVarPrice
                    ? formatINR(minVarPrice)
                    : `${formatINR(minVarPrice)} – ${formatINR(maxVarPrice)}`
                }. Base price is ignored while variations are enabled.`
              : 'Add variations on the Variations tab to set prices.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="item-base-price">Base Price (₹)</Label>
          <Input
            id="item-base-price"
            type="number"
            min={0}
            step="0.01"
            disabled={hasVariations}
            value={basePriceRupees}
            onChange={(e) => setBasePriceRupees(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="item-packing-charge">Packing Charge (₹)</Label>
          <Input
            id="item-packing-charge"
            type="number"
            min={0}
            step="0.01"
            value={containerRupees}
            onChange={(e) => setContainerRupees(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Packing Mode</Label>
          <Select
            value={containerMode}
            onValueChange={(v) => setContainerMode(v as 'PER_ITEM' | 'FLAT')}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PER_ITEM">Per Item Qty</SelectItem>
              <SelectItem value="FLAT">Flat per Line</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Tax Group</Label>
          <Select
            value={taxGroupId || '__DEFAULT__'}
            onValueChange={(v) => setTaxGroupId(v === '__DEFAULT__' ? '' : v)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__DEFAULT__">Outlet Default / Exempt</SelectItem>
              {taxGroups.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Tax Pricing Mode</Label>
          <Select
            value={taxInclusiveMode}
            onValueChange={(v) => setTaxInclusiveMode(v as 'DEFAULT' | 'INCLUSIVE' | 'EXCLUSIVE')}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DEFAULT">Use Outlet Default</SelectItem>
              <SelectItem value="INCLUSIVE">Tax Inclusive</SelectItem>
              <SelectItem value="EXCLUSIVE">Tax Exclusive</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="item-hsn">HSN / SAC Code</Label>
          <Input
            id="item-hsn"
            placeholder="Optional"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-6 pt-1">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={isDiscountable}
            onCheckedChange={(v) => setIsDiscountable(v === true)}
          />
          <span>Allow bill discounts on this item</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={isOpenPrice}
            onCheckedChange={(v) => setIsOpenPrice(v === true)}
          />
          <span>Open price (cashier enters price at POS)</span>
        </label>
      </div>

      {sections.length > 0 || CHANNELS.length > 0 ? (
        <Card className="bg-muted/20 py-4 shadow-none">
          <CardHeader className="px-4 pb-2">
            <CardTitle className="text-sm">Area &amp; Channel Prices (Optional Overrides)</CardTitle>
            <CardDescription className="text-xs">
              Leave blank to use the base or variation price.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-4">
            {overrideTargets.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Add variations on the Variations tab to configure per-variation area/channel prices.
              </p>
            ) : (
              overrideTargets.map((target) => (
                <div key={target.key} className="space-y-2">
                  <p className="text-sm font-medium">{target.label}</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {sections.map((s) => {
                      const k = `${target.key}:section:${s.id}`;
                      return (
                        <div key={k} className="space-y-1">
                          <Label htmlFor={k} className="text-xs">
                            {s.name}
                          </Label>
                          <Input
                            id={k}
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="Default"
                            value={overrideMap[k] ?? ''}
                            onChange={(e) =>
                              setOverrideMap((prev) => ({ ...prev, [k]: e.target.value }))
                            }
                          />
                        </div>
                      );
                    })}
                    {CHANNELS.map((c) => {
                      const k = `${target.key}:channel:${c.code}`;
                      return (
                        <div key={k} className="space-y-1">
                          <Label htmlFor={k} className="text-xs">
                            {c.label}
                          </Label>
                          <Input
                            id={k}
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="Default"
                            value={overrideMap[k] ?? ''}
                            onChange={(e) =>
                              setOverrideMap((prev) => ({ ...prev, [k]: e.target.value }))
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
