import { ChevronDownIcon, PlusIcon, Trash2Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { EditableVariation } from './editor-types.ts';
import { InlineAddonGroupsEditor } from './InlineAddonGroupsEditor.tsx';

export function ItemVariationsTab({
  hasVariations,
  setHasVariations,
  hasVariationAddons,
  onToggleVariationAddons,
  variations,
  setVariations,
  onRemoveVariation,
}: {
  hasVariations: boolean;
  setHasVariations: (v: boolean) => void;
  hasVariationAddons: boolean;
  onToggleVariationAddons: (v: boolean) => void;
  variations: EditableVariation[];
  setVariations: (updater: (prev: EditableVariation[]) => EditableVariation[]) => void;
  onRemoveVariation: (idx: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-muted/20 flex flex-wrap items-center gap-6 rounded-lg border p-3">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Switch checked={hasVariations} onCheckedChange={setHasVariations} />
          <span>This dish has multiple variants (e.g. Half / Full, Regular / Large)</span>
        </label>
        {hasVariations ? (
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <Switch checked={hasVariationAddons} onCheckedChange={onToggleVariationAddons} />
            <span>Different add-ons per variant</span>
          </label>
        ) : null}
      </div>

      {hasVariations ? (
        <>
          <p className="text-muted-foreground text-xs">
            {hasVariationAddons
              ? 'Each variant has its own add-ons below. Leave a variant empty to allow no add-ons for that size.'
              : 'Add each size or portion with its price. All variants share the dish’s add-ons.'}
          </p>

          {!hasVariationAddons ? (
            <Card className="bg-muted/20 py-4 shadow-none">
              <CardContent className="space-y-3 px-4">
                {variations.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No variants yet. Click &quot;Add Variant&quot; below.
                  </p>
                ) : null}

                {variations.map((v, idx) => (
                  <div
                    key={v.id ?? `var-${idx}`}
                    className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_110px_110px_auto_auto_auto]"
                  >
                    <div className="space-y-1">
                      {idx === 0 ? (
                        <Label htmlFor={`var-name-${idx}`} className="text-xs">
                          Variant Name
                        </Label>
                      ) : null}
                      <Input
                        id={`var-name-${idx}`}
                        placeholder="e.g. Regular, Medium, Large"
                        value={v.name}
                        onChange={(e) =>
                          setVariations((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      {idx === 0 ? (
                        <Label htmlFor={`var-price-${idx}`} className="text-xs">
                          Price (₹)
                        </Label>
                      ) : null}
                      <Input
                        id={`var-price-${idx}`}
                        type="number"
                        min={0}
                        step="0.01"
                        value={v.price_rupees}
                        onChange={(e) =>
                          setVariations((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, price_rupees: Math.max(0, Number(e.target.value) || 0) } : x,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      {idx === 0 ? (
                        <Label htmlFor={`var-code-${idx}`} className="text-xs">
                          Short Code
                        </Label>
                      ) : null}
                      <Input
                        id={`var-code-${idx}`}
                        placeholder="Optional"
                        value={v.short_code}
                        onChange={(e) =>
                          setVariations((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, short_code: e.target.value } : x)),
                          )
                        }
                      />
                    </div>
                    <label className="flex h-9 cursor-pointer items-center gap-1.5 px-1 text-xs">
                      <Checkbox
                        checked={v.is_default}
                        onCheckedChange={(checked) =>
                          setVariations((prev) =>
                            prev.map((x, i) => ({
                              ...x,
                              is_default: i === idx ? checked === true : checked === true ? false : x.is_default,
                            })),
                          )
                        }
                      />
                      <span>Default</span>
                    </label>
                    <div className="flex h-9 items-center gap-1.5 px-1">
                      <Switch
                        size="sm"
                        checked={v.is_available}
                        onCheckedChange={(checked) =>
                          setVariations((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, is_available: checked } : x)),
                          )
                        }
                        aria-label={`Toggle ${v.name || `variant ${idx + 1}`} availability`}
                      />
                      <span className="text-muted-foreground text-xs whitespace-nowrap">
                        {v.is_available ? 'In stock' : 'Out'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove variant"
                      onClick={() => onRemoveVariation(idx)}
                    >
                      <Trash2Icon className="text-muted-foreground size-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {variations.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No variants yet. Click &quot;Add Variant&quot; below.
                </p>
              ) : null}

              {variations.map((v, idx) => (
                <Card key={v.id ?? `var-${idx}`} className="bg-muted/20 py-4 shadow-none">
                  <CardContent className="space-y-3 px-4">
                    <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_110px_110px_auto_auto_auto]">
                      <div className="space-y-1">
                        <Label htmlFor={`pvar-name-${idx}`} className="text-xs">
                          Variant Name
                        </Label>
                        <Input
                          id={`pvar-name-${idx}`}
                          placeholder="e.g. Regular, Medium, Large"
                          value={v.name}
                          onChange={(e) =>
                            setVariations((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`pvar-price-${idx}`} className="text-xs">
                          Price (₹)
                        </Label>
                        <Input
                          id={`pvar-price-${idx}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={v.price_rupees}
                          onChange={(e) =>
                            setVariations((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, price_rupees: Math.max(0, Number(e.target.value) || 0) } : x,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`pvar-code-${idx}`} className="text-xs">
                          Short Code
                        </Label>
                        <Input
                          id={`pvar-code-${idx}`}
                          placeholder="Optional"
                          value={v.short_code}
                          onChange={(e) =>
                            setVariations((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, short_code: e.target.value } : x)),
                            )
                          }
                        />
                      </div>
                      <label className="flex h-9 cursor-pointer items-center gap-1.5 px-1 text-xs">
                        <Checkbox
                          checked={v.is_default}
                          onCheckedChange={(checked) =>
                            setVariations((prev) =>
                              prev.map((x, i) => ({
                                ...x,
                                is_default: i === idx ? checked === true : checked === true ? false : x.is_default,
                              })),
                            )
                          }
                        />
                        <span>Default</span>
                      </label>
                      <div className="flex h-9 items-center gap-1.5 px-1">
                        <Switch
                          size="sm"
                          checked={v.is_available}
                          onCheckedChange={(checked) =>
                            setVariations((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, is_available: checked } : x)),
                            )
                          }
                          aria-label={`Toggle ${v.name || `variant ${idx + 1}`} availability`}
                        />
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {v.is_available ? 'In stock' : 'Out'}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove variant"
                        onClick={() => onRemoveVariation(idx)}
                      >
                        <Trash2Icon className="text-muted-foreground size-4" />
                      </Button>
                    </div>

                    <Collapsible defaultOpen={v.addon_groups.length > 0}>
                      <CollapsibleTrigger asChild>
                        <Button type="button" variant="ghost" size="sm" className="-ml-2 gap-1.5">
                          <ChevronDownIcon className="size-4" />
                          Add-ons for {v.name.trim() || `Variant #${idx + 1}`} ({v.addon_groups.length})
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="pt-2">
                        <InlineAddonGroupsEditor
                          groups={v.addon_groups}
                          emptyMessage="No add-ons for this variant (leave empty if none allowed)."
                          onChange={(nextGroups) =>
                            setVariations((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, addon_groups: nextGroups } : x)),
                            )
                          }
                        />
                      </CollapsibleContent>
                    </Collapsible>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setVariations((prev) => [
                ...prev,
                {
                  name: '',
                  short_code: '',
                  price_rupees: 0,
                  is_default: prev.length === 0,
                  is_available: true,
                  addon_groups: [],
                },
              ])
            }
          >
            <PlusIcon />
            Add Variant
          </Button>
        </>
      ) : null}
    </div>
  );
}
