import {
  AlertCircleIcon,
  AlertTriangleIcon,
  LaptopIcon,
  Link2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  StoreIcon,
  UnlinkIcon,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatISTDateTime,
  getErrorMessage,
  normalizePairingCode,
  type MasterStationDetailResponse,
  type OutletDto,
  type PairingApprovalResponse,
  type PairingLookupResponse,
  type RasavaApiClient,
  type StationStatus,
  type UserProfile,
} from '@/lib/index';
import type { WebRouteId } from '@/lib/navigation';

const VALID_CODE_CHARS = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]$/;

function canManageOutletDevices(role: UserProfile['role']): boolean {
  return (
    role === 'SUPER_ADMIN' ||
    role === 'SUPPORT_ADMIN' ||
    role === 'TENANT_OWNER' ||
    role === 'TENANT_MANAGER' ||
    role === 'OUTLET_MANAGER'
  );
}

function stationStatusBadge(status: StationStatus): {
  label: string;
  variant: 'default' | 'secondary';
} {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Active', variant: 'default' };
    case 'REVOKED':
    case 'UNPAIRED':
      return { label: 'Not linked', variant: 'secondary' };
  }
}

function eventTypeBadge(type: string): {
  label: string;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
} {
  switch (type) {
    case 'LINKED':
      return { label: 'Linked', variant: 'default' };
    case 'REPLACED':
      return { label: 'Replaced', variant: 'secondary' };
    case 'REVOKED':
      return { label: 'Revoked', variant: 'destructive' };
    case 'UNLINKED':
      return { label: 'Unlinked', variant: 'secondary' };
    default:
      return { label: type.replaceAll('_', ' '), variant: 'outline' };
  }
}

function formatRoleLabel(role: string | null): string {
  if (!role) return '—';
  switch (role) {
    case 'STATION':
      return 'Billing PC';
    case 'TENANT_OWNER':
      return 'Owner';
    case 'TENANT_MANAGER':
      return 'Manager';
    case 'OUTLET_MANAGER':
      return 'Outlet Manager';
    case 'SUPER_ADMIN':
      return 'Platform Admin';
    case 'SUPPORT_ADMIN':
      return 'Support Admin';
    default:
      return role
        .toLowerCase()
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
  }
}

