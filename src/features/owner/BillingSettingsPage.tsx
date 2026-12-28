import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  CreditCardIcon,
  FileTextIcon,
  InfoIcon,
  PrinterIcon,
  QrCodeIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  StoreIcon,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { KpiStrip, type KpiMetric } from '@/components/analytics/KpiStrip';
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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  ApiError,
  getErrorMessage,
  type OutletChannelConfigDto,
  type OutletDto,
  type OutletPaymentMethodConfigDto,
  type OutletSettingsDto,
  type RasavaApiClient,
  type TaxGroupDto,
} from '@/lib/index';
import type { WebRouteId } from '@/lib/navigation';
import {
  buildUpiUri,
  collectComplianceAdvisories,
  evaluateInvoiceTemplate,
  formatTokenLabel,
  GST_REGISTRATION_OPTIONS,
  haveSettingsChanged,
  haveToggleConfigsChanged,
  INVOICE_TEMPLATE_PRESETS,
  MAX_INVOICE_RULE46_LENGTH,
  MAX_KOT_PREFIX_LENGTH,
  MAX_RECEIPT_LINE_LENGTH,
  normalizeLoadedSettings,
  parseStrictPercent,
  parseStrictPositiveInt,
  ROUNDING_MODE_OPTIONS,
  TAX_PRICING_OPTIONS,
  toggleMinimumOneItem,
  validateAndPrepareSettingsSave,
  validateKotAndKds,
  validateUpiAndReceipt,
} from './billing/billing-utils';
import { ThermalReceiptPreview } from './billing/ThermalReceiptPreview';

type BillingTabId = 'gst' | 'operations' | 'receipts' | 'tenders';

const INT_FMT: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
const PCT_FMT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 };

const DISCOUNT_PRESET_PCTS = [0, 5, 10, 20, 100];

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function BillingSettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="gap-0 overflow-hidden py-0">
        <KpiStrip
          loading
          columns={4}
          metrics={[
            { id: 'v', label: 'Sync Version', value: 0 },
            { id: 'd', label: 'Self-Discount Cap', value: 0 },
            { id: 'c', label: 'Order Channels', value: 0 },
            { id: 'p', label: 'Payment Tenders', value: 0 },
          ]}
        />
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-80" />
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full md:col-span-3" />
        </CardContent>
      </Card>
    </div>
  );
}

