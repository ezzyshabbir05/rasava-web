import {
  AlertCircleIcon,
  AlertTriangleIcon,
  FileTextIcon,
  PrinterIcon,
  ReceiptIcon,
  RefreshCwIcon,
  StoreIcon,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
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
  formatINR,
  formatISTDate,
  formatISTDateTime,
  getErrorMessage,
  licenseStatusLabel,
  previewNewValidUntil,
  type LicenseStatus,
  type LicenseSummary,
  type LicenseTransactionDto,
  type OutletDto,
  type PlanDto,
  type RasavaApiClient,
  type ReceiptDto,
} from '@/lib/index';

interface OutletLicenseResponse {
  license: LicenseSummary;
  history: LicenseTransactionDto[];
}

function statusBadgeVariant(
  status: LicenseStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'ACTIVE':
      return 'default';
    case 'PENDING_ACTIVATION':
      return 'secondary';
    case 'GRACE_PERIOD':
      return 'outline';
    case 'EXPIRED':
    case 'SUSPENDED':
    case 'CANCELLED':
      return 'destructive';
  }
}

function formatActionLabel(action: string): string {
  switch (action) {
    case 'ACTIVATE':
      return 'Activation';
    case 'RENEW':
      return 'Renewal';
    case 'EXTEND':
      return 'Extension';
    case 'SUSPEND':
      return 'Suspended';
    case 'REACTIVATE':
      return 'Reactivated';
    case 'VOID':
      return 'Voided';
    default:
      return action
        .toLowerCase()
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
  }
}