function formatRelativeSeen(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const diffSec = Math.round((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return null;
}

function sanitizeOtpRaw(value: string): string {
  return value
    .toUpperCase()
    .split('')
    .filter((ch) => VALID_CODE_CHARS.test(ch))
    .join('')
    .slice(0, 6);
}

function MetadataRow({
  label,
  value,
  mono = false,
  subvalue,
}: {
  label: string;
  value: string;
  mono?: boolean;
  subvalue?: string | null;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className={mono ? 'font-mono text-sm tabular-nums' : 'text-sm tabular-nums'}>
        {value}
      </dd>
      {subvalue ? <p className="text-muted-foreground text-xs">{subvalue}</p> : null}
    </div>
  );
}

export function MasterStationPage({
  api,
  user,
  outlet,
  onNavigate,
  onRefreshOutlets,
}: {
  api: RasavaApiClient;
  user: UserProfile;
  outlet: OutletDto | null;
  onNavigate: (route: WebRouteId) => void;
  onRefreshOutlets?: () => Promise<void>;
}) {
  const [data, setData] = useState<MasterStationDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingConnect, setAwaitingConnect] = useState<{
    previousPairedAt: string | null;
    startedAt: number;
  } | null>(null);

  // Pair / Replace dialog state
  const [pairOpen, setPairOpen] = useState(false);
  const [pairStep, setPairStep] = useState<'code' | 'verify'>('code');
  const [rawOtp, setRawOtp] = useState('');
  const [lookupResult, setLookupResult] = useState<PairingLookupResponse | null>(null);
  const [pairError, setPairError] = useState<string | null>(null);
  const [pairBusy, setPairBusy] = useState<'lookup' | 'approve' | 'reject' | null>(null);

  // Revoke confirmation dialog state
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);

  const canManage = useMemo(() => canManageOutletDevices(user.role), [user.role]);
  const readiness = outlet?.readiness;
  const readyForPairing = readiness ? readiness.ready_for_pairing : true;

  const fetchStation = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!outlet) return null;
      if (!opts?.silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await api.request<MasterStationDetailResponse>(
          `/api/v1/outlets/${outlet.id}/master-station`,
        );
        setData(res);
        return res;
      } catch (err) {
        if (!opts?.silent) {
          setError(getErrorMessage(err, 'Could not load device details.'));
        }
        return null;
      } finally {
        if (!opts?.silent) {
          setLoading(false);
        }
      }
    },
    [api, outlet],
  );

  useEffect(() => {
    setData(null);
    setAwaitingConnect(null);
    if (outlet) {
      void fetchStation();
    }
  }, [outlet?.id, fetchStation]);

  // After approving a pairing code, poll briefly until the billing PC completes its handshake.
  useEffect(() => {
    if (!awaitingConnect || !outlet) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      if (Date.now() - awaitingConnect.startedAt > 90_000) {
        if (!cancelled) setAwaitingConnect(null);
        return;
      }
      const latest = await fetchStation({ silent: true });
      if (cancelled || !latest) return;
      if (
        latest.station.status === 'ACTIVE' &&
        latest.station.paired_at &&
        latest.station.paired_at !== awaitingConnect.previousPairedAt
      ) {
        setAwaitingConnect(null);
        if (onRefreshOutlets) void onRefreshOutlets();
        toast.success(`${latest.station.hostname || 'Billing PC'} is now connected`);
      }
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [awaitingConnect, outlet, fetchStation, onRefreshOutlets]);

  function openPairDialog() {
    setPairStep('code');
    setRawOtp('');
    setLookupResult(null);
    setPairError(null);
    setPairBusy(null);
    setPairOpen(true);
  }

  async function handleLookupCode(e?: FormEvent) {
    e?.preventDefault();
    if (!outlet) return;
    const formatted = normalizePairingCode(rawOtp);
    if (rawOtp.length !== 6) {
      setPairError('Enter all 6 characters shown on the billing PC.');
      return;
    }
    setPairBusy('lookup');
    setPairError(null);
    try {
      const res = await api.request<PairingLookupResponse>('/api/v1/pairing-requests/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: formatted, outlet_id: outlet.id }),
      });
      setLookupResult(res);
      setPairStep('verify');
    } catch (err) {
      setPairError(getErrorMessage(err, 'Could not find a pending request for that code.'));
    } finally {
      setPairBusy(null);
    }
  }

  async function handleApprovePairing() {
    if (!outlet || !lookupResult) return;
    const formatted = normalizePairingCode(rawOtp);
    const replaceExisting = lookupResult.current_station_status === 'ACTIVE';
    setPairBusy('approve');
    setPairError(null);
    try {
      const res = await api.request<PairingApprovalResponse>('/api/v1/pairing-requests/approve', {
        method: 'POST',
        body: JSON.stringify({
          code: formatted,
          outlet_id: outlet.id,
          replace_existing: replaceExisting,
        }),
      });
      setPairOpen(false);
      setAwaitingConnect({
        previousPairedAt: data?.station.paired_at ?? null,
        startedAt: Date.now(),
      });
      toast.success(
        res.replaces_active
          ? 'Replacement approved. Waiting for the new billing PC to connect…'
          : 'Pairing approved. Waiting for the billing PC to connect…',
      );
      void fetchStation({ silent: true });
      if (onRefreshOutlets) void onRefreshOutlets();
    } catch (err) {
      setPairError(getErrorMessage(err, 'Could not approve this pairing request.'));
    } finally {
      setPairBusy(null);
    }
  }

  async function handleRejectPairing() {
    if (!lookupResult) return;
    const formatted = normalizePairingCode(rawOtp);
    setPairBusy('reject');
    setPairError(null);
    try {
      await api.request('/api/v1/pairing-requests/reject', {
        method: 'POST',
        body: JSON.stringify({ code: formatted, reason: 'Rejected from Outlet Dashboard' }),
      });
      setPairOpen(false);
      toast.success('Pairing request rejected');
    } catch (err) {
      setPairError(getErrorMessage(err, 'Could not reject this pairing request.'));
    } finally {
      setPairBusy(null);
    }
  }

  async function handleRevokeStation() {
    if (!outlet) return;
    setRevokeBusy(true);
    try {
      await api.request(`/api/v1/outlets/${outlet.id}/master-station/revoke`, {
        method: 'POST',
      });
      setRevokeOpen(false);
      setAwaitingConnect(null);
      setData((prev) =>
        prev
          ? {
              ...prev,
              station: {
                ...prev.station,
                status: 'REVOKED',
                revoked_at: new Date().toISOString(),
              },
            }
          : prev,
      );
      toast.success('Device revoked');
      void fetchStation({ silent: true });
      if (onRefreshOutlets) void onRefreshOutlets();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not revoke Master Station.'));
    } finally {
      setRevokeBusy(false);
    }
  }

  if (!outlet) {
    return (
      <Empty className="min-h-80 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <StoreIcon />
          </EmptyMedia>
          <EmptyTitle>No outlet selected</EmptyTitle>
          <EmptyDescription>
            Create or select an outlet from the switcher to manage its Master Billing Station.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Failed to load Master Station</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void fetchStation()}>
            <RefreshCwIcon />
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const station = data?.station ?? null;
  const events = data?.events ?? [];
  const badge = station ? stationStatusBadge(station.status) : null;
  const isReplacesActive = lookupResult?.current_station_status === 'ACTIVE';
  const stationTitle = station
    ? station.status === 'ACTIVE'
      ? station.hostname || 'Billing PC'
      : 'Billing PC'
    : '';

  return (
    <div className="space-y-6">
      {!readyForPairing && readiness ? (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>Complete outlet setup before linking a billing PC</AlertTitle>
          <AlertDescription className="space-y-3">
            <ul className="list-inside list-disc space-y-1">
              {readiness.missing_requirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {!readiness.license_active ? (
                <Button variant="outline" size="sm" onClick={() => onNavigate('owner-license')}>
                  View billing
                </Button>
              ) : null}
              {readiness.active_staff_count < 1 ? (
                <Button variant="outline" size="sm" onClick={() => onNavigate('owner-staff')}>
                  Manage staff
                </Button>
              ) : null}
              {!readiness.setup_completed ? (
                <Button variant="outline" size="sm" onClick={() => onNavigate('owner-settings')}>
                  Outlet profile
                </Button>
              ) : null}
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {awaitingConnect ? (
        <Alert>
          <RefreshCwIcon className="animate-spin" />
          <AlertTitle>Pairing approved</AlertTitle>
          <AlertDescription>
            Waiting for the billing PC to finish connecting. This page will update automatically.
          </AlertDescription>
        </Alert>
      ) : null}

      {station ? (
        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-wrap items-center gap-2.5">
              <CardTitle className="text-base">{stationTitle}</CardTitle>
              {badge ? <Badge variant={badge.variant}>{badge.label}</Badge> : null}
            </div>
            <CardAction className="flex flex-wrap items-center gap-2">
              {canManage ? (
                station.status === 'ACTIVE' ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!readyForPairing}
                      onClick={openPairDialog}
                    >
                      <RotateCcwIcon />
                      Replace PC
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setRevokeOpen(true)}
                    >
                      <UnlinkIcon />
                      Revoke
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={!readyForPairing}
                    onClick={openPairDialog}
                  >
                    <Link2Icon />
                    Link billing PC
                  </Button>
                )
              ) : null}
            </CardAction>
          </CardHeader>

          <CardContent>
            {station.status === 'ACTIVE' ? (
              <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                <MetadataRow label="Computer name" value={station.hostname || '—'} />
                <MetadataRow label="Operating system" value={station.os_info || '—'} />
                <MetadataRow label="POS app version" value={station.app_version || '—'} mono />
                <MetadataRow label="Last IP address" value={station.last_ip || '—'} mono />
                <MetadataRow
                  label="Last heartbeat"
                  value={formatISTDateTime(station.last_seen_at)}
                  subvalue={formatRelativeSeen(station.last_seen_at)}
                />
                <MetadataRow label="Linked on" value={formatISTDateTime(station.paired_at)} />
              </dl>
            ) : (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <LaptopIcon />
                  </EmptyMedia>
                  <EmptyTitle>No billing PC linked yet</EmptyTitle>
                  <EmptyDescription>
                    Open Rasava POS on the counter PC to generate a 6-character pairing code, then
                    link it here.
                  </EmptyDescription>
                </EmptyHeader>
                {canManage ? (
                  <EmptyContent>
                    <Button disabled={!readyForPairing} onClick={openPairDialog}>
                      <Link2Icon />
                      Link billing PC
                    </Button>
                  </EmptyContent>
                ) : null}
              </Empty>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity log</CardTitle>
          <CardDescription>
            Recent linking, replacement, and revocation events for this outlet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyTitle className="text-sm">No activity recorded yet</EmptyTitle>
                <EmptyDescription>
                  Station events will appear here once a billing PC is linked or updated.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Computer</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead className="text-center">Event</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead className="text-right">Date &amp; time (IST)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((ev) => {
                  const evBadge = eventTypeBadge(ev.event_type);
                  return (
                    <TableRow key={ev.id}>
                      <TableCell>{ev.hostname || '—'}</TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {ev.ip_address || '—'}
                      </TableCell>
                      <TableCell>{formatRoleLabel(ev.actor_role)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={evBadge.variant} className="mx-auto">
                          {evBadge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {ev.reason || '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatISTDateTime(ev.created_at)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Link / Replace Billing PC Dialog */}
      <Dialog open={pairOpen} onOpenChange={(open) => !pairBusy && setPairOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {station?.status === 'ACTIVE' ? 'Replace billing PC' : 'Link billing PC'}
            </DialogTitle>
            <DialogDescription>
              {pairStep === 'code'
                ? 'Enter the 6-character code displayed on the Rasava POS screen.'
                : 'Confirm the computer details before approving access for this outlet.'}
            </DialogDescription>
          </DialogHeader>

          {pairStep === 'code' ? (
            <form
              id="pair-lookup-form"
              onSubmit={(e) => void handleLookupCode(e)}
              className="space-y-4 py-2"
            >
              <div className="space-y-2">
                <Label htmlFor="pairing-otp">Pairing code</Label>
                <div className="flex justify-center py-2">
                  <InputOTP
                    id="pairing-otp"
                    maxLength={6}
                    value={rawOtp}
                    onChange={(value) => {
                      setRawOtp(sanitizeOtpRaw(value));
                      if (pairError) setPairError(null);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (!pasted) return;
                      e.preventDefault();
                      setRawOtp(sanitizeOtpRaw(pasted));
                      if (pairError) setPairError(null);
                    }}
                    autoFocus
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} className="size-11 font-mono text-base font-medium" />
                      <InputOTPSlot index={1} className="size-11 font-mono text-base font-medium" />
                      <InputOTPSlot index={2} className="size-11 font-mono text-base font-medium" />
                      <InputOTPSlot index={3} className="size-11 font-mono text-base font-medium" />
                      <InputOTPSlot index={4} className="size-11 font-mono text-base font-medium" />
                      <InputOTPSlot index={5} className="size-11 font-mono text-base font-medium" />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <p className="text-muted-foreground text-center text-xs">
                  Codes expire after 10 minutes.
                </p>
              </div>

              {pairError ? (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{pairError}</AlertDescription>
                </Alert>
              ) : null}
            </form>
          ) : lookupResult ? (
            <div className="space-y-4 py-2">
              {isReplacesActive ? (
                <Alert variant="destructive">
                  <AlertTriangleIcon />
                  <AlertTitle>Replaces active station</AlertTitle>
                  <AlertDescription>
                    Approving will immediately sign out{' '}
                    <span className="font-medium">
                      {lookupResult.current_hostname || 'the current billing PC'}
                    </span>{' '}
                    and switch this outlet&apos;s Master Station to the new PC.
                  </AlertDescription>
                </Alert>
              ) : null}

              <dl className="bg-muted/40 grid grid-cols-2 gap-4 rounded-lg border p-4 text-sm">
                <MetadataRow label="Code" value={lookupResult.user_code_masked.replaceAll('-', '')} mono />
                <MetadataRow label="Computer" value={lookupResult.hostname || '—'} />
                <MetadataRow label="OS" value={lookupResult.os_info || '—'} />
                <MetadataRow label="App version" value={lookupResult.app_version || '—'} mono />
                <MetadataRow label="IP address" value={lookupResult.ip_address || '—'} mono />
                <MetadataRow label="Expires" value={formatISTDateTime(lookupResult.expires_at)} />
              </dl>

              {pairError ? (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{pairError}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            {pairStep === 'code' ? (
              <>
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  form="pair-lookup-form"
                  disabled={rawOtp.length !== 6 || pairBusy !== null}
                >
                  {pairBusy === 'lookup' ? 'Checking…' : 'Verify code'}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pairBusy !== null}
                  onClick={() => {
                    setPairStep('code');
                    setPairError(null);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pairBusy !== null}
                  onClick={() => void handleRejectPairing()}
                >
                  {pairBusy === 'reject' ? 'Rejecting…' : 'Reject'}
                </Button>
                <Button
                  type="button"
                  disabled={pairBusy !== null}
                  onClick={() => void handleApprovePairing()}
                >
                  {pairBusy === 'approve'
                    ? 'Approving…'
                    : isReplacesActive
                      ? 'Replace & link PC'
                      : 'Approve & link'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation AlertDialog */}
      <AlertDialog open={revokeOpen} onOpenChange={(open) => !revokeBusy && setRevokeOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Master Station?</AlertDialogTitle>
            <AlertDialogDescription>
              This immediately signs out{' '}
              <span className="text-foreground font-medium">
                {station?.hostname || 'the current billing PC'}
              </span>{' '}
              and invalidates its billing lease. Offline billing will remain blocked on that PC
              until you re-link a Master Station.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={revokeBusy}
              onClick={(e) => {
                e.preventDefault();
                void handleRevokeStation();
              }}
            >
              {revokeBusy ? 'Revoking…' : 'Revoke station'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