export function BillingSettingsPage({
  api,
  outlet,
  onNavigate,
  onSettingsChanged,
}: {
  api: RasavaApiClient;
  outlet: OutletDto | null;
  onNavigate?: (route: WebRouteId) => void;
  onSettingsChanged?: () => void;
}) {
  const outletId = outlet?.id ?? '';

  const [activeTab, setActiveTab] = useState<BillingTabId>('gst');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [savedSettings, setSavedSettings] = useState<OutletSettingsDto | null>(null);
  const [draft, setDraft] = useState<OutletSettingsDto | null>(null);
  const [taxGroups, setTaxGroups] = useState<TaxGroupDto[]>([]);

  const [savedChannels, setSavedChannels] = useState<OutletChannelConfigDto[]>([]);
  const [channels, setChannels] = useState<OutletChannelConfigDto[]>([]);

  const [savedPaymentMethods, setSavedPaymentMethods] = useState<OutletPaymentMethodConfigDto[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<OutletPaymentMethodConfigDto[]>([]);

  // Controlled numeric string inputs so intermediate edits never get eaten mid-typing
  const [kdsWarnText, setKdsWarnText] = useState('10');
  const [kdsOverdueText, setKdsOverdueText] = useState('20');
  const [maxDiscountPctText, setMaxDiscountPctText] = useState('0');

  const [busySettings, setBusySettings] = useState(false);
  const [busyChannels, setBusyChannels] = useState(false);
  const [busyPayments, setBusyPayments] = useState(false);
  const [confirmReloadOpen, setConfirmReloadOpen] = useState(false);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  function syncDraftAndInputs(normalized: OutletSettingsDto) {
    setSavedSettings(normalized);
    setDraft(normalized);
    setKdsWarnText(String(normalized.kds_warning_minutes));
    setKdsOverdueText(String(normalized.kds_overdue_minutes));
    setMaxDiscountPctText(String(Number((normalized.max_self_discount_bps / 100).toFixed(2))));
  }

  const load = useCallback(
    async (silent = false) => {
      abortRef.current?.abort();
      if (!outletId) {
        setLoading(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      if (silent) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      setSaveError(null);

      try {
        const [rawSettings, taxGroupList, channelList, paymentList] = await Promise.all([
          api.request<OutletSettingsDto>(`/api/v1/outlets/${outletId}/settings`, {
            signal: controller.signal,
          }),
          api
            .request<TaxGroupDto[]>('/api/v1/tax-groups', { signal: controller.signal })
            .catch(() => [] as TaxGroupDto[]),
          api.request<OutletChannelConfigDto[]>(`/api/v1/outlets/${outletId}/channels`, {
            signal: controller.signal,
          }),
          api.request<OutletPaymentMethodConfigDto[]>(
            `/api/v1/outlets/${outletId}/payment-methods`,
            { signal: controller.signal },
          ),
        ]);
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;

        const normalized = normalizeLoadedSettings(rawSettings);
        syncDraftAndInputs(normalized);

        const sortedChannels = [...channelList].sort((a, b) => a.display_order - b.display_order);
        const sortedPayments = [...paymentList].sort((a, b) => a.display_order - b.display_order);
        const sortedTaxGroups = [...taxGroupList].sort(
          (a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name),
        );
        setTaxGroups(sortedTaxGroups);
        setSavedChannels(sortedChannels);
        setChannels(sortedChannels);
        setSavedPaymentMethods(sortedPayments);
        setPaymentMethods(sortedPayments);
      } catch (err) {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoadError(getErrorMessage(err, 'Failed to load billing & GST settings.'));
        }
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [api, outletId],
  );

  useEffect(() => {
    setSavedSettings(null);
    setDraft(null);
    setTaxGroups([]);
    setSavedChannels([]);
    setChannels([]);
    setSavedPaymentMethods([]);
    setPaymentMethods([]);
    setLoadError(null);
    setSaveError(null);
    setConfirmReloadOpen(false);
    void load(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [load, outletId]);

  // Derived numeric interpretations of controlled inputs for real-time validation & dirty detection
  const parsedWarn = parseStrictPositiveInt(kdsWarnText);
  const parsedOverdue = parseStrictPositiveInt(kdsOverdueText);
  const parsedMaxPct = parseStrictPercent(maxDiscountPctText);

  const effectiveDraft = useMemo<OutletSettingsDto | null>(() => {
    if (!draft) return null;
    return {
      ...draft,
      kds_warning_minutes: parsedWarn ?? Number.NaN,
      kds_overdue_minutes: parsedOverdue ?? Number.NaN,
      max_self_discount_bps: parsedMaxPct !== null ? Math.round(parsedMaxPct * 100) : Number.NaN,
    };
  }, [draft, parsedWarn, parsedOverdue, parsedMaxPct]);

  const settingsDirty = useMemo(
    () => haveSettingsChanged(effectiveDraft, savedSettings),
    [effectiveDraft, savedSettings],
  );
  const channelsDirty = useMemo(
    () => haveToggleConfigsChanged(channels, savedChannels),
    [channels, savedChannels],
  );
  const paymentsDirty = useMemo(
    () => haveToggleConfigsChanged(paymentMethods, savedPaymentMethods),
    [paymentMethods, savedPaymentMethods],
  );
  const anyDirty = settingsDirty || channelsDirty || paymentsDirty;

  const enabledChannelsCount = useMemo(
    () => channels.filter((c) => c.is_enabled).length,
    [channels],
  );
  const enabledPaymentsCount = useMemo(
    () => paymentMethods.filter((m) => m.is_enabled).length,
    [paymentMethods],
  );

  const invoiceEval = useMemo(() => {
    if (!draft || !outlet) {
      return { error: null, warning: null, preview: '', length: 0 };
    }
    return evaluateInvoiceTemplate(draft.invoice_number_template, {
      outletCode: outlet.outlet_code,
      fiscalStartMonth: outlet.fiscal_year_start_month,
    });
  }, [draft, outlet]);

  const opsInlineError = useMemo(() => {
    if (!draft) return null;
    if (parsedWarn === null) return 'KDS warning threshold must be a positive whole number.';
    if (parsedOverdue === null) return 'KDS overdue threshold must be a positive whole number.';
    if (parsedMaxPct === null) {
      return 'Cashier self-discount cap must be between 0% and 100% (up to 2 decimal places).';
    }
    return validateKotAndKds({
      kotPrefix: draft.kot_prefix,
      kdsWarningMinutes: parsedWarn,
      kdsOverdueMinutes: parsedOverdue,
      maxSelfDiscountPct: parsedMaxPct,
    }).error;
  }, [draft, parsedWarn, parsedOverdue, parsedMaxPct]);

  const receiptInlineError = useMemo(() => {
    if (!draft) return null;
    return validateUpiAndReceipt({
      printUpiQr: draft.print_upi_qr,
      upiVpa: draft.upi_vpa ?? '',
      upiPayeeName: draft.upi_payee_name ?? '',
      receiptHeader: draft.receipt_header,
      receiptFooter: draft.receipt_footer,
    }).error;
  }, [draft]);

  const complianceAdvisories = useMemo(() => {
    if (!outlet || !draft) return [];
    return collectComplianceAdvisories({
      outlet,
      settings: draft,
      channels,
      paymentMethods,
    });
  }, [outlet, draft, channels, paymentMethods]);

  const sampleUpiUri = useMemo(() => {
    if (!draft || !outlet) return null;
    return buildUpiUri({
      vpa: draft.upi_vpa,
      payeeName: draft.upi_payee_name || outlet.trade_name,
      amountPaise: 47_300,
      invoiceNumber: invoiceEval.preview || 'INV/26-27/00001',
    });
  }, [draft, outlet, invoiceEval.preview]);

  const kpiMetrics = useMemo<KpiMetric[]>(() => {
    const version = savedSettings?.version ?? 0;
    const capBps = effectiveDraft && Number.isFinite(effectiveDraft.max_self_discount_bps)
      ? effectiveDraft.max_self_discount_bps
      : (savedSettings?.max_self_discount_bps ?? 0);

    return [
      {
        id: 'sync-version',
        label: 'Config Version',
        value: version,
        format: INT_FMT,
        subtitle: settingsDirty ? 'Unsaved local edits' : 'Synced to Master Station',
      },
      {
        id: 'discount-cap',
        label: 'Self-Discount Cap',
        value: capBps / 10_000,
        format: PCT_FMT,
        subtitle:
          capBps === 0
            ? 'All discounts need manager approval'
            : 'Above cap needs manager approval',
      },
      {
        id: 'channels',
        label: 'Order Channels',
        value: enabledChannelsCount,
        format: INT_FMT,
        subtitle: `of ${channels.length} service modes active`,
      },
      {
        id: 'payments',
        label: 'Payment Tenders',
        value: enabledPaymentsCount,
        format: INT_FMT,
        subtitle: `of ${paymentMethods.length} accepted tenders`,
      },
    ];
  }, [
    savedSettings,
    effectiveDraft,
    settingsDirty,
    enabledChannelsCount,
    channels.length,
    enabledPaymentsCount,
    paymentMethods.length,
  ]);

  function handleDiscardAll() {
    if (savedSettings) syncDraftAndInputs(savedSettings);
    setChannels(savedChannels);
    setPaymentMethods(savedPaymentMethods);
    setSaveError(null);
    toast.info('Reverted unsaved changes.');
  }

  function handleRefreshRequest() {
    if (anyDirty) {
      setConfirmReloadOpen(true);
      return;
    }
    void load(true);
  }

  function handleConflictReload(err: unknown): boolean {
    if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
      toast.error(
        err.status === 409
          ? 'Settings were updated from another session. Reloaded latest version.'
          : 'Configuration could not be found. Refreshing.',
      );
      void load(true);
      return true;
    }
    return false;
  }

  async function saveMainSettings(): Promise<boolean> {
    if (!draft || !outlet || !outletId) return false;
    setSaveError(null);

    if (parsedWarn === null) {
      setSaveError('KDS warning minutes must be a whole number.');
      setActiveTab('operations');
      return false;
    }
    if (parsedOverdue === null) {
      setSaveError('KDS overdue minutes must be a whole number.');
      setActiveTab('operations');
      return false;
    }
    if (parsedMaxPct === null) {
      setSaveError('Cashier self-discount cap must be between 0% and 100%.');
      setActiveTab('operations');
      return false;
    }

    const prepared = validateAndPrepareSettingsSave(
      {
        ...draft,
        kds_warning_minutes: parsedWarn,
        kds_overdue_minutes: parsedOverdue,
      },
      {
        outletCode: outlet.outlet_code,
        fiscalStartMonth: outlet.fiscal_year_start_month,
        maxSelfDiscountPctInput: parsedMaxPct,
      },
    );

    if (prepared.error || !prepared.payload) {
      setSaveError(prepared.error ?? 'Check highlighted billing fields.');
      if (prepared.fieldTab) setActiveTab(prepared.fieldTab);
      toast.error(prepared.error ?? 'Invalid settings.');
      return false;
    }

    setBusySettings(true);
    try {
      const saved = await api.request<OutletSettingsDto>(`/api/v1/outlets/${outletId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(prepared.payload),
      });
      const normalized = normalizeLoadedSettings(saved);
      syncDraftAndInputs(normalized);
      onSettingsChanged?.();
      toast.success(`Saved v${normalized.version} and pushed to Master Station.`);
      return true;
    } catch (err) {
      if (!handleConflictReload(err)) {
        const msg = getErrorMessage(err, 'Failed to save billing & GST settings.');
        setSaveError(msg);
        toast.error(msg);
      }
      return false;
    } finally {
      setBusySettings(false);
    }
  }

  async function saveChannelsOnly(): Promise<boolean> {
    if (!outletId) return false;
    if (channels.filter((c) => c.is_enabled).length === 0) {
      toast.error('At least one order channel must remain enabled.');
      setActiveTab('tenders');
      return false;
    }
    setBusyChannels(true);
    try {
      const saved = await api.request<OutletChannelConfigDto[]>(
        `/api/v1/outlets/${outletId}/channels`,
        {
          method: 'PUT',
          body: JSON.stringify({
            items: channels.map((c) => ({ code: c.code, is_enabled: c.is_enabled })),
          }),
        },
      );
      const sorted = [...saved].sort((a, b) => a.display_order - b.display_order);
      setSavedChannels(sorted);
      setChannels(sorted);
      onSettingsChanged?.();
      toast.success('Order channels updated & synced.');
      return true;
    } catch (err) {
      if (!handleConflictReload(err)) {
        toast.error(getErrorMessage(err, 'Failed to update order channels.'));
      }
      return false;
    } finally {
      setBusyChannels(false);
    }
  }

  async function savePaymentsOnly(): Promise<boolean> {
    if (!outletId) return false;
    if (paymentMethods.filter((m) => m.is_enabled).length === 0) {
      toast.error('At least one payment tender must remain enabled.');
      setActiveTab('tenders');
      return false;
    }
    setBusyPayments(true);
    try {
      const saved = await api.request<OutletPaymentMethodConfigDto[]>(
        `/api/v1/outlets/${outletId}/payment-methods`,
        {
          method: 'PUT',
          body: JSON.stringify({
            items: paymentMethods.map((m) => ({ code: m.code, is_enabled: m.is_enabled })),
          }),
        },
      );
      const sorted = [...saved].sort((a, b) => a.display_order - b.display_order);
      setSavedPaymentMethods(sorted);
      setPaymentMethods(sorted);
      onSettingsChanged?.();
      toast.success('Payment tenders updated & synced.');
      return true;
    } catch (err) {
      if (!handleConflictReload(err)) {
        toast.error(getErrorMessage(err, 'Failed to update payment methods.'));
      }
      return false;
    } finally {
      setBusyPayments(false);
    }
  }

  async function handleSaveAll(e?: FormEvent) {
    e?.preventDefault();
    if (!draft) return;

    if (settingsDirty || (!channelsDirty && !paymentsDirty)) {
      const ok = await saveMainSettings();
      if (!ok) return;
    }
    if (channelsDirty) {
      const chOk = await saveChannelsOnly();
      if (!chOk) return;
    }
    if (paymentsDirty) {
      await savePaymentsOnly();
    }
  }

  if (!outlet) {
    return (
      <Empty className="min-h-[60vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <StoreIcon />
          </EmptyMedia>
          <EmptyTitle>No outlet selected</EmptyTitle>
          <EmptyDescription>
            Select or create an outlet from the top switcher to manage its Billing &amp; GST
            configuration.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const anyBusy = busySettings || busyChannels || busyPayments;
  const gstTabHasError = Boolean(invoiceEval.error);
  const opsTabHasError = Boolean(opsInlineError);
  const receiptsTabHasError = Boolean(receiptInlineError);
  const fyLabel = MONTH_NAMES[(outlet.fiscal_year_start_month - 1 + 12) % 12] ?? 'Apr';

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Configure GST mode, Rule 46 invoice numbering, KOT/KDS behavior, UPI QR, channels, and
          tenders for {outlet.trade_name}.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {savedSettings ? (
            <Badge variant={anyDirty ? 'outline' : 'secondary'} className="gap-1.5 tabular-nums">
              {anyDirty ? (
                <>
                  <AlertCircleIcon className="size-3 text-amber-600 dark:text-amber-400" />
                  Unsaved changes
                </>
              ) : (
                <>
                  <CheckCircle2Icon className="size-3 text-emerald-600 dark:text-emerald-400" />
                  Synced v{savedSettings.version}
                </>
              )}
            </Badge>
          ) : null}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Refresh billing settings"
                disabled={loading || refreshing || anyBusy}
                onClick={handleRefreshRequest}
              >
                <RefreshCwIcon className={refreshing ? 'animate-spin' : ''} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reload saved settings from server</TooltipContent>
          </Tooltip>

          {anyDirty ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={anyBusy}
              onClick={handleDiscardAll}
            >
              <RotateCcwIcon />
              Discard
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            disabled={loading || !draft || anyBusy}
            onClick={() => void handleSaveAll()}
          >
            <SaveIcon />
            {anyBusy ? 'Syncing…' : 'Save & Sync Settings'}
          </Button>
        </div>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Could not load billing &amp; GST settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void load(false)}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {saveError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Settings not saved</AlertTitle>
          <AlertDescription>{saveError}</AlertDescription>
        </Alert>
      ) : null}

      {loading && !draft ? (
        <BillingSettingsSkeleton />
      ) : !draft ? (
        <Empty className="min-h-[40vh] border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle>Billing settings unavailable</EmptyTitle>
            <EmptyDescription>
              Retry loading configuration for {outlet.trade_name}.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" onClick={() => void load(false)}>
              Reload Settings
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <Card className="gap-0 overflow-hidden py-0">
            <KpiStrip metrics={kpiMetrics} loading={loading} columns={4} />
          </Card>

          {complianceAdvisories.length > 0 ? (
            <div className="space-y-2">
              {complianceAdvisories.map((adv) => (
                <Alert key={adv.id} variant="default">
                  {adv.severity === 'warning' ? (
                    <AlertTriangleIcon className="text-amber-600 dark:text-amber-400" />
                  ) : (
                    <InfoIcon />
                  )}
                  <AlertTitle>{adv.title}</AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                    <span>{adv.detail}</span>
                    {onNavigate &&
                    (adv.id === 'missing-gstin' ||
                      adv.id === 'invalid-gstin' ||
                      adv.id === 'state-code-mismatch') ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => onNavigate('owner-settings')}
                      >
                        Open Outlet Profile
                      </Button>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSaveAll(e)} className="space-y-6">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as BillingTabId)}
              className="space-y-4"
            >
              <TabsList className="w-full flex-wrap justify-start sm:w-fit">
                <TabsTrigger value="gst" className="gap-1.5">
                  <FileTextIcon className="size-4" />
                  GST &amp; Tax Rules
                  {gstTabHasError ? (
                    <span className="bg-destructive size-1.5 rounded-full" aria-label="Has error" />
                  ) : null}
                </TabsTrigger>
                <TabsTrigger value="operations" className="gap-1.5">
                  <ShieldCheckIcon className="size-4" />
                  KOT, KDS &amp; Approvals
                  {opsTabHasError ? (
                    <span className="bg-destructive size-1.5 rounded-full" aria-label="Has error" />
                  ) : null}
                </TabsTrigger>
                <TabsTrigger value="receipts" className="gap-1.5">
                  <QrCodeIcon className="size-4" />
                  Receipts &amp; UPI QR
                  {receiptsTabHasError ? (
                    <span className="bg-destructive size-1.5 rounded-full" aria-label="Has error" />
                  ) : null}
                </TabsTrigger>
                <TabsTrigger value="tenders" className="gap-1.5">
                  <CreditCardIcon className="size-4" />
                  Channels &amp; Payments
                  {channelsDirty || paymentsDirty ? (
                    <span
                      className="size-1.5 rounded-full bg-amber-500"
                      aria-label="Unsaved changes"
                    />
                  ) : null}
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: GST & Tax Rules */}
              <TabsContent value="gst" className="space-y-6">
                <Card>
                  <CardHeader className="border-b pb-4">
                    <CardTitle className="text-base">GST Registration &amp; Pricing</CardTitle>
                    <CardDescription>
                      Controls Tax Invoice vs Bill of Supply titles, tax breakup, and menu pricing.
                    </CardDescription>
                    <CardAction>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="font-mono text-xs">
                          {outlet.gstin ? `GSTIN ${outlet.gstin}` : 'No GSTIN set'}
                        </Badge>
                        {outlet.gst_state_code ? (
                          <Badge variant="secondary" className="text-xs">
                            State {outlet.gst_state_code}
                          </Badge>
                        ) : null}
                        <Badge variant="secondary" className="text-xs">
                          FY Starts {fyLabel}
                        </Badge>
                      </div>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label>GST Registration Mode</Label>
                        <Select
                          value={draft.gst_registration_type}
                          onValueChange={(v) => setDraft({ ...draft, gst_registration_type: v })}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {GST_REGISTRATION_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                          {GST_REGISTRATION_OPTIONS.find(
                            (o) => o.value === draft.gst_registration_type,
                          )?.description ?? 'Determines invoice legal classification.'}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Menu Tax Pricing</Label>
                        <Select
                          value={draft.tax_pricing_mode}
                          onValueChange={(v) => setDraft({ ...draft, tax_pricing_mode: v })}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TAX_PRICING_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                          {TAX_PRICING_OPTIONS.find((o) => o.value === draft.tax_pricing_mode)
                            ?.description ?? 'Controls default tax calculation for menu items.'}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Bill Round-Off Mode</Label>
                        <Select
                          value={draft.rounding_mode}
                          onValueChange={(v) => setDraft({ ...draft, rounding_mode: v })}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROUNDING_MODE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                          Discount calculation basis:{' '}
                          <span className="text-foreground font-medium">
                            {formatTokenLabel(draft.discount_base)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <Separator />

                    {/* Invoice Numbering Template (Rule 46) */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Label htmlFor="invoice-template">
                            GST Rule 46 Invoice Number Template
                          </Label>
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            Supports{' '}
                            <code className="bg-muted rounded px-1 py-0.5">{'{FY}'}</code>,{' '}
                            <code className="bg-muted rounded px-1 py-0.5">{'{YY}'}</code>,{' '}
                            <code className="bg-muted rounded px-1 py-0.5">{'{MM}'}</code>,{' '}
                            <code className="bg-muted rounded px-1 py-0.5">{'{CODE}'}</code>, and{' '}
                            <code className="bg-muted rounded px-1 py-0.5">{'{SEQ:5}'}</code>.
                          </p>
                        </div>
                        {invoiceEval.preview ? (
                          <Badge
                            variant={
                              invoiceEval.error
                                ? 'destructive'
                                : invoiceEval.warning
                                  ? 'outline'
                                  : 'secondary'
                            }
                            className="font-mono text-xs tabular-nums"
                          >
                            Preview: {invoiceEval.preview} ({invoiceEval.length}/
                            {MAX_INVOICE_RULE46_LENGTH} chars)
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          id="invoice-template"
                          value={draft.invoice_number_template}
                          onChange={(e) =>
                            setDraft({ ...draft, invoice_number_template: e.target.value })
                          }
                          placeholder="INV/{FY}/{SEQ:5}"
                          className="max-w-sm font-mono text-sm"
                          aria-invalid={Boolean(invoiceEval.error)}
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {INVOICE_TEMPLATE_PRESETS.map((preset) => (
                            <Button
                              key={preset.template}
                              type="button"
                              size="xs"
                              variant={
                                draft.invoice_number_template.trim() === preset.template
                                  ? 'secondary'
                                  : 'outline'
                              }
                              onClick={() =>
                                setDraft({ ...draft, invoice_number_template: preset.template })
                              }
                            >
                              {preset.label}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {invoiceEval.error ? (
                        <Alert variant="destructive">
                          <AlertCircleIcon />
                          <AlertDescription>{invoiceEval.error}</AlertDescription>
                        </Alert>
                      ) : invoiceEval.warning ? (
                        <Alert>
                          <AlertTriangleIcon className="text-amber-600 dark:text-amber-400" />
                          <AlertDescription>{invoiceEval.warning}</AlertDescription>
                        </Alert>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>

                {/* Active Tax Groups */}
                <Card className="gap-0 overflow-hidden py-0">
                  <CardHeader className="border-b px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">Configured Tax Slabs</CardTitle>
                        <CardDescription className="text-xs">
                          Assigned per dish or category in Outlet Menu. Fallback restaurant SAC:
                          996331.
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="tabular-nums">
                        {taxGroups.length} slab{taxGroups.length === 1 ? '' : 's'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {taxGroups.length === 0 ? (
                      <div className="text-muted-foreground px-5 py-6 text-sm">
                        No tax slabs returned. Configure default GST groups at tenant level or
                        assign per-item slabs from Outlet Menu.
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="pl-5">Tax Group</TableHead>
                            <TableHead>Regime</TableHead>
                            <TableHead>Pricing Behavior</TableHead>
                            <TableHead className="pr-5 text-right">Default</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {taxGroups.map((tg) => (
                            <TableRow key={tg.id}>
                              <TableCell className="pl-5 font-medium">{tg.name}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{formatTokenLabel(tg.tax_regime)}</Badge>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm">
                                {tg.is_inclusive ? 'Inclusive in item price' : 'Added on item price'}
                              </TableCell>
                              <TableCell className="pr-5 text-right">
                                {tg.is_default ? (
                                  <Badge variant="default">Default</Badge>
                                ) : (
                                  <span className="text-muted-foreground text-xs">—</span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab 2: KOT, KDS & Approvals */}
              <TabsContent value="operations" className="space-y-6">
                {opsInlineError ? (
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>{opsInlineError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* KOT & Printing Card */}
                  <Card>
                    <CardHeader className="border-b pb-4">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <PrinterIcon className="text-muted-foreground size-4" />
                        KOT Numbering &amp; Auto-Print
                      </CardTitle>
                      <CardDescription>
                        Kitchen ticket sequence rules and automatic thermal printing.
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4 pt-5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="kot-prefix">KOT Ticket Prefix</Label>
                          <Badge variant="outline" className="font-mono text-xs">
                            {(draft.kot_prefix.trim().toUpperCase() || 'KOT') + '-001'}
                          </Badge>
                        </div>
                        <Input
                          id="kot-prefix"
                          value={draft.kot_prefix}
                          maxLength={MAX_KOT_PREFIX_LENGTH}
                          onChange={(e) => setDraft({ ...draft, kot_prefix: e.target.value })}
                          placeholder="KOT"
                          className="font-mono uppercase"
                        />
                        <p className="text-muted-foreground text-xs">
                          Max {MAX_KOT_PREFIX_LENGTH} chars using letters, numbers, &ldquo;/&rdquo;,
                          &ldquo;-&rdquo;, or &ldquo;_&rdquo;.
                        </p>
                      </div>

                      <Separator />

                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">Reset KOT Sequence Daily</p>
                          <p className="text-muted-foreground text-xs">
                            Starts back from #001 every business day at {outlet.day_cutoff_hour}:00.
                          </p>
                        </div>
                        <Switch
                          checked={draft.kot_daily_reset}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, kot_daily_reset: checked })
                          }
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">Auto-Print KOTs by Station</p>
                          <p className="text-muted-foreground text-xs">
                            Routes kitchen tickets automatically when order items fire.
                          </p>
                        </div>
                        <Switch
                          checked={draft.auto_print_kot}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, auto_print_kot: checked })
                          }
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">Auto-Print Bill on Generate</p>
                          <p className="text-muted-foreground text-xs">
                            Prints customer copy immediately when cashier generates a bill.
                          </p>
                        </div>
                        <Switch
                          checked={draft.auto_print_bill}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, auto_print_bill: checked })
                          }
                        />
                      </label>
                    </CardContent>
                  </Card>

                  {/* KDS SLA & Manager Approvals Card */}
                  <Card>
                    <CardHeader className="border-b pb-4">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <ClockIcon className="text-muted-foreground size-4" />
                        KDS SLA &amp; Cashier Guardrails
                      </CardTitle>
                      <CardDescription>
                        Kitchen delay highlights and actions requiring manager approval.
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-5 pt-5">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="kds-warning">KDS Warning (min)</Label>
                          <Input
                            id="kds-warning"
                            inputMode="numeric"
                            value={kdsWarnText}
                            onChange={(e) => setKdsWarnText(e.target.value)}
                            aria-invalid={parsedWarn === null}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="kds-overdue">KDS Overdue (min)</Label>
                          <Input
                            id="kds-overdue"
                            inputMode="numeric"
                            value={kdsOverdueText}
                            onChange={(e) => setKdsOverdueText(e.target.value)}
                            aria-invalid={
                              parsedOverdue === null ||
                              (parsedWarn !== null && parsedOverdue <= parsedWarn)
                            }
                          />
                        </div>
                      </div>

                      {parsedWarn !== null && parsedOverdue !== null && parsedOverdue > parsedWarn ? (
                        <div className="bg-muted/30 space-y-1.5 rounded-lg border p-3 text-xs">
                          <div className="flex items-center justify-between font-medium">
                            <span className="text-emerald-600 dark:text-emerald-400">
                              On Time: 0–{parsedWarn}m
                            </span>
                            <span className="text-amber-600 dark:text-amber-400">
                              Warning: {parsedWarn}–{parsedOverdue}m
                            </span>
                            <span className="text-destructive">
                              Overdue: &gt;{parsedOverdue}m
                            </span>
                          </div>
                          <div className="bg-muted flex h-2 overflow-hidden rounded-full">
                            <div
                              className="bg-emerald-500"
                              style={{ width: `${Math.round((parsedWarn / parsedOverdue) * 65)}%` }}
                            />
                            <div className="flex-1 bg-amber-500" />
                            <div className="w-[35%] bg-red-500" />
                          </div>
                        </div>
                      ) : null}

                      <Separator />

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="max-self-discount">
                            Cashier Self-Discount Limit (%)
                          </Label>
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {parsedMaxPct !== null
                              ? `${Math.round(parsedMaxPct * 100)} bps`
                              : 'Invalid %'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            id="max-self-discount"
                            inputMode="decimal"
                            value={maxDiscountPctText}
                            onChange={(e) => setMaxDiscountPctText(e.target.value)}
                            className="w-28 font-mono tabular-nums"
                            aria-invalid={parsedMaxPct === null}
                          />
                          <div className="flex flex-wrap items-center gap-1">
                            {DISCOUNT_PRESET_PCTS.map((pct) => (
                              <Button
                                key={pct}
                                type="button"
                                size="xs"
                                variant={
                                  parsedMaxPct !== null && Math.abs(parsedMaxPct - pct) < 0.001
                                    ? 'secondary'
                                    : 'outline'
                                }
                                onClick={() => setMaxDiscountPctText(String(pct))}
                              >
                                {pct}%
                              </Button>
                            ))}
                          </div>
                        </div>
                        <p className="text-muted-foreground text-xs">
                          Set to 0% to require Manager approval for every bill discount.
                        </p>
                      </div>

                      <Separator />

                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">
                            Manager Approval to Cancel Bill / KOT
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Cashiers cannot void fired items or bills without manager authorization.
                          </p>
                        </div>
                        <Switch
                          checked={draft.require_approval_for_cancel}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, require_approval_for_cancel: checked })
                          }
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">
                            Manager Approval to Reprint Bills
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Prevents unauthorized duplicate invoice copies at billing counters.
                          </p>
                        </div>
                        <Switch
                          checked={draft.require_approval_for_reprint}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, require_approval_for_reprint: checked })
                          }
                        />
                      </label>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Tab 3: Receipts & UPI QR */}
              <TabsContent value="receipts" className="space-y-6">
                {receiptInlineError ? (
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>{receiptInlineError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-6 lg:col-span-7">
                    <Card>
                      <CardHeader className="border-b pb-4">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <QrCodeIcon className="text-muted-foreground size-4" />
                          Dynamic UPI QR on Bills
                        </CardTitle>
                        <CardDescription>
                          Prints an amount-locked QR code so guests can pay the exact bill total.
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-4 pt-5">
                        <label className="flex cursor-pointer items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-medium">Print Dynamic UPI QR Code</p>
                            <p className="text-muted-foreground text-xs">
                              Includes bill number reference and rounded grand total in QR payload.
                            </p>
                          </div>
                          <Switch
                            checked={draft.print_upi_qr}
                            onCheckedChange={(checked) =>
                              setDraft({ ...draft, print_upi_qr: checked })
                            }
                          />
                        </label>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="upi-vpa">UPI ID (VPA)</Label>
                            <Input
                              id="upi-vpa"
                              placeholder="rasava@okhdfcbank"
                              value={draft.upi_vpa ?? ''}
                              onChange={(e) =>
                                setDraft({ ...draft, upi_vpa: e.target.value || null })
                              }
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="upi-payee">Payee Display Name</Label>
                            <Input
                              id="upi-payee"
                              placeholder={outlet.trade_name}
                              value={draft.upi_payee_name ?? ''}
                              onChange={(e) =>
                                setDraft({ ...draft, upi_payee_name: e.target.value || null })
                              }
                            />
                          </div>
                        </div>

                        {sampleUpiUri ? (
                          <div className="bg-muted/30 rounded-lg border px-3 py-2">
                            <p className="text-muted-foreground text-[11px] font-medium">
                              Sample QR Payload
                            </p>
                            <p className="mt-0.5 font-mono text-xs break-all">{sampleUpiUri}</p>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="border-b pb-4">
                        <CardTitle className="text-base">Receipt Header &amp; Footer</CardTitle>
                        <CardDescription>
                          Printed above the item table and below totals on 80mm bills.
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-4 pt-5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="receipt-header">Header Copy</Label>
                            <span className="text-muted-foreground text-xs tabular-nums">
                              {draft.receipt_header.length}/{MAX_RECEIPT_LINE_LENGTH}
                            </span>
                          </div>
                          <Textarea
                            id="receipt-header"
                            rows={2}
                            placeholder="Optional tagline, landmark, or branch phone..."
                            value={draft.receipt_header}
                            onChange={(e) => setDraft({ ...draft, receipt_header: e.target.value })}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="receipt-footer">Footer Copy</Label>
                            <span className="text-muted-foreground text-xs tabular-nums">
                              {draft.receipt_footer.length}/{MAX_RECEIPT_LINE_LENGTH}
                            </span>
                          </div>
                          <Textarea
                            id="receipt-footer"
                            rows={2}
                            placeholder="Thank you for dining with us! Visit again."
                            value={draft.receipt_footer}
                            onChange={(e) => setDraft({ ...draft, receipt_footer: e.target.value })}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="lg:col-span-5">
                    <ThermalReceiptPreview outlet={outlet} settings={draft} />
                  </div>
                </div>
              </TabsContent>

              {/* Tab 4: Channels & Payment Methods */}
              <TabsContent value="tenders" className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* Order Channels */}
                  <Card>
                    <CardHeader className="border-b pb-4">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <ShoppingBagIcon className="text-muted-foreground size-4" />
                        Order Channels
                      </CardTitle>
                      <CardDescription>
                        Service modes shown on POS terminals. Keep at least one enabled.
                      </CardDescription>
                      {channelsDirty ? (
                        <CardAction>
                          <Badge variant="outline" className="text-xs">
                            Unsaved
                          </Badge>
                        </CardAction>
                      ) : null}
                    </CardHeader>

                    <CardContent className="space-y-3 pt-5">
                      {channels.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                          No order channels configured for this outlet.
                        </p>
                      ) : (
                        channels.map((ch) => {
                          const isLastEnabled = ch.is_enabled && enabledChannelsCount <= 1;
                          return (
                            <div
                              key={ch.code}
                              className="bg-muted/20 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium">{ch.label}</span>
                                  <Badge variant="outline" className="font-mono text-[10px]">
                                    {ch.code}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {ch.requires_table ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Table required
                                    </Badge>
                                  ) : null}
                                  {ch.requires_phone ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Phone required
                                    </Badge>
                                  ) : null}
                                  {ch.requires_address ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Address required
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>

                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span>
                                    <Switch
                                      checked={ch.is_enabled}
                                      disabled={busyChannels || isLastEnabled}
                                      aria-label={`Toggle ${ch.label} order channel`}
                                      onCheckedChange={(checked) => {
                                        const res = toggleMinimumOneItem(
                                          channels,
                                          ch.code,
                                          checked,
                                        );
                                        if (res.blockedLast) {
                                          toast.error('Keep at least one order channel enabled.');
                                          return;
                                        }
                                        setChannels(res.items);
                                      }}
                                    />
                                  </span>
                                </TooltipTrigger>
                                {isLastEnabled ? (
                                  <TooltipContent>
                                    At least one order channel must stay enabled
                                  </TooltipContent>
                                ) : null}
                              </Tooltip>
                            </div>
                          );
                        })
                      )}

                      <div className="flex justify-end pt-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={channelsDirty ? 'default' : 'outline'}
                          disabled={busyChannels || !channelsDirty}
                          onClick={() => void saveChannelsOnly()}
                        >
                          {busyChannels ? 'Saving…' : 'Save Channels'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Payment Methods */}
                  <Card>
                    <CardHeader className="border-b pb-4">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <CreditCardIcon className="text-muted-foreground size-4" />
                        Payment Tenders
                      </CardTitle>
                      <CardDescription>
                        Tender types available at checkout. Keep at least one enabled.
                      </CardDescription>
                      {paymentsDirty ? (
                        <CardAction>
                          <Badge variant="outline" className="text-xs">
                            Unsaved
                          </Badge>
                        </CardAction>
                      ) : null}
                    </CardHeader>

                    <CardContent className="space-y-3 pt-5">
                      {paymentMethods.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                          No payment methods configured for this outlet.
                        </p>
                      ) : (
                        paymentMethods.map((pm) => {
                          const isLastEnabled = pm.is_enabled && enabledPaymentsCount <= 1;
                          return (
                            <div
                              key={pm.code}
                              className="bg-muted/20 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium">{pm.name}</span>
                                  <Badge variant="outline" className="font-mono text-[10px]">
                                    {pm.code}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {pm.is_credit_account ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Credit ledger
                                    </Badge>
                                  ) : null}
                                  {pm.requires_customer ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Customer required
                                    </Badge>
                                  ) : null}
                                  {pm.requires_reference ? (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Reference ID required
                                    </Badge>
                                  ) : null}
                                </div>
                              </div>

                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span>
                                    <Switch
                                      checked={pm.is_enabled}
                                      disabled={busyPayments || isLastEnabled}
                                      aria-label={`Toggle ${pm.name} payment tender`}
                                      onCheckedChange={(checked) => {
                                        const res = toggleMinimumOneItem(
                                          paymentMethods,
                                          pm.code,
                                          checked,
                                        );
                                        if (res.blockedLast) {
                                          toast.error('Keep at least one payment tender enabled.');
                                          return;
                                        }
                                        setPaymentMethods(res.items);
                                      }}
                                    />
                                  </span>
                                </TooltipTrigger>
                                {isLastEnabled ? (
                                  <TooltipContent>
                                    At least one payment tender must stay enabled
                                  </TooltipContent>
                                ) : null}
                              </Tooltip>
                            </div>
                          );
                        })
                      )}

                      <div className="flex justify-end pt-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={paymentsDirty ? 'default' : 'outline'}
                          disabled={busyPayments || !paymentsDirty}
                          onClick={() => void savePaymentsOnly()}
                        >
                          {busyPayments ? 'Saving…' : 'Save Tenders'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>

            {activeTab !== 'tenders' ? (
              <div className="bg-muted/20 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
                <p className="text-muted-foreground text-xs">
                  {anyDirty
                    ? 'You have unsaved billing & GST edits ready to sync to the Master Station.'
                    : `All billing & GST settings synced cleanly at v${savedSettings?.version ?? draft.version}.`}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {anyDirty ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={anyBusy}
                      onClick={handleDiscardAll}
                    >
                      <RotateCcwIcon />
                      Discard
                    </Button>
                  ) : null}
                  <Button type="submit" size="sm" disabled={anyBusy}>
                    <SaveIcon />
                    {anyBusy ? 'Syncing…' : 'Save & Sync Settings'}
                  </Button>
                </div>
              </div>
            ) : null}
          </form>
        </>
      )}

      {/* Confirm Discard Before Reload Dialog */}
      <AlertDialog open={confirmReloadOpen} onOpenChange={setConfirmReloadOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved billing edits?</AlertDialogTitle>
            <AlertDialogDescription>
              Reloading from the server will discard unsaved changes in your billing, GST, channel,
              or tender settings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmReloadOpen(false);
                void load(true);
              }}
            >
              Discard &amp; Reload
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
