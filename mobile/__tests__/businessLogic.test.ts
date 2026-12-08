import { calculateInvoiceTotals } from '../src/utils/billingCalculations';
import { calculateProfitAndLoss } from '../src/utils/profitCalculations';
import { computePendingPaymentsOverview } from '../src/utils/pendingPayments';
import { amountInWordsINR } from '../src/utils/formatters';
import { buildNativeBillPayload } from '../src/services/invoiceShare';
import {
  buildA4InvoiceHtml,
  buildExcelBase64Report,
  buildThermalReceiptText,
} from '../src/services/invoiceTemplates';
import type { BusinessProfile, BusinessSettings, SaleInvoice } from '../src/types/models';

describe('Billing & GST Calculations', () => {
  it('computes CGST + SGST accurately with discounts and additional charges', () => {
    const result = calculateInvoiceTotals({
      items: [
        {
          id: '1',
          itemType: 'product',
          description: 'HP LaserJet 1020',
          hsnSacCode: '8443',
          quantity: 2,
          unitPrice: 10000,
          costPrice: 8000,
          discountAmount: 1000,
          gstRate: 18,
        },
      ],
      invoiceType: 'gst',
      isInterstate: false,
      invoiceDiscount: 1000,
      additionalCharges: 200,
      amountReceived: 15000,
    });

    // Gross: 20000, item disc: 1000, inv disc: 1000 => taxable: 18000
    // GST 18% = 3240 => CGST 1620, SGST 1620
    // Grand Total = 18000 + 3240 + 200 = 21440
    expect(result.subtotal).toBe(20000);
    expect(result.taxableAmount).toBe(18000);
    expect(result.cgstAmount).toBe(1620);
    expect(result.sgstAmount).toBe(1620);
    expect(result.igstAmount).toBe(0);
    expect(result.grandTotal).toBe(21440);
    expect(result.balanceDue).toBe(6440);
  });

  it('computes IGST for interstate GST bills and zero tax for Non-GST bills', () => {
    const igst = calculateInvoiceTotals({
      items: [
        {
          id: '1',
          itemType: 'service',
          description: 'Fuser Replacement',
          hsnSacCode: '998716',
          quantity: 1,
          unitPrice: 1000,
          costPrice: 0,
          discountAmount: 0,
          gstRate: 18,
        },
      ],
      invoiceType: 'gst',
      isInterstate: true,
      invoiceDiscount: 0,
      additionalCharges: 0,
      amountReceived: 1180,
    });
    expect(igst.igstAmount).toBe(180);
    expect(igst.cgstAmount).toBe(0);
    expect(igst.sgstAmount).toBe(0);
    expect(igst.grandTotal).toBe(1180);

    const nonGst = calculateInvoiceTotals({
      items: [
        {
          id: '2',
          itemType: 'product',
          description: 'USB Printer Cable',
          hsnSacCode: '8544',
          quantity: 2,
          unitPrice: 250,
          costPrice: 120,
          discountAmount: 0,
          gstRate: 18,
        },
      ],
      invoiceType: 'non_gst',
      isInterstate: false,
      invoiceDiscount: 0,
      additionalCharges: 0,
      amountReceived: 500,
    });
    expect(nonGst.totalTax).toBe(0);
    expect(nonGst.grandTotal).toBe(500);
  });
});

