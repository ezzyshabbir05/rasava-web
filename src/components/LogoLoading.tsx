import { Center } from '@astryxdesign/core/Center';
import { VStack } from '@astryxdesign/core/Layout';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Text } from '@astryxdesign/core/Text';

export function LogoLoading({ label = 'Loading Rasava Cloud...' }: { label?: string }) {
  return (
    <Center axis="both" height="100%">
      <VStack gap={3} hAlign="center">
        <Spinner size="lg" />
        <Text type="supporting" color="secondary" size="sm">
          {label}
        </Text>
      </VStack>
    </Center>
  );
}
