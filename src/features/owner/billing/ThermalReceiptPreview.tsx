import { QrCodeIcon, ReceiptIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatINR, type OutletDto, type OutletSettingsDto } from '@/lib/index';
import {
  buildUpiUri,
  computeSampleBill,
  evaluateInvoiceTemplate,
} from './billing-utils';

export function ThermalReceiptPreview({
  outlet,
  settings,
  sampleRateBps = 500,
}: {
  outlet: OutletDto;
  settings: OutletSettingsDto;
  sampleRateBps?: number;
}) {
  const invoiceEval = evaluateInvoiceTemplate(settings.invoice_number_template, {
    outletCode: outlet.outlet_code,
    fiscalStartMonth: outlet.fiscal_year_start_month,
  });
  const invoiceNo = invoiceEval.preview || 'INV/26-27/00001';
  const kotSample = `${(settings.kot_prefix || 'KOT').trim().toUpperCase()}-014`;

  // Sample order: ₹450 base items
  const calc = computeSampleBill({
    menuTotalPaise: 45_000,
    taxRateBps: sampleRateBps,
    gstRegistrationType: settings.gst_registration_type,
    taxPricingMode: settings.tax_pricing_mode,
    roundingMode: settings.rounding_mode,
  });

  const upiUri = settings.print_upi_qr
    ? buildUpiUri({
        vpa: settings.upi_vpa,
        payeeName: settings.upi_payee_name || outlet.trade_name,
        amountPaise: calc.grandTotalPaise,
        invoiceNumber: invoiceNo,
      })
    : null;

  const isRegular = settings.gst_registration_type === 'REGULAR';

  return (
    <Card>
      <CardHeader className="border-b pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ReceiptIcon className="text-muted-foreground size-4" />
              Live 80mm Bill Preview
            </CardTitle>
            <CardDescription className="text-xs">
              Reflects GST mode, Rule 46 invoice numbering, rounding, and receipt copy.
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-[11px]">
            {calc.documentTitle}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <div className="bg-muted/30 mx-auto max-w-[330px] rounded-lg border border-dashed p-4 font-mono text-xs leading-relaxed">
          {/* Store Header */}
          <div className="space-y-0.5 text-center">
            <p className="text-sm font-bold tracking-tight uppercase">{outlet.trade_name}</p>
            {outlet.legal_name && outlet.legal_name !== outlet.trade_name ? (
              <p className="text-muted-foreground text-[11px]">{outlet.legal_name}</p>
            ) : null}
            <p className="text-muted-foreground text-[11px]">
              {outlet.city}, {outlet.state_name}
            </p>
            {outlet.gstin ? (
              <p className="text-[11px]">GSTIN: {outlet.gstin}</p>
            ) : null}
            {outlet.fssai_number ? (
              <p className="text-muted-foreground text-[11px]">FSSAI: {outlet.fssai_number}</p>
            ) : null}
            {settings.receipt_header.trim() ? (
              <p className="text-foreground pt-1 whitespace-pre-line text-[11px]">
                {settings.receipt_header.trim()}
              </p>
            ) : null}
          </div>

          <Separator className="my-2.5 border-dashed" />

          <div className="text-center text-[11px] font-bold tracking-wide">
            {calc.documentTitle}
          </div>
          <div className="text-muted-foreground mt-1 flex justify-between text-[11px]">
            <span>Bill: {invoiceNo}</span>
            <span>KOT: {kotSample}</span>
          </div>

          <Separator className="my-2.5 border-dashed" />

          {/* Sample Line Items */}
          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="truncate">1 × Paneer Tikka Platter</span>
              <span className="shrink-0 tabular-nums">{formatINR(27_500)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="truncate">2 × Masala Kulcha</span>
              <span className="shrink-0 tabular-nums">{formatINR(17_500)}</span>
            </div>
          </div>

          <Separator className="my-2.5 border-dashed" />

          {/* Tax & Rounding Math */}
          <div className="space-y-1 text-[11px]">
            <div className="text-muted-foreground flex justify-between">
              <span>{isRegular ? 'Taxable Value' : 'Subtotal'}</span>
              <span className="tabular-nums">{formatINR(calc.taxablePaise)}</span>
            </div>
            {isRegular ? (
              <>
                <div className="text-muted-foreground flex justify-between">
                  <span>CGST @ {(sampleRateBps / 200).toFixed(1)}%</span>
                  <span className="tabular-nums">{formatINR(calc.cgstPaise)}</span>
                </div>
                <div className="text-muted-foreground flex justify-between">
                  <span>SGST @ {(sampleRateBps / 200).toFixed(1)}%</span>
                  <span className="tabular-nums">{formatINR(calc.sgstPaise)}</span>
                </div>
              </>
            ) : null}
            {calc.roundOffPaise !== 0 ? (
              <div className="text-muted-foreground flex justify-between">
                <span>Round Off</span>
                <span className="tabular-nums">
                  {calc.roundOffPaise > 0 ? '+' : ''}
                  {(calc.roundOffPaise / 100).toFixed(2)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between pt-1 text-xs font-bold">
              <span>GRAND TOTAL</span>
              <span className="tabular-nums">{formatINR(calc.grandTotalPaise)}</span>
            </div>
          </div>

          {settings.print_upi_qr ? (
            <>
              <Separator className="my-2.5 border-dashed" />
              <div className="flex flex-col items-center gap-1 py-1 text-center">
                <div className="bg-background flex size-12 items-center justify-center rounded border">
                  <QrCodeIcon className="text-muted-foreground size-7" />
                </div>
                {upiUri ? (
                  <p className="text-muted-foreground max-w-full truncate text-[10px]">
                    Scan &amp; Pay {formatINR(calc.grandTotalPaise)} · {settings.upi_vpa}
                  </p>
                ) : (
                  <p className="text-destructive text-[10px]">
                    UPI ID required to render dynamic bill QR
                  </p>
                )}
              </div>
            </>
          ) : null}

          {settings.receipt_footer.trim() ? (
            <>
              <Separator className="my-2.5 border-dashed" />
              <p className="text-muted-foreground text-center whitespace-pre-line text-[11px]">
                {settings.receipt_footer.trim()}
              </p>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
