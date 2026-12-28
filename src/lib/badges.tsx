import { Badge } from '@astryxdesign/core/Badge';
import { HStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import type { LicenseStatus, StationStatus } from './types.ts';
import { licenseStatusLabel } from './format.ts';

type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'error';

function licenseBadgeVariant(status: LicenseStatus): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING_ACTIVATION':
      return 'info';
    case 'GRACE_PERIOD':
      return 'warning';
    case 'EXPIRED':
    case 'SUSPENDED':
      return 'error';
    case 'CANCELLED':
      return 'neutral';
  }
}

/**
 * Displays license status with restraint:
 * - Normal `ACTIVE` rows render as plain text (no dot, no pill).
 * - Only states that require action (`PENDING_ACTIVATION`, `GRACE_PERIOD`, `EXPIRED`, `SUSPENDED`) get emphasis.
 */
export function LicenseBadge({
  status,
  emphasis = 'row',
}: {
  status: LicenseStatus;
  emphasis?: 'row' | 'hero';
}) {
  const label = licenseStatusLabel(status);
  if (emphasis === 'hero') {
    return <Badge label={label} variant={licenseBadgeVariant(status)} />;
  }
  if (status === 'EXPIRED' || status === 'SUSPENDED') {
    return <Badge label={label} variant="error" />;
  }
  if (status === 'GRACE_PERIOD') {
    return (
      <HStack gap={1.5} vAlign="center">
        <StatusDot variant="warning" label={label} />
        <Text size="sm">{label}</Text>
      </HStack>
    );
  }
  if (status === 'PENDING_ACTIVATION') {
    return (
      <HStack gap={1.5} vAlign="center">
        <StatusDot variant="accent" label={label} />
        <Text size="sm">{label}</Text>
      </HStack>
    );
  }
  return (
    <Text size="sm" color={status === 'CANCELLED' ? 'secondary' : undefined}>
      {label}
    </Text>
  );
}

export function StationStatusBadge({
  status,
  emphasis = 'row',
}: {
  status: StationStatus | string;
  emphasis?: 'row' | 'hero';
}) {
  const norm = status.toUpperCase();
  const label = norm === 'ACTIVE' ? 'Live' : norm === 'UNPAIRED' ? 'Unpaired' : 'Revoked';
  const badgeVariant: BadgeVariant = norm === 'ACTIVE' ? 'success' : norm === 'UNPAIRED' ? 'neutral' : 'error';

  if (emphasis === 'hero') {
    return <Badge label={label} variant={badgeVariant} />;
  }
  if (norm === 'REVOKED') {
    return <Badge label={label} variant="error" />;
  }
  return (
    <Text size="sm" color={norm === 'UNPAIRED' ? 'secondary' : undefined}>
      {label}
    </Text>
  );
}

export function StationEventBadge({ eventType }: { eventType: string }) {
  const norm = eventType.toUpperCase();
  const label = norm.charAt(0) + norm.slice(1).toLowerCase().replaceAll('_', ' ');
  if (norm === 'REVOKED') {
    return (
      <HStack gap={1.5} vAlign="center">
        <StatusDot variant="error" label={label} />
        <Text size="sm">{label}</Text>
      </HStack>
    );
  }
  if (norm === 'REPLACED') {
    return (
      <HStack gap={1.5} vAlign="center">
        <StatusDot variant="warning" label={label} />
        <Text size="sm">{label}</Text>
      </HStack>
    );
  }
  return <Text size="sm">{label}</Text>;
}

export function ReceiptStatusBadge({ isVoided, isComp }: { isVoided: boolean; isComp: boolean }) {
  if (isVoided) return <Badge label="VOIDED" variant="error" />;
  if (isComp) return <Badge label="COMP" variant="info" />;
  return <Text size="sm">Paid</Text>;
}

export function TransactionActionBadge({
  action,
  isVoided = false,
  isComp = false,
}: {
  action: string;
  isVoided?: boolean;
  isComp?: boolean;
}) {
  const norm = action.toUpperCase();
  if (isVoided) return <Badge label={`${norm} (VOID)`} variant="error" />;
  if (isComp) return <Badge label="COMP" variant="info" />;
  if (norm === 'SUSPEND') {
    return (
      <HStack gap={1.5} vAlign="center">
        <StatusDot variant="error" label={norm} />
        <Text size="sm">{norm.replaceAll('_', ' ')}</Text>
      </HStack>
    );
  }
  return <Text size="sm">{norm.replaceAll('_', ' ')}</Text>;
}

export function PairingOutcomeBadge({ outcome }: { outcome: string }) {
  const norm = outcome.toUpperCase();
  const label = norm.replaceAll('_', ' ');
  if (norm === 'SUCCESS') {
    return <Text size="sm">{label}</Text>;
  }
  const dotVariant =
    norm.includes('RATE_LIMITED') || norm === 'EXPIRED' || norm === 'BAD_FORMAT' || norm.includes('INVALID')
      ? 'warning'
      : 'error';
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={dotVariant} label={label} />
      <Text size="sm">{label}</Text>
    </HStack>
  );
}
