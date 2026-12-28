import type { LicenseStatus } from './types.ts';

export function formatINR(paise: number | null | undefined): string {
  if (paise == null) return '₹0';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatISTDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatISTDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function licenseStatusLabel(status: LicenseStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'Active';
    case 'PENDING_ACTIVATION':
      return 'Pending Activation';
    case 'GRACE_PERIOD':
      return 'Grace Period';
    case 'EXPIRED':
      return 'Expired';
    case 'SUSPENDED':
      return 'Suspended';
    case 'CANCELLED':
      return 'Cancelled';
  }
}

export function normalizePairingCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
}

export function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

export function previewNewValidUntil(
  currentValidUntil: string | null,
  currentStatus: LicenseStatus,
  durationDays: number,
): string {
  const now = new Date();
  const canStack =
    (currentStatus === 'ACTIVE' || currentStatus === 'GRACE_PERIOD') &&
    currentValidUntil !== null &&
    new Date(currentValidUntil) > now;
  const base = canStack ? new Date(currentValidUntil) : now;
  const resultUtcMs = base.getTime() + Math.max(0, durationDays) * 86_400_000;
  return formatISTDate(new Date(resultUtcMs).toISOString());
}
