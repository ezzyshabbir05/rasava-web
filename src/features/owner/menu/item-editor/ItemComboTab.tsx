import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Plus, Trash2 } from 'lucide-react';
import type { CatalogBundleDto } from '../../../../lib/index.ts';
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
    <VStack gap={3} width="100%">
      <HStack justify="between" vAlign="center" width="100%">
        <Text size="sm" color="secondary">
          Define meal slots (e.g. Main Course, Beverage, Dessert). Component recipes deduct from inventory on sale.
        </Text>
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
                  onChange={(val) =>
                    setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, name: val } : x)))
                  }
                />
              </StackItem>
              <NumberInput
                label="Min"
                value={cg.min_select}
                min={0}
                onChange={(val) =>
                  setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, min_select: val ?? 1 } : x)))
                }
              />
              <NumberInput
                label="Max"
                value={cg.max_select}
                min={1}
                onChange={(val) =>
                  setComboGroups((prev) => prev.map((x, i) => (i === gi ? { ...x, max_select: val ?? 1 } : x)))
                }
              />
              <IconButton
                icon={<Icon icon={Trash2} size="sm" />}
                label="Remove slot"
                variant="ghost"
                size="sm"
                onClick={() => setComboGroups((prev) => prev.filter((_, i) => i !== gi))}
              />
            </HStack>

            {cg.items.map((ci, ii) => {
              const itemVars = bundle.menu_item_variations.filter(
                (v) => v.menu_item_id === ci.menu_item_id && v.is_active,
              );
              return (
                <HStack key={ii} gap={2} vAlign="end" width="100%" wrap="wrap">
                  <StackItem size="fill">
                    <Selector
                      label="Dish"
                      isLabelHidden={ii > 0}
                      options={comboItemOptions}
                      value={ci.menu_item_id}
                      onChange={(val) =>
                        val &&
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
                    />
                  </StackItem>
                  {itemVars.length > 0 && (
                    <Selector
                      label="Variation"
                      isLabelHidden={ii > 0}
                      options={[
                        { value: '', label: 'Default' },
                        ...itemVars.map((v) => ({ value: v.id, label: v.name })),
                      ]}
                      value={ci.menu_item_variation_id}
                      onChange={(val) =>
                        setComboGroups((prev) =>
                          prev.map((x, i) =>
                            i === gi
                              ? {
                                  ...x,
                                  items: x.items.map((it, j) =>
                                    j === ii ? { ...it, menu_item_variation_id: val ?? '' } : it,
                                  ),
                                }
                              : x,
                          ),
                        )
                      }
                    />
                  )}
                  <NumberInput
                    label="Extra (₹)"
                    isLabelHidden={ii > 0}
                    value={ci.price_delta_rupees}
                    min={0}
                    onChange={(val) =>
                      setComboGroups((prev) =>
                        prev.map((x, i) =>
                          i === gi
                            ? {
                                ...x,
                                items: x.items.map((it, j) =>
                                  j === ii ? { ...it, price_delta_rupees: val ?? 0 } : it,
                                ),
                              }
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
                          i === gi
                            ? { ...x, items: x.items.map((it, j) => (j === ii ? { ...it, is_default: val } : it)) }
                            : x,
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
              );
            })}

            <HStack gap={2}>
              <Button
                label="Add Choice"
                size="sm"
                variant="ghost"
                icon={<Icon icon={Plus} size="sm" />}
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
              />
            </HStack>
          </VStack>
        </Card>
      ))}
    </VStack>
  );
}
