import { useId } from 'react';
import { Center } from '@astryxdesign/core/Center';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';

export function LogoLoading({ label = 'Starting Rasava Orbit...' }: { label?: string }) {
  const gradientId = useId().replace(/:/g, '');
  const size = 48;

  return (
    <Center axis="both" height="100%">
      <VStack gap={3} hAlign="center">
        <svg
          viewBox="0 0 89 179"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Loading Rasava"
          role="img"
          width={size}
          height={size * 2}
          style={{ display: 'block', flexShrink: 0, pointerEvents: 'none' }}
        >
          <defs>
            <linearGradient id={`rasava-shimmer-${gradientId}`} x1="-150%" y1="0%" x2="50%" y2="35%">
              <stop offset="0%" stopColor="var(--color-accent-muted, #c4c4c8)" stopOpacity="1" />
              <stop offset="50%" stopColor="var(--color-accent, #1b1b1b)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--color-accent-muted, #c4c4c8)" stopOpacity="1" />
              <animate attributeName="x1" from="-150%" to="150%" dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="x2" from="50%" to="350%" dur="1.8s" repeatCount="indefinite" />
            </linearGradient>
          </defs>
          <path
            d="M0 6.72677C18.5 6.7268 82.9225 -3.27314 82.9225 50.7268C82.9225 104.727 11.5 83.7268 11.5 83.7268C11.5 83.7268 84 238.727 82.5 140.227"
            strokeWidth="12"
            stroke={`url(#rasava-shimmer-${gradientId})`}
            strokeLinecap="round"
          />
        </svg>
        <Text type="supporting" color="secondary" size="sm">
          {label}
        </Text>
      </VStack>
    </Center>
  );
}
