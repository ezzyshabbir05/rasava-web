import { useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { paginateData, pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { CalendarClock, CreditCard, Receipt, Search, ShieldCheck } from 'lucide-react';
import {
  LicenseBadge,
  TransactionActionBadge,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  type LicenseSummary,
  type LicenseTransactionDto,
  type OutletDto,
} from '../../lib/index.ts';
import { TablePagination } from '../../components/ui/TablePagination.tsx';
import { KpiCard } from '../../components/ui/KpiCard.tsx';

type HistoryRow = LicenseTransactionDto & Record<string, unknown>;
type HistoryFilter = 'all' | 'paid' | 'comp' | 'voided';

export function BillingPage({
  outlet,
  license,
  history,
  onOpenReceipt,
}: {
  outlet: OutletDto;
  license: LicenseSummary;
  history: LicenseTransactionDto[];
  onOpenReceipt: (txId: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const lifetimePaidMinor = useMemo(
    () =>
      history
        .filter((h) => !h.is_voided && !h.is_comp)
        .reduce((sum, h) => sum + (h.total_amount_minor || 0), 0),
    [history],
  );

  const receiptsCount = useMemo(
    () => history.filter((h) => Boolean(h.receipt_number) && !h.is_voided).length,
    [history],
  );

  const termProgress = useMemo(() => {
    if (!license.starts_at || !license.valid_until) return 0;
    const start = new Date(license.starts_at).getTime();
    const end = new Date(license.valid_until).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
    const elapsed = Date.now() - start;
    return Math.min(100, Math.max(0, Math.round((elapsed / (end - start)) * 100)));
  }, [license.starts_at, license.valid_until]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((h) => {
      if (filter === 'paid' && (h.is_voided || h.is_comp)) return false;
      if (filter === 'comp' && (!h.is_comp || h.is_voided)) return false;
      if (filter === 'voided' && !h.is_voided) return false;
      if (!q) return true;
      return (
        (h.receipt_number?.toLowerCase().includes(q) ?? false) ||
        (h.plan_name?.toLowerCase().includes(q) ?? false) ||
        (h.payment_reference?.toLowerCase().includes(q) ?? false) ||
        h.action.toLowerCase().includes(q)
      );
    });
  }, [filter, history, search]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filteredHistory.length / pageSize)));
  const pagedRows = useMemo(
    () => paginateData(filteredHistory as HistoryRow[], safePage, pageSize),
    [filteredHistory, pageSize, safePage],
  );

  const columns: TableColumn<HistoryRow>[] = [
    {
      key: 'created_at',
      header: 'Date (IST)',
      width: pixel(165),
      renderCell: (h) => <Text size="sm">{formatISTDateTime(h.created_at)}</Text>,
    },
    {
      key: 'receipt_number',
      header: 'Receipt #',
      width: pixel(165),
      renderCell: (h) => (
        <Text type="code" size="sm">
          {h.receipt_number || '—'}
        </Text>
      ),
    },
    {
      key: 'plan_name',
      header: 'Subscription',
      width: proportional(1.4, { minWidth: 160 }),
      renderCell: (h) => (
        <VStack gap={0.5}>
          <Text size="sm" weight="medium">
            {h.plan_name || h.action}
          </Text>
          <Text type="supporting" size="xsm" color="secondary">
            {h.extra_days > 0
              ? `+${h.extra_days} day extension`
              : h.bonus_months > 0
                ? `${h.paid_months} + ${h.bonus_months} free mo`
                : `${h.paid_months} mo`}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'payment_mode',
      header: 'Reference',
      width: proportional(1.1, { minWidth: 130 }),
      renderCell: (h) => (
        <VStack gap={0.5}>
          <Text size="sm">{h.payment_mode || 'Direct'}</Text>
          {h.payment_reference && (
            <Text type="code" size="xsm" color="secondary">
              {h.payment_reference}
            </Text>
          )}
        </VStack>
      ),
    },
    {
      key: 'total_amount_minor',
      header: 'Amount',
      width: pixel(120),
      renderCell: (h) => (
        <Text size="sm" weight="semibold" hasTabularNumbers>
          {h.is_comp ? '₹0' : formatINR(h.total_amount_minor)}
        </Text>
      ),
    },
    {
      key: 'action',
      header: 'Status',
      width: pixel(135),
      renderCell: (h) => (
        <TransactionActionBadge action={h.action} isVoided={h.is_voided} isComp={h.is_comp} />
      ),
    },
    {
      key: 'id',
      header: '',
      width: pixel(110),
      align: 'end',
      renderCell: (h) =>
        h.receipt_number ? (
          <Button
            label="Receipt"
            size="sm"
            variant="secondary"
            icon={<Icon icon={Receipt} size="sm" />}
            clickAction={() => onOpenReceipt(h.id)}
          />
        ) : null,
    },
  ];

  return (
    <VStack gap={5}>
      {license.status === 'GRACE_PERIOD' && (
        <Banner
          status="warning"
          title="Subscription in grace period"
          description={`Expired on ${formatISTDate(license.valid_until)}. POS access pauses after ${formatISTDate(license.grace_until)} — contact Rasava Admin to renew.`}
        />
      )}
      {(license.status === 'EXPIRED' || license.status === 'SUSPENDED') && (
        <Banner
          status="error"
          title={license.status === 'SUSPENDED' ? 'Outlet subscription suspended' : 'Outlet subscription expired'}
          description={license.suspended_reason || 'Contact Rasava Admin to reactivate or renew this outlet.'}
        />
      )}

      {/* Current Subscription Hero Card */}
      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="start" wrap="wrap" gap={4}>
            <VStack gap={1}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={3}>{license.plan_name || 'No Active Plan'}</Heading>
                <LicenseBadge status={license.status} />
                {license.plan_code && <Badge label={license.plan_code} variant="neutral" />}
              </HStack>
              <Text size="sm" color="secondary">
                Unlimited Master PC, Secondary PCs, Captain &amp; KDS devices · Managed directly by Rasava Admin
              </Text>
            </VStack>

            <VStack gap={0.5} hAlign="end">
              <Heading level={2}>
                {license.price_minor != null ? formatINR(license.price_minor) : '—'}
              </Heading>
              <Text type="supporting" size="xsm" color="secondary">
                Flat fee · ₹0 GST (Bill of Supply)
              </Text>
            </VStack>
          </HStack>

          {license.starts_at && license.valid_until && (
            <VStack gap={1.5}>
              <HStack justify="between" vAlign="center">
                <Text type="supporting" size="xsm" color="secondary">
                  Billing term elapsed ({formatISTDate(license.starts_at)} → {formatISTDate(license.valid_until)})
                </Text>
                <Text type="supporting" size="xsm" weight="semibold" hasTabularNumbers>
                  {license.allows_pos_access ? `${license.days_remaining} day(s) remaining` : 'Term ended'}
                </Text>
              </HStack>
              <ProgressBar
                label="Billing term progress"
                isLabelHidden
                value={termProgress}
                variant={
                  license.status === 'ACTIVE'
                    ? license.days_remaining <= 7
                      ? 'warning'
                      : 'accent'
                    : 'error'
                }
              />
            </VStack>
          )}

          <Divider />

          <MetadataList columns="multi">
            <MetadataListItem label="Outlet">
              {outlet.trade_name} ({outlet.outlet_code})
            </MetadataListItem>
            <MetadataListItem label="Valid Until (IST)">
              {formatISTDate(license.valid_until)}
            </MetadataListItem>
            <MetadataListItem label="Grace Until (IST)">
              {formatISTDate(license.grace_until)}
            </MetadataListItem>
            <MetadataListItem label="Master Station">
              {outlet.master_station_code} ({outlet.master_station_status})
            </MetadataListItem>
            <MetadataListItem label="Lease Version">
              v{license.license_version}
            </MetadataListItem>
            <MetadataListItem label="Billing Entity">
              {outlet.legal_name}
            </MetadataListItem>
          </MetadataList>
        </VStack>
      </Card>

      {/* Summary KPIs */}
      <Grid columns={{ minWidth: 200, max: 3, repeat: 'fit' }} gap={4}>
        <KpiCard label="Total Billed (Lifetime)" value={formatINR(lifetimePaidMinor)} icon={CreditCard} />
        <KpiCard label="Valid Receipts Issued" value={String(receiptsCount)} icon={Receipt} />
        <KpiCard label="Next Renewal Date" value={formatISTDate(license.valid_until)} icon={CalendarClock} />
      </Grid>

      {/* Billing History & Receipts */}
      <VStack gap={3}>
        <HStack justify="between" vAlign="center" wrap="wrap" gap={3}>
          <HStack gap={2} vAlign="center">
            <Heading level={4}>Billing History &amp; Receipts</Heading>
            <Badge label={String(filteredHistory.length)} variant="neutral" />
          </HStack>

          <HStack gap={2} wrap="wrap" vAlign="center">
            <SegmentedControl
              label="Filter receipts"
              size="sm"
              value={filter}
              onChange={(v) => {
                setFilter(v as HistoryFilter);
                setPage(1);
              }}
            >
              <SegmentedControlItem label="All" value="all" />
              <SegmentedControlItem label="Paid" value="paid" />
              <SegmentedControlItem label="Comp" value="comp" />
              <SegmentedControlItem label="Voided" value="voided" />
            </SegmentedControl>
            <TextInput
              label="Search billing history"
              isLabelHidden
              type="search"
              placeholder="Receipt #, ref, plan..."
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              startIcon={Search}
              size="sm"
              hasClear
              width={220}
            />
          </HStack>
        </HStack>

        {filteredHistory.length === 0 ? (
          <EmptyState
            title="No billing records found"
            description="Activated licenses, renewals, extensions, and Bills of Supply appear here."
            icon={<Icon icon={ShieldCheck} size="lg" />}
          />
        ) : (
          <Section variant="section" padding={0}>
            <Table<HistoryRow> data={pagedRows} columns={columns} idKey="id" hasHover />
            <TablePagination
              page={safePage}
              pageSize={pageSize}
              totalItems={filteredHistory.length}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </Section>
        )}
      </VStack>

      {/* Billed-to Compliance Footer */}
      <Card variant="muted" padding={4}>
        <VStack gap={2}>
          <Text type="label" size="xsm" color="secondary" weight="semibold">
            BILLING DETAILS
          </Text>
          <MetadataList columns="multi">
            <MetadataListItem label="Legal Name">{outlet.legal_name}</MetadataListItem>
            <MetadataListItem label="GSTIN">{outlet.gstin || 'Not registered / Optional'}</MetadataListItem>
            <MetadataListItem label="Address">
              {outlet.address_line1}, {outlet.city}, {outlet.state_name} - {outlet.pincode}
            </MetadataListItem>
          </MetadataList>
          <Text type="supporting" size="xsm" color="secondary">
            Need to renew, switch plans, or update legal billing details? Contact Rasava Support — changes are applied directly by our team and reflected here immediately.
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}
