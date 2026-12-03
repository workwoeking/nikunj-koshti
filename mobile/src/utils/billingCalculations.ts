import type { InvoiceType, SaleLineItem } from '../types/models';
import { round2 } from './formatters';

export interface BillLineInput {
  id: string;
  itemType: 'product' | 'service' | 'repair';
  productId?: string;
  repairJobId?: string;
  description: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discountAmount: number;
  gstRate: number;
}

export interface BillCalculationResult {
  items: SaleLineItem[];
  subtotal: number;
  itemDiscountTotal: number;
  invoiceDiscount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  additionalCharges: number;
  grandTotal: number;
  amountReceived: number;
  balanceDue: number;
}

export function calculateInvoiceTotals(params: {
  items: BillLineInput[];
  invoiceType: InvoiceType;
  isInterstate: boolean;
  invoiceDiscount: number;
  additionalCharges: number;
  amountReceived: number;
}): BillCalculationResult {
  const {
    items,
    invoiceType,
    isInterstate,
    invoiceDiscount,
    additionalCharges,
    amountReceived,
  } = params;

  const safeInvoiceDiscount = Math.max(0, round2(invoiceDiscount));
  const safeAdditionalCharges = Math.max(0, round2(additionalCharges));

  // Pre-compute raw net lines before invoice-level discount allocation
  const rawLines = items.map(item => {
    const qty = Math.max(0, item.quantity);
    const price = Math.max(0, item.unitPrice);
    const gross = round2(qty * price);
    const itemDiscount = Math.min(gross, Math.max(0, round2(item.discountAmount)));
    const netBeforeInvoiceDiscount = round2(gross - itemDiscount);
    return { item, qty, price, gross, itemDiscount, netBeforeInvoiceDiscount };
  });

  const subtotal = round2(rawLines.reduce((sum, l) => sum + l.gross, 0));
  const itemDiscountTotal = round2(
    rawLines.reduce((sum, l) => sum + l.itemDiscount, 0),
  );
  const netLinesTotal = round2(
    rawLines.reduce((sum, l) => sum + l.netBeforeInvoiceDiscount, 0),
  );
  const cappedInvoiceDiscount = Math.min(netLinesTotal, safeInvoiceDiscount);

  let taxableSum = 0;
  let cgstSum = 0;
  let sgstSum = 0;
  let igstSum = 0;

  const computedItems: SaleLineItem[] = rawLines.map(line => {
    const shareRatio =
      netLinesTotal > 0 ? line.netBeforeInvoiceDiscount / netLinesTotal : 0;
    const allocatedInvoiceDiscount = round2(cappedInvoiceDiscount * shareRatio);
    const taxableAmount = Math.max(
      0,
      round2(line.netBeforeInvoiceDiscount - allocatedInvoiceDiscount),
    );

    const effectiveGstRate =
      invoiceType === 'gst' ? Math.max(0, line.item.gstRate) : 0;
    const taxAmount = round2((taxableAmount * effectiveGstRate) / 100);

    const igstAmount = isInterstate ? taxAmount : 0;
    const cgstAmount = isInterstate ? 0 : round2(taxAmount / 2);
    const sgstAmount = isInterstate ? 0 : round2(taxAmount - cgstAmount);
    const lineTotal = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);

    taxableSum = round2(taxableSum + taxableAmount);
    cgstSum = round2(cgstSum + cgstAmount);
    sgstSum = round2(sgstSum + sgstAmount);
    igstSum = round2(igstSum + igstAmount);

    return {
      id: line.item.id,
      itemType: line.item.itemType,
      productId: line.item.productId,
      repairJobId: line.item.repairJobId,
      description: line.item.description,
      hsnSacCode: line.item.hsnSacCode,
      quantity: line.qty,
      unitPrice: line.price,
      costPrice: line.item.costPrice,
      discountAmount: line.itemDiscount,
      gstRate: effectiveGstRate,
      taxableAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      lineTotal,
    };
  });

  const totalTax = round2(cgstSum + sgstSum + igstSum);
  const grandTotal = round2(taxableSum + totalTax + safeAdditionalCharges);
  const safeReceived = Math.min(grandTotal, Math.max(0, round2(amountReceived)));
  const balanceDue = round2(Math.max(0, grandTotal - safeReceived));

  return {
    items: computedItems,
    subtotal,
    itemDiscountTotal,
    invoiceDiscount: cappedInvoiceDiscount,
    taxableAmount: taxableSum,
    cgstAmount: cgstSum,
    sgstAmount: sgstSum,
    igstAmount: igstSum,
    totalTax,
    additionalCharges: safeAdditionalCharges,
    grandTotal,
    amountReceived: safeReceived,
    balanceDue,
  };
}
