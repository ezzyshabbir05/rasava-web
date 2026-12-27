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
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  if (cleaned.length <= 3) return cleaned;
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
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
  totalMonths: number,
): string {
  const now = new Date();
  const canStack =
    (currentStatus === 'ACTIVE' || currentStatus === 'GRACE_PERIOD') &&
    currentValidUntil !== null &&
    new Date(currentValidUntil) > now;
  const base = canStack ? new Date(currentValidUntil) : now;
  // Compute month-end clamping explicitly in IST (UTC+05:30)
  const istOffsetMs = 330 * 60 * 1000;
  const ist = new Date(base.getTime() + istOffsetMs);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + totalMonths;
  const day = ist.getUTCDate();
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTarget);
  const resultUtcMs =
    Date.UTC(targetYear, targetMonth, clampedDay, ist.getUTCHours(), ist.getUTCMinutes(), ist.getUTCSeconds()) -
    istOffsetMs;
  return formatISTDate(new Date(resultUtcMs).toISOString());
}
