import { Token } from '@astryxdesign/core/Token';
import type { LicenseStatus, StationStatus } from './types.ts';
import { licenseStatusLabel } from './format.ts';

type TokenColor =
  | 'default'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'teal'
  | 'cyan'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'gray';

function licenseStatusColor(status: LicenseStatus): TokenColor {
  switch (status) {
    case 'ACTIVE':
      return 'green';
    case 'PENDING_ACTIVATION':
      return 'blue';
    case 'GRACE_PERIOD':
      return 'yellow';
    case 'EXPIRED':
      return 'red';
    case 'SUSPENDED':
      return 'purple';
    case 'CANCELLED':
      return 'gray';
  }
}

export function LicenseBadge({ status }: { status: LicenseStatus }) {
  return <Token label={licenseStatusLabel(status)} color={licenseStatusColor(status)} size="sm" />;
}

export function StationStatusBadge({ status }: { status: StationStatus | string }) {
  const norm = status.toUpperCase();
  const color: TokenColor = norm === 'ACTIVE' ? 'green' : norm === 'UNPAIRED' ? 'gray' : 'red';
  const label = norm === 'ACTIVE' ? 'Active' : norm === 'UNPAIRED' ? 'Unpaired' : 'Revoked';
  return <Token label={label} color={color} size="sm" />;
}

export function StationEventBadge({ eventType }: { eventType: string }) {
  const norm = eventType.toUpperCase();
  const color: TokenColor =
    norm === 'LINKED'
      ? 'green'
      : norm === 'REPLACED'
        ? 'orange'
        : norm === 'REVOKED'
          ? 'red'
          : norm === 'UNLINKED'
            ? 'gray'
            : norm === 'RENAMED'
              ? 'blue'
              : 'default';
  const label = norm.charAt(0) + norm.slice(1).toLowerCase().replaceAll('_', ' ');
  return <Token label={label} color={color} size="sm" />;
}

export function ReceiptStatusBadge({ isVoided, isComp }: { isVoided: boolean; isComp: boolean }) {
  const label = isVoided ? 'VOIDED' : isComp ? 'COMP' : 'PAID';
  const color: TokenColor = isVoided ? 'red' : isComp ? 'blue' : 'green';
  return <Token label={label} color={color} size="sm" />;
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
  if (isVoided) return <Token label={`${norm} (VOID)`} color="red" size="sm" />;
  if (isComp) return <Token label="COMP" color="blue" size="sm" />;
  const color: TokenColor =
    norm === 'ACTIVATE' || norm === 'RENEW'
      ? 'green'
      : norm === 'EXTEND_DAYS'
        ? 'blue'
        : norm === 'REACTIVATE'
          ? 'teal'
          : norm === 'SUSPEND'
            ? 'purple'
            : 'gray';
  return <Token label={norm} color={color} size="sm" />;
}

export function PairingOutcomeBadge({ outcome }: { outcome: string }) {
  const norm = outcome.toUpperCase();
  const color: TokenColor =
    norm === 'SUCCESS'
      ? 'green'
      : norm === 'RATE_LIMITED' || norm === 'PAIRING_RATE_LIMITED'
        ? 'orange'
        : norm === 'EXPIRED' || norm === 'BAD_FORMAT' || norm.includes('INVALID')
          ? 'yellow'
          : 'red';
  return <Token label={norm} color={color} size="sm" />;
}