function formatDurationDays(days: number | null | undefined): string {
  if (!days || days <= 0) return '—';
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

function formatPaymentMode(mode: string | null): string {
  if (!mode) return '—';
  switch (mode.toUpperCase()) {
    case 'UPI':
      return 'UPI';
    case 'NEFT':
    case 'RTGS':
    case 'IMPS':
      return mode.toUpperCase();
    case 'BANK_TRANSFER':
      return 'Bank Transfer';
    case 'CARD':
      return 'Card';
    case 'CASH':
      return 'Cash';
    case 'CHEQUE':
      return 'Cheque';
    default:
      return mode
        .toLowerCase()
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
  }
}

function MetadataRow({
  label,
  value,
  subvalue,
}: {
  label: string;
  value: string;
  subvalue?: string | null;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
      {subvalue ? <p className="text-muted-foreground text-xs">{subvalue}</p> : null}
    </div>
  );
}

export function SubscriptionBillingPage({
  api,
  outlet,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
}) {
  const [licenseData, setLicenseData] = useState<OutletLicenseResponse | null>(null);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Receipt modal state
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptDto | null>(null);

  const fetchData = useCallback(async () => {
    if (!outlet) return;
    setLoading(true);
    setError(null);
    try {
      const [licRes, planRes] = await Promise.all([
        api.request<OutletLicenseResponse>(`/api/v1/outlets/${outlet.id}/license`),
        api.request<PlanDto[]>('/api/v1/plans').catch(() => [] as PlanDto[]),
      ]);
      setLicenseData(licRes);
      setPlans(planRes);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load subscription details.'));
    } finally {
      setLoading(false);
    }
  }, [api, outlet]);

  useEffect(() => {
    setLicenseData(null);
    if (outlet) {
      void fetchData();
    }
  }, [outlet?.id, fetchData]);

  async function openReceipt(txId: string) {
    setReceiptOpen(true);
    setReceipt(null);
    setReceiptError(null);
    setReceiptLoading(true);
    try {
      const res = await api.request<ReceiptDto>(`/api/v1/receipts/${txId}`);
      setReceipt(res);
    } catch (err) {
      setReceiptError(getErrorMessage(err, 'Could not load receipt details.'));
    } finally {
      setReceiptLoading(false);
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
            Create or select an outlet from the switcher to view its subscription and billing
            history.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (loading && !licenseData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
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

  if (error && !licenseData) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Failed to load subscription</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void fetchData()}>
            <RefreshCwIcon />
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const license = licenseData?.license ?? outlet.license;
  const history = licenseData?.history ?? [];
  const activePlans = plans.filter((p) => p.is_active);
  const needsAttention =
    license.status === 'GRACE_PERIOD' ||
    license.status === 'EXPIRED' ||
    license.status === 'SUSPENDED' ||
    license.status === 'PENDING_ACTIVATION';

  const daysText =
    license.status === 'PENDING_ACTIVATION'
      ? 'Not started'
      : license.days_remaining > 0
        ? `${license.days_remaining} ${license.days_remaining === 1 ? 'day' : 'days'}`
        : license.status === 'GRACE_PERIOD'
          ? 'Grace period'
          : 'Expired';

  return (
    <div className="space-y-6">
      {needsAttention ? (
        <Alert
          variant={
            license.status === 'EXPIRED' || license.status === 'SUSPENDED'
              ? 'destructive'
              : 'default'
          }
        >
          <AlertTriangleIcon />
          <AlertTitle>
            {license.status === 'GRACE_PERIOD'
              ? 'Subscription is in grace period'
              : license.status === 'PENDING_ACTIVATION'
                ? 'Activation pending'
                : license.status === 'SUSPENDED'
                  ? 'Subscription suspended'
                  : 'Subscription expired'}
          </AlertTitle>
          <AlertDescription>
            {license.status === 'GRACE_PERIOD'
              ? `Expired on ${formatISTDate(license.valid_until)}. POS access continues until ${formatISTDate(license.grace_until)}. Renew before then to avoid interruption.`
              : license.status === 'PENDING_ACTIVATION'
                ? 'Activate a subscription plan for this outlet to enable POS billing.'
                : license.suspended_reason ||
                  'POS access is currently paused. Renew your subscription to resume billing.'}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Current Subscription */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="text-base">{license.plan_name || 'No active plan'}</CardTitle>
            <Badge variant={statusBadgeVariant(license.status)}>
              {licenseStatusLabel(license.status)}
            </Badge>
          </div>
          <CardDescription>
            {license.plan_name
              ? `Current subscription for ${outlet.trade_name}.`
              : `No subscription plan is currently active for ${outlet.trade_name}.`}
          </CardDescription>
          {license.price_minor != null ? (
            <CardAction>
              <div className="text-right tabular-nums">
                <p className="text-base font-semibold">{formatINR(license.price_minor)}</p>
                {license.duration_days ? (
                  <p className="text-muted-foreground text-xs">
                    for {formatDurationDays(license.duration_days)}
                  </p>
                ) : null}
              </div>
            </CardAction>
          ) : null}
        </CardHeader>

        <CardContent>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            <MetadataRow
              label="Valid until"
              value={formatISTDate(license.valid_until)}
              subvalue={
                license.status === 'GRACE_PERIOD' && license.grace_until
                  ? `Grace ends ${formatISTDate(license.grace_until)}`
                  : null
              }
            />
            <MetadataRow label="Time remaining" value={daysText} />
            <MetadataRow label="Started on" value={formatISTDate(license.starts_at)} />
            <MetadataRow
              label="POS access"
              value={license.allows_pos_access ? 'Enabled' : 'Paused'}
            />
          </dl>
        </CardContent>
      </Card>

      {/* Available Plans */}
      {activePlans.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Available plans</CardTitle>
            <CardDescription>
              Renewing before expiry extends your validity from the current end date.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {activePlans.map((plan) => {
                const isCurrent = license.plan_id === plan.id;
                const gstPercent = plan.is_tax_applicable ? plan.gst_rate_bps / 100 : 0;
                const nextValidUntil =
                  license.status === 'ACTIVE' || license.status === 'GRACE_PERIOD'
                    ? previewNewValidUntil(license.valid_until, license.status, plan.duration_days)
                    : null;

                return (
                  <div
                    key={plan.id}
                    className={
                      isCurrent
                        ? 'border-primary/40 bg-muted/30 flex flex-col justify-between gap-4 rounded-lg border p-4'
                        : 'flex flex-col justify-between gap-4 rounded-lg border p-4'
                    }
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold">{plan.name}</h3>
                        {isCurrent ? <Badge variant="secondary">Current</Badge> : null}
                      </div>
                      {plan.description ? (
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {plan.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5 border-t pt-3">
                      <div className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="text-lg font-semibold">
                          {formatINR(plan.price_minor)}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          / {formatDurationDays(plan.duration_days)}
                        </span>
                      </div>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {plan.is_tax_applicable ? `+ ${gstPercent}% GST` : 'Tax exempt'}
                      </p>
                      {nextValidUntil ? (
                        <p className="text-muted-foreground text-xs tabular-nums">
                          Extends validity to {nextValidUntil}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Billing History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Billing history</CardTitle>
          <CardDescription>
            Subscription activations, renewals, and printable payment receipts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ReceiptIcon />
                </EmptyMedia>
                <EmptyTitle className="text-sm">No billing history yet</EmptyTitle>
                <EmptyDescription>
                  Transactions and receipts will appear here once a plan is activated or renewed.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((tx) => (
                  <TableRow key={tx.id} className={tx.is_voided ? 'opacity-65' : undefined}>
                    <TableCell className="tabular-nums">{formatISTDate(tx.created_at)}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {tx.receipt_number || '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{formatActionLabel(tx.action)}</span>
                        {tx.is_voided ? <Badge variant="destructive">Voided</Badge> : null}
                      </div>
                    </TableCell>
                    <TableCell>{tx.plan_name || '—'}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatDurationDays(tx.duration_days)}
                    </TableCell>
                    <TableCell>
                      {tx.is_complimentary ? 'Complimentary' : formatPaymentMode(tx.payment_mode)}
                    </TableCell>
                    <TableCell
                      className={
                        tx.is_voided
                          ? 'text-muted-foreground text-right line-through tabular-nums'
                          : 'text-right font-medium tabular-nums'
                      }
                    >
                      {tx.is_complimentary ? '₹0' : formatINR(tx.total_amount_minor)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void openReceipt(tx.id)}
                      >
                        <FileTextIcon />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Printable Receipt Dialog */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="print:hidden">
            <DialogTitle>Payment receipt</DialogTitle>
            <DialogDescription>
              {receipt ? receipt.receipt_number : 'Loading receipt details.'}
            </DialogDescription>
          </DialogHeader>

          {receiptLoading ? (
            <div className="space-y-4 py-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : receiptError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{receiptError}</AlertDescription>
            </Alert>
          ) : receipt ? (
            <div data-printable-receipt="true" className="space-y-5 text-sm">
              <div className="flex items-start justify-between gap-4 border-b pb-4">
                <div className="space-y-0.5">
                  <p className="text-base font-semibold">Rasava Cloud</p>
                  <p className="text-muted-foreground text-xs">Subscription Payment Receipt</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-mono text-xs font-medium">{receipt.receipt_number}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatISTDateTime(receipt.created_at)}
                  </p>
                </div>
              </div>

              {receipt.is_voided ? (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertTitle>Voided receipt</AlertTitle>
                  <AlertDescription>
                    {receipt.void_reason || 'This transaction has been voided.'}
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">Billed to</p>
                  <p className="font-medium">{receipt.trade_name}</p>
                  {receipt.legal_name && receipt.legal_name !== receipt.trade_name ? (
                    <p className="text-muted-foreground text-xs">{receipt.legal_name}</p>
                  ) : null}
                  <p className="text-muted-foreground text-xs">
                    {receipt.address_line1}, {receipt.city}, {receipt.state_name} {receipt.pincode}
                  </p>
                  {receipt.gstin ? (
                    <p className="text-muted-foreground font-mono text-xs">
                      GSTIN: {receipt.gstin}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1 sm:text-right">
                  <p className="text-muted-foreground text-xs font-medium">Payment details</p>
                  <p className="font-medium">{formatActionLabel(receipt.action)}</p>
                  <p className="text-muted-foreground text-xs">
                    Mode:{' '}
                    {receipt.is_complimentary
                      ? 'Complimentary'
                      : formatPaymentMode(receipt.payment_mode)}
                  </p>
                  {receipt.payment_reference ? (
                    <p className="text-muted-foreground font-mono text-xs">
                      Ref: {receipt.payment_reference}
                    </p>
                  ) : null}
                  {receipt.new_valid_until ? (
                    <p className="text-muted-foreground text-xs tabular-nums">
                      Valid until: {formatISTDate(receipt.new_valid_until)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-4 border-b pb-3">
                  <div>
                    <p className="font-medium">{receipt.plan_name || 'Subscription'}</p>
                    <p className="text-muted-foreground text-xs tabular-nums">
                      {formatDurationDays(receipt.duration_days)}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">
                    {receipt.is_complimentary ? '₹0' : formatINR(receipt.base_amount_minor)}
                  </p>
                </div>

                <div className="space-y-1.5 pt-3 text-xs tabular-nums">
                  {receipt.discount_minor > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount</span>
                      <span>−{formatINR(receipt.discount_minor)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">GST</span>
                    <span>
                      {receipt.is_complimentary ? '₹0' : formatINR(receipt.gst_amount_minor)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t pt-2 text-sm font-semibold">
                    <span>Total paid</span>
                    <span>
                      {receipt.is_complimentary ? '₹0' : formatINR(receipt.total_amount_minor)}
                    </span>
                  </div>
                </div>
              </div>

              {receipt.notes ? (
                <p className="text-muted-foreground text-xs">{receipt.notes}</p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="print:hidden">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Close
              </Button>
            </DialogClose>
            {receipt ? (
              <Button type="button" onClick={() => window.print()}>
                <PrinterIcon />
                Print
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
