import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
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
    <VStack gap={3} width="100%">
      {groups.length === 0 && (
        <Text size="sm" color="secondary">{emptyMessage}</Text>
      )}

      {groups.map((g, gi) => {
        const validationError = validateEditableAddonGroup(g);
        return (
          <Card key={g.id ?? `new-${gi}`} variant="muted" padding={3}>
            <VStack gap={2} width="100%">
              <HStack gap={2} vAlign="end" wrap="wrap" width="100%">
                <StackItem size="fill">
                  <TextInput
                    label="Group Name"
                    placeholder="e.g. Extra Toppings"
                    value={g.name}
                    onChange={(val) => updateGroup(gi, { name: val })}
                  />
                </StackItem>
                <Selector
                  label="Selection"
                  options={SELECTION_RULE_OPTIONS}
                  value={g.rule}
                  onChange={(val) => val && updateGroup(gi, { rule: val as SelectionRule })}
                />
                <HStack gap={0.5} vAlign="center">
                  <IconButton
                    icon={<Icon icon={ArrowUp} size="sm" />}
                    label="Move group up"
                    variant="ghost"
                    size="sm"
                    isDisabled={gi === 0}
                    onClick={() => onChange(moveArrayItem(groups, gi, gi - 1))}
                  />
                  <IconButton
                    icon={<Icon icon={ArrowDown} size="sm" />}
                    label="Move group down"
                    variant="ghost"
                    size="sm"
                    isDisabled={gi === groups.length - 1}
                    onClick={() => onChange(moveArrayItem(groups, gi, gi + 1))}
                  />
                  <IconButton
                    icon={<Icon icon={Trash2} size="sm" />}
                    label="Remove add-on group"
                    variant="ghost"
                    size="sm"
                    onClick={() => onChange(groups.filter((_, i) => i !== gi))}
                  />
                </HStack>
              </HStack>

              {validationError && <Banner status="warning" title={validationError} />}

              <VStack gap={2} width="100%">
                {g.items.map((opt, oi) => (
                  <HStack key={opt.id ?? `opt-${gi}-${oi}`} gap={2} vAlign="end" wrap="wrap" width="100%">
                    <StackItem size="fill">
                      <TextInput
                        label="Option"
                        isLabelHidden={oi > 0}
                        placeholder="e.g. Extra Cheese"
                        value={opt.name}
                        onChange={(val) => updateOption(gi, oi, { name: val })}
                      />
                    </StackItem>
                    <NumberInput
                      label="Price (₹)"
                      isLabelHidden={oi > 0}
                      value={opt.price_rupees}
                      min={0}
                      onChange={(val) => updateOption(gi, oi, { price_rupees: val ?? 0 })}
                    />
                    <Switch
                      label={opt.is_available ? 'In stock' : 'Out'}
                      value={opt.is_available}
                      onChange={(checked) => updateOption(gi, oi, { is_available: checked })}
                    />
                    <IconButton
                      icon={<Icon icon={Trash2} size="sm" />}
                      label="Remove option"
                      variant="ghost"
                      size="sm"
                      onClick={() => updateGroup(gi, { items: g.items.filter((_, i) => i !== oi) })}
                    />
                  </HStack>
                ))}
                <HStack gap={2}>
                  <Button
                    label="Add Option"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={Plus} size="sm" />}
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
                  />
                </HStack>
              </VStack>
            </VStack>
          </Card>
        );
      })}

      <HStack gap={2}>
        <Button
          label="Add Add-on Group"
          size="sm"
          variant="secondary"
          icon={<Icon icon={Plus} size="sm" />}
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
        />
      </HStack>
    </VStack>
  );
}
