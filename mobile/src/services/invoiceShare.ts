import { NativeModules, Platform, Share } from 'react-native';
import type {
  BusinessProfile,
  BusinessSettings,
  SaleInvoice,
} from '../types/models';
import {
  amountInWordsINR,
  formatDisplayDate,
  formatINR,
} from '../utils/formatters';
import { buildThermalReceiptText } from './invoiceTemplates';

interface NativeInvoiceShareBridge {
  shareBillImage?: (
    payloadJson: string,
    preferWhatsApp: boolean,
  ) => Promise<string>;
  shareBillPdf?: (payloadJson: string) => Promise<string>;
}

function getInvoiceShareBridge(): NativeInvoiceShareBridge | null {
  return (NativeModules.InvoiceShareModule as NativeInvoiceShareBridge) ?? null;
}

function formatPlainAmount(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  return num % 1 === 0 ? String(num) : num.toFixed(2);
}

export function buildNativeBillPayload(
  invoice: SaleInvoice,
  business: BusinessProfile,
  settings: BusinessSettings,
): string {
  const summaryRows: Array<{ label: string; value: string }> = [];
  const totalDisc = invoice.itemDiscountTotal + invoice.invoiceDiscount;
  if (totalDisc > 0) {
    summaryRows.push({
      label: 'Discount',
      value: `-${formatPlainAmount(totalDisc)}`,
    });
  }
  if (invoice.invoiceType === 'gst' && invoice.totalTax > 0) {
    if (invoice.isInterstate) {
      summaryRows.push({
        label: 'IGST',
        value: formatPlainAmount(invoice.igstAmount),
      });
    } else {
      summaryRows.push({
        label: 'CGST + SGST',
        value: formatPlainAmount(invoice.cgstAmount + invoice.sgstAmount),
      });
    }
  }
  if (invoice.additionalCharges > 0) {
    summaryRows.push({
      label: 'Extra Charges',
      value: formatPlainAmount(invoice.additionalCharges),
    });
  }

  const paymentStatusLabel =
    invoice.status === 'cancelled' || invoice.status === 'refunded'
      ? invoice.status.toUpperCase()
      : invoice.balanceDue > 0
      ? `PENDING DUE: ${formatINR(invoice.balanceDue)}`
      : `PAID (${invoice.paymentMode.toUpperCase()})`;

  const addressParts = [
    business.address,
    business.state,
    business.pinCode,
  ]
    .filter(Boolean)
    .join(', ');

  return JSON.stringify({
    businessName: business.name,
    ownerName: business.ownerName,
    businessMobile: business.mobile,
    businessAddress: addressParts,
    businessGstin: business.gstin || invoice.businessGstin,
    tagline: 'Cartridge Refilling, Printer Sales & Service',
    customerName: invoice.customerName,
    customerMobile: invoice.customerMobile,
    customerGstin: invoice.customerGstin,
    invoiceNumber: invoice.invoiceNumber,
    saleDateFormatted: formatDisplayDate(invoice.saleDate),
    paymentStatusLabel,
    items: invoice.items.map(item => ({
      description: item.description,
      quantityStr: String(item.quantity),
      rateStr: formatPlainAmount(item.unitPrice),
      amountStr: formatPlainAmount(item.lineTotal),
    })),
    summaryRows,
    grandTotalPlain: `${formatPlainAmount(invoice.grandTotal)}/-`,
    grandTotalFormatted: formatINR(invoice.grandTotal),
    amountInWords: amountInWordsINR(invoice.grandTotal),
    jurisdictionText: business.address.toLowerCase().includes('ahmedabad')
      ? 'Subject to Ahmedabad Jurisdiction'
      : business.state
      ? `Subject to ${business.state} Jurisdiction`
      : settings.invoiceFooter,
    balanceSummary:
      invoice.balanceDue > 0
        ? `Received: ${formatINR(invoice.amountReceived)}  |  Pending: ${formatINR(invoice.balanceDue)}`
        : '',
  });
}

export async function shareInvoiceOnWhatsApp(
  invoice: SaleInvoice,
  business: BusinessProfile,
  settings: BusinessSettings,
  preferWhatsApp = true,
): Promise<{ mode: 'image' | 'text'; error?: string }> {
  const bridge = Platform.OS === 'android' ? getInvoiceShareBridge() : null;
  if (bridge?.shareBillImage) {
    const payloadJson = buildNativeBillPayload(invoice, business, settings);
    await bridge.shareBillImage(payloadJson, preferWhatsApp);
    return { mode: 'image' };
  }

  // Fallback if running in an older binary without InvoiceShareModule
  const text = buildThermalReceiptText(
    invoice,
    business,
    settings,
    settings.printerPaperSize === '58mm' ? '58mm' : '80mm',
  );
  await Share.share({
    title: `Bill ${invoice.invoiceNumber}`,
    message: text,
  });
  return { mode: 'text' };
}

export async function shareInvoiceAsPdf(
  invoice: SaleInvoice,
  business: BusinessProfile,
  settings: BusinessSettings,
): Promise<{ mode: 'pdf' | 'text' }> {
  const bridge = Platform.OS === 'android' ? getInvoiceShareBridge() : null;
  if (bridge?.shareBillPdf) {
    const payloadJson = buildNativeBillPayload(invoice, business, settings);
    await bridge.shareBillPdf(payloadJson);
    return { mode: 'pdf' };
  }

  const text = buildThermalReceiptText(invoice, business, settings, '80mm');
  await Share.share({
    title: `Bill ${invoice.invoiceNumber}`,
    message: text,
  });
  return { mode: 'text' };
}