describe('Profit & Loss and Templates', () => {
  it('separates Gross Profit, Net Profit, and Cash Collection accurately', () => {
    const sale: SaleInvoice = {
      id: 's1',
      businessId: 'b1',
      invoiceNumber: 'PBP-1001',
      invoiceType: 'gst',
      customerName: 'Apex Office',
      customerMobile: '9876543210',
      customerGstin: '',
      businessGstin: '27ABCDE1234F1Z5',
      saleDate: '2026-12-03',
      isInterstate: false,
      items: [
        {
          id: 'i1',
          itemType: 'product',
          description: 'Epson L3250',
          hsnSacCode: '8443',
          quantity: 1,
          unitPrice: 15000,
          costPrice: 12000,
          discountAmount: 0,
          gstRate: 18,
          taxableAmount: 15000,
          cgstAmount: 1350,
          sgstAmount: 1350,
          igstAmount: 0,
          lineTotal: 17700,
        },
      ],
      subtotal: 15000,
      itemDiscountTotal: 0,
      invoiceDiscount: 0,
      taxableAmount: 15000,
      cgstAmount: 1350,
      sgstAmount: 1350,
      igstAmount: 0,
      totalTax: 2700,
      additionalCharges: 0,
      grandTotal: 17700,
      amountReceived: 10000,
      balanceDue: 7700,
      refundedAmount: 0,
      paymentMode: 'partial',
      paymentStatus: 'partial',
      status: 'finalized',
      notes: '',
      terms: '',
      idempotencyKey: 'k1',
      createdAt: '2026-12-03T10:00:00Z',
      syncState: 'pending',
    };

    const pnl = calculateProfitAndLoss({
      sales: [sale],
      repairs: [],
      expenses: [
        {
          id: 'e1',
          businessId: 'b1',
          title: 'Shop Electricity',
          category: 'electricity',
          amount: 1200,
          paymentMode: 'upi',
          expenseDate: '2026-12-03',
          description: '',
          idempotencyKey: 'ek1',
          createdAt: '2026-12-03T11:00:00Z',
          syncState: 'pending',
        },
      ],
      payments: [
        {
          id: 'p1',
          businessId: 'b1',
          referenceNumber: 'PAY-PBP-1001',
          partyType: 'customer',
          partyName: 'Apex Office',
          direction: 'in',
          amount: 10000,
          paymentMode: 'upi',
          paymentDate: '2026-12-03',
          referenceNote: '',
          status: 'completed',
          idempotencyKey: 'pk1',
          createdAt: '2026-12-03T10:00:00Z',
          syncState: 'pending',
        },
      ],
    });

    expect(pnl.grossProfit).toBe(3000);
    expect(pnl.netProfit).toBe(1800);
    expect(pnl.cashCollectedIn).toBe(10000);
    expect(pnl.totalGstCollected).toBe(2700);

    const biz: BusinessProfile = {
      id: 'b1',
      ownerId: 'u1',
      name: 'Apex Printers',
      ownerName: 'Rajesh',
      mobile: '9876543210',
      email: 'info@apex.in',
      address: 'Mumbai',
      state: 'Maharashtra',
      pinCode: '400001',
      gstin: '27ABCDE1234F1Z5',
      createdAt: '2026-12-03T00:00:00Z',
    };
    const settings: BusinessSettings = {
      businessId: 'b1',
      invoicePrefix: 'PBP-',
      nextInvoiceNumber: 1002,
      repairJobPrefix: 'JOB-',
      nextRepairJobNumber: 1001,
      invoiceFooter: 'Thank you',
      termsAndConditions: 'Warranty terms',
      defaultGstRate: 18,
      defaultInvoiceType: 'gst',
      allowNegativeStock: false,
      currencyCode: 'INR',
      dateFormat: 'DD/MM/YYYY',
      printerPaperSize: '80mm',
      bluetoothPrinterName: '',
      bluetoothPrinterAddress: '',
      notificationsEnabled: true,
    };

    expect(buildA4InvoiceHtml(sale, biz, settings)).toContain('TAX INVOICE');
    expect(buildThermalReceiptText(sale, biz, settings, '80mm')).toContain(
      'PBP-1001',
    );
    const xlsxBase64 = buildExcelBase64Report('Sales', [
      { Invoice: 'PBP-1001', Total: 17700 },
    ]);
    expect(xlsxBase64.length).toBeGreaterThan(50);

    const pending = computePendingPaymentsOverview({
      customers: [],
      sales: [sale],
      repairs: [],
    });
    expect(pending.customersWithDueCount).toBe(1);
    expect(pending.totalPendingAmount).toBe(7700);

    expect(amountInWordsINR(1550)).toBe(
      'One Thousand Five Hundred Fifty Rupees Only',
    );
    const nativePayload = JSON.parse(
      buildNativeBillPayload(sale, biz, settings),
    );
    expect(nativePayload.grandTotalPlain).toBe('17700/-');
    expect(nativePayload.items[0].description).toBe('Epson L3250');
  });
});
