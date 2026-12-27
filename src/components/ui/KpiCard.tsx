import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';

export interface KpiCardProps {
  label: string;
  value?: string;
  valueNode?: ReactNode;
  caption?: string;
}

export function KpiCard({ label, value, valueNode, caption }: KpiCardProps) {
  return (
    <Card padding={4}>
      <VStack gap={1}>
        <Text type="supporting" size="xsm" color="secondary">
          {label}
        </Text>
        {valueNode !== undefined ? (
          valueNode
        ) : (
          <Heading level={3}>
            <Text display="inline" hasTabularNumbers>{value ?? '—'}</Text>
          </Heading>
        )}
        {caption && (
          <Text type="supporting" size="xsm" color="secondary">
            {caption}
          </Text>
        )}
      </VStack>
    </Card>
  );
}
