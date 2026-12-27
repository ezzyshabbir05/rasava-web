import type { ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack } from '@astryxdesign/core/Layout';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { RasavaLogo } from '../icons.tsx';
import { ThemeToggleButton } from '../lib/theme.tsx';

/**
 * Browser counterpart of `pos-desktop`'s `WindowTitleBar` rendered in `AppShell.topNav`
 * (and reused in `SetupWizardPage`) for exact visual parity across Rasava Orbit and Rasava Cloud.
 */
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
    <Section variant="transparent" paddingInline={2} paddingBlock={2} aria-label="Application topbar">
      <HStack justify="between" vAlign="center" width="100%">
        <HStack gap={2} vAlign="center">
          <NavIcon icon={<Icon icon={RasavaLogo} size="md" />} style={{ width: 32, height: 32 }} />
          <Text type="large" size="xl" weight="bold">
            Rasava{' '}
            <Text display="inline" type="large" size="xl" weight="normal" color="secondary">
              {subtitle ?? 'Cloud'}
            </Text>
          </Text>
        </HStack>

        <HStack gap={1.5} vAlign="center">
          {contextLabel && <Badge label={contextLabel} variant={contextVariant} />}
          {endContent}
          <ThemeToggleButton size="sm" variant="ghost" />
        </HStack>
      </HStack>
    </Section>
  );
}
