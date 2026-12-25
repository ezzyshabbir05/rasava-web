import type { ReactNode } from 'react';
import { HStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Heading } from '@astryxdesign/core/Text';

export interface WorkspaceHeaderProps {
  title: string;
  endContent?: ReactNode;
}

export function WorkspaceHeader({ title, endContent }: WorkspaceHeaderProps) {
  return (
    <Section variant="transparent" paddingInline={4} paddingBlock={2} dividers={['bottom']}>
      <HStack justify="between" vAlign="center" width="100%" gap={2} wrap="wrap">
        <Heading level={4} weight="semibold">
          {title}
        </Heading>
        {endContent}
      </HStack>
    </Section>
  );
}
