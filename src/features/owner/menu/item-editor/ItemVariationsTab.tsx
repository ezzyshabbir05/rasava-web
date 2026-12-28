import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Plus, Trash2 } from 'lucide-react';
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
    <VStack gap={3} width="100%">
      <HStack gap={4} wrap="wrap" vAlign="center">
        <Switch
          label="This dish has multiple variants (e.g. Half / Full, Regular / Large)"
          value={hasVariations}
          onChange={setHasVariations}
        />
        {hasVariations && (
          <Switch
            label="Different add-ons per variant"
            value={hasVariationAddons}
            onChange={onToggleVariationAddons}
          />
        )}
      </HStack>

      {hasVariations && (
        <>
          <Text size="xsm" color="secondary">
            {hasVariationAddons
              ? 'Each variant has its own add-ons below. Leave a variant empty to allow no add-ons for that size.'
              : 'Add each size or portion with its price. All variants share the dish\u2019s add-ons.'}
          </Text>

          {!hasVariationAddons ? (
            <Card variant="muted" padding={3}>
              <VStack gap={2} width="100%">
                {variations.length === 0 && (
                  <Text size="sm" color="secondary">
                    No variants yet. Click &quot;Add Variant&quot; below.
                  </Text>
                )}

                {variations.map((v, idx) => (
                  <HStack key={v.id ?? `var-${idx}`} gap={2} vAlign="end" wrap="wrap" width="100%">
                    <StackItem size="fill">
                      <TextInput
                        label="Variant Name"
                        isLabelHidden={idx > 0}
                        placeholder="e.g. Regular, Medium, Large"
                        value={v.name}
                        onChange={(val) =>
                          setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, name: val } : x)))
                        }
                      />
                    </StackItem>
                    <NumberInput
                      label="Price (₹)"
                      isLabelHidden={idx > 0}
                      value={v.price_rupees}
                      min={0}
                      onChange={(val) =>
                        setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, price_rupees: val ?? 0 } : x)))
                      }
                    />
                    <TextInput
                      label="Short Code"
                      isLabelHidden={idx > 0}
                      placeholder="Optional"
                      value={v.short_code}
                      onChange={(val) =>
                        setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, short_code: val } : x)))
                      }
                    />
                    <CheckboxInput
                      label="Default"
                      value={v.is_default}
                      onChange={(checked) =>
                        setVariations((prev) =>
                          prev.map((x, i) => ({
                            ...x,
                            is_default: i === idx ? checked : checked ? false : x.is_default,
                          })),
                        )
                      }
                    />
                    <Switch
                      label={v.is_available ? 'In stock' : 'Out'}
                      value={v.is_available}
                      onChange={(checked) =>
                        setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, is_available: checked } : x)))
                      }
                    />
                    <IconButton
                      icon={<Icon icon={Trash2} size="sm" />}
                      label="Remove variant"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveVariation(idx)}
                    />
                  </HStack>
                ))}
              </VStack>
            </Card>
          ) : (
            <VStack gap={3} width="100%">
              {variations.length === 0 && (
                <Text size="sm" color="secondary">
                  No variants yet. Click &quot;Add Variant&quot; below.
                </Text>
              )}

              {variations.map((v, idx) => (
                <Card key={v.id ?? `var-${idx}`} variant="muted" padding={3}>
                  <VStack gap={2} width="100%">
                    <HStack gap={2} vAlign="end" wrap="wrap" width="100%">
                      <StackItem size="fill">
                        <TextInput
                          label="Variant Name"
                          placeholder="e.g. Regular, Medium, Large"
                          value={v.name}
                          onChange={(val) =>
                            setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, name: val } : x)))
                          }
                        />
                      </StackItem>
                      <NumberInput
                        label="Price (₹)"
                        value={v.price_rupees}
                        min={0}
                        onChange={(val) =>
                          setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, price_rupees: val ?? 0 } : x)))
                        }
                      />
                      <TextInput
                        label="Short Code"
                        placeholder="Optional"
                        value={v.short_code}
                        onChange={(val) =>
                          setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, short_code: val } : x)))
                        }
                      />
                      <CheckboxInput
                        label="Default"
                        value={v.is_default}
                        onChange={(checked) =>
                          setVariations((prev) =>
                            prev.map((x, i) => ({
                              ...x,
                              is_default: i === idx ? checked : checked ? false : x.is_default,
                            })),
                          )
                        }
                      />
                      <Switch
                        label={v.is_available ? 'In stock' : 'Out'}
                        value={v.is_available}
                        onChange={(checked) =>
                          setVariations((prev) => prev.map((x, i) => (i === idx ? { ...x, is_available: checked } : x)))
                        }
                      />
                      <IconButton
                        icon={<Icon icon={Trash2} size="sm" />}
                        label="Remove variant"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemoveVariation(idx)}
                      />
                    </HStack>

                    <Collapsible
                      trigger={
                        <Text size="sm" weight="medium">
                          Add-ons for {v.name.trim() || `Variant #${idx + 1}`} ({v.addon_groups.length})
                        </Text>
                      }
                      defaultIsOpen={v.addon_groups.length > 0}
                    >
                      <InlineAddonGroupsEditor
                        groups={v.addon_groups}
                        emptyMessage="No add-ons for this variant (leave empty if none allowed)."
                        onChange={(nextGroups) =>
                          setVariations((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, addon_groups: nextGroups } : x)),
                          )
                        }
                      />
                    </Collapsible>
                  </VStack>
                </Card>
              ))}
            </VStack>
          )}

          <HStack gap={2}>
            <Button
              label="Add Variant"
              size="sm"
              variant="secondary"
              icon={<Icon icon={Plus} size="sm" />}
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
            />
          </HStack>
        </>
      )}
    </VStack>
  );
}
