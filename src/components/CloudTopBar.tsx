import type { ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack } from '@astryxdesign/core/Layout';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { RasavaLogo } from '../icons.tsx';
import { ThemeToggleButton } from '../lib/theme.tsx';

export function CloudTopBar({
  subtitle,
  contextLabel,
  contextVariant = 'neutral',
  endContent,
}: {
  subtitle?: string;
  contextLabel?: string;
  contextVariant?: 'info' | 'warning' | 'success' | 'neutral' | 'error';
  endContent?: ReactNode;
}) {
  return (
    <Section variant="transparent" paddingInline={3} paddingBlock={2} aria-label="Application topbar">
      <HStack justify="between" vAlign="center" width="100%">
        <HStack gap={2} vAlign="center">
          <NavIcon icon={<Icon icon={RasavaLogo} size="sm" />} />
          <Heading level={5} weight="bold">
            Rasava{' '}
            <Text display="inline" weight="normal" color="secondary">
              {subtitle ?? 'Cloud'}
            </Text>
          </Heading>
        </HStack>

        <HStack gap={2} vAlign="center">
          {contextLabel && (
            contextVariant === 'neutral' ? (
              <Text size="sm" color="secondary">{contextLabel}</Text>
            ) : (
              <Badge label={contextLabel} variant={contextVariant} />
            )
          )}
          {endContent}
          <ThemeToggleButton size="sm" variant="ghost" />
        </HStack>
      </HStack>
    </Section>
  );
}
