import { PlusIcon, Trash2Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import type { CatalogBundleDto } from '@/lib/index';
import type { EditableComboGroup } from './editor-types.ts';

export function ItemComboTab({
  bundle,
  comboItemOptions,
  comboGroups,
  setComboGroups,
}: {
  bundle: CatalogBundleDto;
  comboItemOptions: Array<{ value: string; label: string }>;
  comboGroups: EditableComboGroup[];
  setComboGroups: (updater: (prev: EditableComboGroup[]) => EditableComboGroup[]) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          Define meal slots (e.g. Main Course, Beverage, Dessert). Component recipes deduct from
          inventory on sale.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={comboItemOptions.length === 0}
          onClick={() =>
            setComboGroups((prev) => [...prev, { name: '', min_select: 1, max_select: 1, items: [] }])
          }
        >
          <PlusIcon />
          Add Slot
        </Button>
      </div>

      {comboItemOptions.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border p-3 text-sm">
          Create at least one active single dish in this outlet first to use it as a combo choice.
        </p>
      ) : null}

      {comboGroups.map((cg, gi) => (
        <Card key={gi} className="bg-muted/20 py-4 shadow-none">
          <CardContent className="space-y-3 px-4">
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_90px_90px_auto]">
              <div className="space-y-1">
                <Label htmlFor={`combo-slot-${gi}`} className="text-xs">
                  Slot Name
                </Label>
                <Input
                  id={`combo-slot-${gi}`}
                  placeholder="e.g. Choose Main"
                  value={cg.name}
                  onChange={(e) =>
                    setComboGroups((prev) =>
                      prev.map((x, i) => (i === gi ? { ...x, name: e.target.value } : x)),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`combo-min-${gi}`} className="text-xs">
                  Min
                </Label>
                <Input
                  id={`combo-min-${gi}`}
                  type="number"
                  min={0}
                  value={cg.min_select}
                  onChange={(e) =>
                    setComboGroups((prev) =>
                      prev.map((x, i) =>
                        i === gi ? { ...x, min_select: Math.max(0, Number(e.target.value) || 0) } : x,
                      ),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`combo-max-${gi}`} className="text-xs">
                  Max
                </Label>
                <Input
                  id={`combo-max-${gi}`}
                  type="number"
                  min={1}
                  value={cg.max_select}
                  onChange={(e) =>
                    setComboGroups((prev) =>
                      prev.map((x, i) =>
                        i === gi ? { ...x, max_select: Math.max(1, Number(e.target.value) || 1) } : x,
                      ),
                    )
                  }
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove combo slot"
                onClick={() => setComboGroups((prev) => prev.filter((_, i) => i !== gi))}
              >
                <Trash2Icon className="text-muted-foreground size-4" />
              </Button>
            </div>

            <div className="space-y-2">
              {cg.items.map((ci, ii) => {
                const itemVars = bundle.menu_item_variations.filter(
                  (v) => v.menu_item_id === ci.menu_item_id && v.is_active,
                );
                return (
                  <div
                    key={ii}
                    className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_100px_auto_auto]"
                  >
                    <div className="space-y-1">
                      {ii === 0 ? <Label className="text-xs">Dish</Label> : null}
                      <Select
                        value={ci.menu_item_id || undefined}
                        onValueChange={(val) =>
                          setComboGroups((prev) =>
                            prev.map((x, i) =>
                              i === gi
                                ? {
                                    ...x,
                                    items: x.items.map((it, j) =>
                                      j === ii ? { ...it, menu_item_id: val, menu_item_variation_id: '' } : it,
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select dish" />
                        </SelectTrigger>
                        <SelectContent>
                          {comboItemOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {itemVars.length > 0 ? (
                      <div className="w-36 space-y-1">
                        {ii === 0 ? <Label className="text-xs">Variation</Label> : null}
                        <Select
                          value={ci.menu_item_variation_id || '__DEFAULT__'}
                          onValueChange={(val) =>
                            setComboGroups((prev) =>
                              prev.map((x, i) =>
                                i === gi
                                  ? {
                                      ...x,
                                      items: x.items.map((it, j) =>
                                        j === ii
                                          ? { ...it, menu_item_variation_id: val === '__DEFAULT__' ? '' : val }
                                          : it,
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__DEFAULT__">Default</SelectItem>
                            {itemVars.map((v) => (
                              <SelectItem key={v.id} value={v.id}>
                                {v.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <div className="hidden sm:block" />
                    )}

                    <div className="space-y-1">
                      {ii === 0 ? (
                        <Label htmlFor={`combo-extra-${gi}-${ii}`} className="text-xs">
                          Extra (₹)
                        </Label>
                      ) : null}
                      <Input
                        id={`combo-extra-${gi}-${ii}`}
                        type="number"
                        min={0}
                        step="0.01"
                        value={ci.price_delta_rupees}
                        onChange={(e) =>
                          setComboGroups((prev) =>
                            prev.map((x, i) =>
                              i === gi
                                ? {
                                    ...x,
                                    items: x.items.map((it, j) =>
                                      j === ii
                                        ? { ...it, price_delta_rupees: Math.max(0, Number(e.target.value) || 0) }
                                        : it,
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                      />
                    </div>

                    <label className="flex h-9 cursor-pointer items-center gap-1.5 px-1 text-xs">
                      <Checkbox
                        checked={ci.is_default}
                        onCheckedChange={(val) =>
                          setComboGroups((prev) =>
                            prev.map((x, i) =>
                              i === gi
                                ? {
                                    ...x,
                                    items: x.items.map((it, j) =>
                                      j === ii ? { ...it, is_default: val === true } : it,
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                      />
                      <span>Default</span>
                    </label>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove combo choice"
                      onClick={() =>
                        setComboGroups((prev) =>
                          prev.map((x, i) =>
                            i === gi ? { ...x, items: x.items.filter((_, j) => j !== ii) } : x,
                          ),
                        )
                      }
                    >
                      <Trash2Icon className="text-muted-foreground size-4" />
                    </Button>
                  </div>
                );
              })}

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="-ml-2"
                disabled={comboItemOptions.length === 0}
                onClick={() =>
                  setComboGroups((prev) =>
                    prev.map((x, i) =>
                      i === gi
                        ? {
                            ...x,
                            items: [
                              ...x.items,
                              {
                                menu_item_id: comboItemOptions[0]?.value ?? '',
                                menu_item_variation_id: '',
                                price_delta_rupees: 0,
                                is_default: x.items.length === 0,
                              },
                            ],
                          }
                        : x,
                    ),
                  )
                }
              >
                <PlusIcon />
                Add Choice
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
