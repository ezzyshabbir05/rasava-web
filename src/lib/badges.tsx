import { Badge } from '@astryxdesign/core/Badge';
import { HStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import type { LicenseStatus, StationStatus } from './types.ts';
import { licenseStatusLabel } from './format.ts';

type DotVariant = 'success' | 'warning' | 'error' | 'accent' | 'neutral';
type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'error';

function licenseDotVariant(status: LicenseStatus): DotVariant {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING_ACTIVATION':
      return 'accent';
    case 'GRACE_PERIOD':
      return 'warning';
    case 'EXPIRED':
    case 'SUSPENDED':
      return 'error';
    case 'CANCELLED':
      return 'neutral';
  }
}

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

export function LicenseBadge({
  status,
  emphasis = 'row',
}: {
  status: LicenseStatus;
  emphasis?: 'row' | 'hero';
}) {
  const label = licenseStatusLabel(status);
  if (emphasis === 'hero' || status === 'PENDING_ACTIVATION' || status === 'EXPIRED' || status === 'SUSPENDED') {
    return <Badge label={label} variant={licenseBadgeVariant(status)} />;
  }
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={licenseDotVariant(status)} label={label} />
      <Text size="sm">{label}</Text>
    </HStack>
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
  const dotVariant: DotVariant = norm === 'ACTIVE' ? 'success' : norm === 'UNPAIRED' ? 'neutral' : 'error';
  const badgeVariant: BadgeVariant = norm === 'ACTIVE' ? 'success' : norm === 'UNPAIRED' ? 'neutral' : 'error';

  if (emphasis === 'hero') {
    return <Badge label={label} variant={badgeVariant} />;
  }
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={dotVariant} label={label} />
      <Text size="sm">{label}</Text>
    </HStack>
  );
}

export function StationEventBadge({ eventType }: { eventType: string }) {
  const norm = eventType.toUpperCase();
  const variant: DotVariant =
    norm === 'LINKED'
      ? 'success'
      : norm === 'REPLACED'
        ? 'warning'
        : norm === 'REVOKED'
          ? 'error'
          : norm === 'RENAMED'
            ? 'accent'
            : 'neutral';
  const label = norm.charAt(0) + norm.slice(1).toLowerCase().replaceAll('_', ' ');
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={variant} label={label} />
      <Text size="sm">{label}</Text>
    </HStack>
  );
}

export function ReceiptStatusBadge({ isVoided, isComp }: { isVoided: boolean; isComp: boolean }) {
  if (isVoided) return <Badge label="VOIDED" variant="error" />;
  if (isComp) return <Badge label="COMP" variant="info" />;
  return <Badge label="PAID" variant="success" />;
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
  const dotVariant: DotVariant =
    norm === 'ACTIVATE' || norm === 'RENEW' || norm === 'REACTIVATE'
      ? 'success'
      : norm === 'EXTEND_DAYS'
        ? 'accent'
        : norm === 'SUSPEND'
          ? 'error'
          : 'neutral';
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={dotVariant} label={norm} />
      <Text size="sm">{norm.replaceAll('_', ' ')}</Text>
    </HStack>
  );
}

export function PairingOutcomeBadge({ outcome }: { outcome: string }) {
  const norm = outcome.toUpperCase();
  const dotVariant: DotVariant =
    norm === 'SUCCESS'
      ? 'success'
      : norm.includes('RATE_LIMITED') || norm === 'EXPIRED' || norm === 'BAD_FORMAT' || norm.includes('INVALID')
        ? 'warning'
        : 'error';
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={dotVariant} label={norm} />
      <Text size="sm">{norm.replaceAll('_', ' ')}</Text>
    </HStack>
  );
}
