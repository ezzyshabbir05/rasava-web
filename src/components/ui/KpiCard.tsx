import type { ComponentType, ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';

export interface KpiCardProps {
  label: string;
  value?: string;
  valueNode?: ReactNode;
  caption?: string;
  icon?: ComponentType<{ className?: string }>;
}

/**
 * Uniform KPI summary card used across Owner Overview, Billing, and Admin Overview.
 */
export function KpiCard({ label, value, valueNode, caption, icon }: KpiCardProps) {
  return (
    <Card padding={4}>
      <HStack gap={3} vAlign="center" width="100%">
        {icon && <Icon icon={icon} size="md" color="secondary" />}
        <VStack gap={0.5}>
          <Text type="supporting" size="xsm" color="secondary">
            {label}
          </Text>
          {valueNode !== undefined ? (
            valueNode
          ) : (
            <Heading level={4}>{value ?? '—'}</Heading>
          )}
          {caption && (
            <Text type="supporting" size="xsm" color="secondary">
              {caption}
            </Text>
          )}
        </VStack>
      </HStack>
    </Card>
  );
}
