import type {
  BusinessProfile,
  BusinessSettings,
  RepairJob,
  SaleInvoice,
} from '../types/models';
import { formatDisplayDate, formatINR } from '../utils/formatters';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildA4InvoiceHtml(
  invoice: SaleInvoice,
  business: BusinessProfile,
  settings: BusinessSettings,
): string {
  const rowsHtml = invoice.items
    .map(
      (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>
          <strong>${escapeHtml(item.description)}</strong>
          ${item.hsnSacCode ? `<div class="muted">HSN/SAC: ${escapeHtml(item.hsnSacCode)}</div>` : ''}
        </td>
        <td class="num">${item.quantity}</td>
        <td class="num">${formatINR(item.unitPrice)}</td>
        <td class="num">${formatINR(item.discountAmount)}</td>
        ${invoice.invoiceType === 'gst' ? `<td class="num">${item.gstRate}%</td>` : ''}
        <td class="num"><strong>${formatINR(item.lineTotal)}</strong></td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #101828; padding: 24px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #155EEF; padding-bottom: 12px; margin-bottom: 16px; }
    .brand { font-size: 20px; font-weight: 700; color: #155EEF; }
    .muted { color: #667085; font-size: 11px; }
    .meta { display: flex; justify-content: space-between; margin-bottom: 16px; }
    .box { width: 48%; background: #F5F7FC; padding: 10px 12px; border-radius: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #101828; color: #fff; text-align: left; padding: 8px; font-size: 12px; }
    td { border-bottom: 1px solid #E4E7EC; padding: 8px; vertical-align: top; }
    .num { text-align: right; }
    .totals { width: 44%; margin-left: auto; margin-top: 16px; }
    .totals td { border: none; padding: 4px 8px; }
    .grand { font-size: 16px; font-weight: 700; color: #155EEF; border-top: 2px solid #101828 !important; }
    .footer { margin-top: 28px; border-top: 1px solid #E4E7EC; padding-top: 10px; font-size: 11px; color: #667085; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${escapeHtml(business.name)}</div>
      <div>${escapeHtml(business.address)} ${escapeHtml(business.state)} ${escapeHtml(business.pinCode)}</div>
      <div>Mobile: ${escapeHtml(business.mobile)} ${business.email ? `| ${escapeHtml(business.email)}` : ''}</div>
      ${business.gstin ? `<div><strong>GSTIN:</strong> ${escapeHtml(business.gstin)}</div>` : ''}
    </div>
    <div class="num">
      <div style="font-size:18px;font-weight:700;">${invoice.invoiceType === 'gst' ? 'TAX INVOICE' : 'BILL OF SUPPLY'}</div>
      <div><strong>Invoice No:</strong> ${escapeHtml(invoice.invoiceNumber)}</div>
      <div><strong>Date:</strong> ${formatDisplayDate(invoice.saleDate)}</div>
      <div><strong>Status:</strong> ${invoice.status.toUpperCase()}</div>
    </div>
  </div>

  <div class="meta">
    <div class="box">
      <div class="muted">BILL TO</div>
      <div><strong>${escapeHtml(invoice.customerName)}</strong></div>
      ${invoice.customerMobile ? `<div>Mobile: ${escapeHtml(invoice.customerMobile)}</div>` : ''}
      ${invoice.customerGstin ? `<div>GSTIN: ${escapeHtml(invoice.customerGstin)}</div>` : ''}
    </div>
    <div class="box">
      <div class="muted">PAYMENT DETAILS</div>
      <div><strong>Mode:</strong> ${invoice.paymentMode.toUpperCase()}</div>
      <div><strong>Received:</strong> ${formatINR(invoice.amountReceived)}</div>
      <div><strong>Balance Due:</strong> ${formatINR(invoice.balanceDue)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description</th>
        <th class="num">Qty</th>
        <th class="num">Rate</th>
        <th class="num">Disc</th>
        ${invoice.invoiceType === 'gst' ? '<th class="num">GST</th>' : ''}
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td class="num">${formatINR(invoice.subtotal)}</td></tr>
    <tr><td>Total Discount</td><td class="num">-${formatINR(invoice.itemDiscountTotal + invoice.invoiceDiscount)}</td></tr>
    <tr><td>Taxable Amount</td><td class="num">${formatINR(invoice.taxableAmount)}</td></tr>
    ${
      invoice.invoiceType === 'gst'
        ? invoice.isInterstate
          ? `<tr><td>IGST</td><td class="num">${formatINR(invoice.igstAmount)}</td></tr>`
          : `<tr><td>CGST</td><td class="num">${formatINR(invoice.cgstAmount)}</td></tr>
             <tr><td>SGST</td><td class="num">${formatINR(invoice.sgstAmount)}</td></tr>`
        : ''
    }
    ${invoice.additionalCharges > 0 ? `<tr><td>Additional Charges</td><td class="num">${formatINR(invoice.additionalCharges)}</td></tr>` : ''}
    <tr class="grand"><td>Grand Total</td><td class="num">${formatINR(invoice.grandTotal)}</td></tr>
  </table>

  <div class="footer">
    <div><strong>Terms & Conditions:</strong> ${escapeHtml(invoice.terms || settings.termsAndConditions)}</div>
    <div style="margin-top:6px;">${escapeHtml(settings.invoiceFooter)}</div>
  </div>
</body>
</html>`;
}

export function buildThermalReceiptText(
  invoice: SaleInvoice,
  business: BusinessProfile,
  settings: BusinessSettings,
  paperWidth: '58mm' | '80mm' = '80mm',
): string {
  const cols = paperWidth === '58mm' ? 32 : 42;
  const divider = '-'.repeat(cols);
  const padLine = (left: string, right: string) => {
    const space = Math.max(1, cols - left.length - right.length);
    return `${left}${' '.repeat(space)}${right}`;
  };

  const lines: string[] = [
    business.name.toUpperCase(),
    business.address,
    `Ph: ${business.mobile}`,
    ...(business.gstin ? [`GSTIN: ${business.gstin}`] : []),
    divider,
    padLine(`Inv: ${invoice.invoiceNumber}`, formatDisplayDate(invoice.saleDate)),
    `Cust: ${invoice.customerName}`,
    divider,
    ...invoice.items.flatMap(item => [
      item.description.slice(0, cols),
      padLine(
        `  ${item.quantity} x ${item.unitPrice}`,
        formatINR(item.lineTotal),
      ),
    ]),
    divider,
    padLine('Subtotal', formatINR(invoice.subtotal)),
    ...(invoice.itemDiscountTotal + invoice.invoiceDiscount > 0
      ? [
          padLine(
            'Discount',
            `-${formatINR(invoice.itemDiscountTotal + invoice.invoiceDiscount)}`,
          ),
        ]
      : []),
    ...(invoice.invoiceType === 'gst'
      ? invoice.isInterstate
        ? [padLine('IGST', formatINR(invoice.igstAmount))]
        : [
            padLine('CGST', formatINR(invoice.cgstAmount)),
            padLine('SGST', formatINR(invoice.sgstAmount)),
          ]
      : []),
    padLine('GRAND TOTAL', formatINR(invoice.grandTotal)),
    padLine('Received', formatINR(invoice.amountReceived)),
    padLine('Balance Due', formatINR(invoice.balanceDue)),
    divider,
    settings.invoiceFooter,
    '',
  ];

  return lines.join('\n');
}

export function buildRepairJobCardText(
  job: RepairJob,
  business: BusinessProfile,
): string {
  return [
    `${business.name.toUpperCase()} - REPAIR JOB CARD`,
    `Job ID: ${job.jobNumber} | Status: ${job.status.replace(/_/g, ' ').toUpperCase()}`,
    `Date: ${formatDisplayDate(job.createdAt)} | Expected: ${formatDisplayDate(job.expectedDeliveryDate)}`,
    '------------------------------------------',
    `Customer: ${job.customerName} (${job.customerMobile})`,
    `Printer: ${job.printerBrand} ${job.printerModel} (${job.printerType})`,
    `Serial No: ${job.serialNumber || 'N/A'}`,
    `Condition: ${job.printerCondition || 'Standard'}`,
    `Accessories: ${job.accessoriesReceived || 'None'}`,
    `Complaint: ${job.complaint}`,
    `Technician: ${job.technicianName || 'Unassigned'}`,
    '------------------------------------------',
    `Parts Total: ${formatINR(job.partsTotal)}`,
    `Labor Charges: ${formatINR(job.laborCharges)}`,
    `Final Cost: ${formatINR(job.finalCost)}`,
    `Advance Paid: ${formatINR(job.advancePayment)}`,
    `Balance Due: ${formatINR(job.remainingPayment)}`,
  ].join('\n');
}

export function buildExcelBase64Report(
  sheetName: string,
  rows: Array<Record<string, string | number>>,
): string {
  const safeSheet = escapeHtml(sheetName.slice(0, 31) || 'Report');
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  const headerXml = headers
    .map(h => `<Cell><Data ss:Type="String">${escapeHtml(h)}</Data></Cell>`)
    .join('');

  const rowsXml = rows
    .map(row => {
      const cells = headers
        .map(h => {
          const val = row[h];
          const isNum = typeof val === 'number' && Number.isFinite(val);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeHtml(String(val ?? ''))}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  // Standard Excel 2003+ SpreadsheetML XML (opens natively in Microsoft Excel & Google Sheets)
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${safeSheet}">
    <Table>
      <Row>${headerXml}</Row>
      ${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;
}

export function buildCsvReport(
  rows: Array<Record<string, string | number>>,
): string {
  if (rows.length === 0) {
    return '';
  }
  const headers = Object.keys(rows[0]);
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [
    headers.join(','),
    ...rows.map(r => headers.map(h => escapeCsv(r[h])).join(',')),
  ].join('\n');
}
