import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Heading, Text } from '@astryxdesign/core/Text';
import { ReceiptStatusBadge, formatINR, formatISTDate, formatISTDateTime, type ReceiptDto } from '../lib/index.ts';

interface ReceiptDialogProps {
  receipt: ReceiptDto | null;
  onClose: () => void;
}

export function ReceiptDialog({ receipt, onClose }: ReceiptDialogProps) {
  return (
    <Dialog isOpen={Boolean(receipt)} onOpenChange={(open) => !open && onClose()} width={560} purpose="info">
      {receipt && (
        <VStack gap={4}>
          <DialogHeader
            title={`Payment Receipt — ${receipt.receipt_number}`}
            subtitle="Bill of Supply (Supplier not registered under GST · ₹0 GST)"
            onOpenChange={(open) => !open && onClose()}
          />
          {receipt.is_voided && (
            <Banner
              status="error"
              title="VOIDED RECEIPT"
              description={receipt.void_reason || 'This transaction has been reversed.'}
            />
          )}
          <style>{`
            @media print {
              body * { visibility: hidden !important; }
              #rasava-printable-receipt, #rasava-printable-receipt * { visibility: visible !important; }
              #rasava-printable-receipt {
                position: fixed !important;
                inset: 0 !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 24px !important;
                background: #fff !important;
                box-shadow: none !important;
              }
            }
          `}</style>
          <div id="rasava-printable-receipt">
          <Card padding={4}>
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center">
                <VStack gap={0.5}>
                  <Heading level={4}>Rasava POS</Heading>
                  <Text size="sm" color="secondary">Billed to: {receipt.legal_name}</Text>
                  <Text size="sm" color="secondary">
                    {receipt.trade_name} ({receipt.outlet_code})
                  </Text>
                  <Text size="sm" color="secondary">
                    {receipt.address_line1}, {receipt.city}, {receipt.state_name} - {receipt.pincode}
                  </Text>
                  {receipt.gstin && (
                    <Text size="sm" color="secondary">Outlet GSTIN: {receipt.gstin}</Text>
                  )}
                </VStack>
                <ReceiptStatusBadge isVoided={receipt.is_voided} isComp={receipt.is_comp} />
              </HStack>
              <Divider />
              <MetadataList columns="multi">
                <MetadataListItem label="Date (IST)">{formatISTDateTime(receipt.created_at)}</MetadataListItem>
                <MetadataListItem label="Plan">{receipt.plan_name || receipt.action}</MetadataListItem>
                <MetadataListItem label="Duration">
                  {receipt.bonus_months > 0
                    ? `${receipt.paid_months} + ${receipt.bonus_months} free mo`
                    : `${receipt.paid_months} mo`}
                </MetadataListItem>
                <MetadataListItem label="Valid Until">{formatISTDate(receipt.new_valid_until)}</MetadataListItem>
                <MetadataListItem label="Payment Mode">{receipt.payment_mode || '—'}</MetadataListItem>
                <MetadataListItem label="UTR / Reference">
                  <Text type="code">{receipt.payment_reference || '—'}</Text>
                </MetadataListItem>
              </MetadataList>
              <Divider />
              <MetadataList columns="single">
                <MetadataListItem label="Base Amount">{formatINR(receipt.base_amount_minor)}</MetadataListItem>
                {receipt.discount_minor > 0 && (
                  <MetadataListItem label="Discount">{`-${formatINR(receipt.discount_minor)}`}</MetadataListItem>
                )}
                <MetadataListItem label="GST (Not Registered)">{formatINR(receipt.gst_amount_minor)}</MetadataListItem>
                <MetadataListItem label="Total Paid">
                  <Heading level={4}>{formatINR(receipt.total_amount_minor)}</Heading>
                </MetadataListItem>
              </MetadataList>
              {receipt.notes && <Text size="sm" color="secondary">Notes: {receipt.notes}</Text>}
            </VStack>
          </Card>
          </div>
          <HStack hAlign="end" gap={2}>
            <Button label="Close" variant="secondary" onClick={onClose} />
            <Button label="Print Receipt" variant="primary" onClick={() => window.print()} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
