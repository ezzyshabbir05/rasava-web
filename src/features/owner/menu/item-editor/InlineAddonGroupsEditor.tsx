import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  Trash2Icon,
} from '@/components/icons';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  SELECTION_RULE_OPTIONS,
  moveArrayItem,
  validateEditableAddonGroup,
  type EditableAddonGroup,
  type SelectionRule,
} from './editor-types.ts';

export function InlineAddonGroupsEditor({
  groups,
  onChange,
  emptyMessage = 'No add-ons yet. Add a group like "Extra Toppings" or "Choice of Bread".',
}: {
  groups: EditableAddonGroup[];
  onChange: (next: EditableAddonGroup[]) => void;
  emptyMessage?: string;
}) {
  function updateGroup(idx: number, patch: Partial<EditableAddonGroup>) {
    onChange(groups.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
  }

  function updateOption(
    groupIdx: number,
    optIdx: number,
    patch: Partial<EditableAddonGroup['items'][number]>,
  ) {
    onChange(
      groups.map((g, gi) =>
        gi === groupIdx
          ? { ...g, items: g.items.map((it, ii) => (ii === optIdx ? { ...it, ...patch } : it)) }
          : g,
      ),
    );
  }

  return (
    <div className="space-y-3">
      {groups.length === 0 ? (
        <p className="text-muted-foreground text-sm">{emptyMessage}</p>
      ) : null}

      {groups.map((g, gi) => {
        const validationError = validateEditableAddonGroup(g);
        return (
          <Card key={g.id ?? `new-${gi}`} className="bg-muted/20 py-4 shadow-none">
            <CardContent className="space-y-3 px-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-44 flex-1 space-y-1">
                  <Label htmlFor={`addon-group-name-${gi}`} className="text-xs">
                    Group Name
                  </Label>
                  <Input
                    id={`addon-group-name-${gi}`}
                    placeholder="e.g. Extra Toppings"
                    value={g.name}
                    onChange={(e) => updateGroup(gi, { name: e.target.value })}
                  />
                </div>
                <div className="w-44 space-y-1">
                  <Label className="text-xs">Selection Rule</Label>
                  <Select
                    value={g.rule}
                    onValueChange={(val) => updateGroup(gi, { rule: val as SelectionRule })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SELECTION_RULE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move group up"
                    disabled={gi === 0}
                    onClick={() => onChange(moveArrayItem(groups, gi, gi - 1))}
                  >
                    <ArrowUpIcon className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move group down"
                    disabled={gi === groups.length - 1}
                    onClick={() => onChange(moveArrayItem(groups, gi, gi + 1))}
                  >
                    <ArrowDownIcon className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove add-on group"
                    onClick={() => onChange(groups.filter((_, i) => i !== gi))}
                  >
                    <Trash2Icon className="text-muted-foreground size-4" />
                  </Button>
                </div>
              </div>

              {validationError ? (
                <Alert variant="destructive" className="py-2">
                  <AlertTriangleIcon />
                  <AlertTitle className="text-xs font-medium">{validationError}</AlertTitle>
                </Alert>
              ) : null}

              <div className="space-y-2">
                {g.items.map((opt, oi) => (
                  <div
                    key={opt.id ?? `opt-${gi}-${oi}`}
                    className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_110px_auto_auto]"
                  >
                    <div className="space-y-1">
                      {oi === 0 ? (
                        <Label htmlFor={`addon-opt-${gi}-${oi}`} className="text-xs">
                          Option
                        </Label>
                      ) : null}
                      <Input
                        id={`addon-opt-${gi}-${oi}`}
                        placeholder="e.g. Extra Cheese"
                        value={opt.name}
                        onChange={(e) => updateOption(gi, oi, { name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      {oi === 0 ? (
                        <Label htmlFor={`addon-price-${gi}-${oi}`} className="text-xs">
                          Price (₹)
                        </Label>
                      ) : null}
                      <Input
                        id={`addon-price-${gi}-${oi}`}
                        type="number"
                        min={0}
                        step="0.01"
                        value={opt.price_rupees}
                        onChange={(e) =>
                          updateOption(gi, oi, { price_rupees: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </div>
                    <div className="flex h-9 items-center gap-2 px-1">
                      <Switch
                        size="sm"
                        checked={opt.is_available}
                        onCheckedChange={(checked) => updateOption(gi, oi, { is_available: checked })}
                        aria-label={`Toggle ${opt.name || 'option'} availability`}
                      />
                      <span className="text-muted-foreground text-xs whitespace-nowrap">
                        {opt.is_available ? 'In stock' : 'Out'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove option"
                      onClick={() => updateGroup(gi, { items: g.items.filter((_, i) => i !== oi) })}
                    >
                      <Trash2Icon className="text-muted-foreground size-4" />
                    </Button>
                  </div>
                ))}

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="-ml-2"
                  onClick={() =>
                    updateGroup(gi, {
                      items: [
                        ...g.items,
                        {
                          name: '',
                          dietary_type: 'VEG',
                          price_rupees: 0,
                          is_default: false,
                          is_available: true,
                          is_active: true,
                        },
                      ],
                    })
                  }
                >
                  <PlusIcon />
                  Add Option
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() =>
          onChange([
            ...groups,
            {
              name: '',
              rule: 'opt_multi',
              is_active: true,
              items: [
                {
                  name: '',
                  dietary_type: 'VEG',
                  price_rupees: 0,
                  is_default: false,
                  is_available: true,
                  is_active: true,
                },
              ],
            },
          ])
        }
      >
        <PlusIcon />
        Add Add-on Group
      </Button>
    </div>
  );
}
