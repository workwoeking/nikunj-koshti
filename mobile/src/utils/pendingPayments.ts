import type { Customer, RepairJob, SaleInvoice } from '../types/models';
import { round2 } from './formatters';

export interface PendingBillRef {
  kind: 'sale' | 'repair' | 'opening';
  id: string;
  refNumber: string;
  title: string;
  dueAmount: number;
  date: string;
}

export interface CustomerPendingSummary {
  key: string;
  customerId?: string;
  customerName: string;
  customerMobile: string;
  totalDue: number;
  items: PendingBillRef[];
}

export interface PendingOverview {
  totalPendingAmount: number;
  customersWithDueCount: number;
  customers: CustomerPendingSummary[];
}

export function computePendingPaymentsOverview(params: {
  customers: Customer[];
  sales: SaleInvoice[];
  repairs: RepairJob[];
}): PendingOverview {
  const { customers, sales, repairs } = params;
  const map = new Map<string, CustomerPendingSummary>();

  const getOrCreate = (
    key: string,
    customerId: string | undefined,
    name: string,
    mobile: string,
  ): CustomerPendingSummary => {
    const existing = map.get(key);
    if (existing) {
      return existing;
    }
    const created: CustomerPendingSummary = {
      key,
      customerId,
      customerName: name || 'Customer',
      customerMobile: mobile || '',
      totalDue: 0,
      items: [],
    };
    map.set(key, created);
    return created;
  };

  // Track invoice balance already attributed per customerId so opening balances don't double-count
  const invoiceDueByCustomerId = new Map<string, number>();

  for (const sale of sales) {
    if (sale.status !== 'finalized' || sale.balanceDue <= 0) {
      continue;
    }
    const key = sale.customerId
      ? `id:${sale.customerId}`
      : `walkin:${sale.customerName.trim().toLowerCase()}|${sale.customerMobile.trim()}`;

    const entry = getOrCreate(
      key,
      sale.customerId,
      sale.customerName,
      sale.customerMobile,
    );
    entry.totalDue = round2(entry.totalDue + sale.balanceDue);
    entry.items.push({
      kind: 'sale',
      id: sale.id,
      refNumber: sale.invoiceNumber,
      title: `Bill ${sale.invoiceNumber}`,
      dueAmount: round2(sale.balanceDue),
      date: sale.saleDate,
    });

    if (sale.customerId) {
      invoiceDueByCustomerId.set(
        sale.customerId,
        round2((invoiceDueByCustomerId.get(sale.customerId) ?? 0) + sale.balanceDue),
      );
    }
  }

  for (const job of repairs) {
    if (job.status === 'cancelled' || job.remainingPayment <= 0) {
      continue;
    }
    const key = job.customerId
      ? `id:${job.customerId}`
      : `walkin:${job.customerName.trim().toLowerCase()}|${job.customerMobile.trim()}`;

    const entry = getOrCreate(
      key,
      job.customerId,
      job.customerName,
      job.customerMobile,
    );
    entry.totalDue = round2(entry.totalDue + job.remainingPayment);
    entry.items.push({
      kind: 'repair',
      id: job.id,
      refNumber: job.jobNumber,
      title: `Repair ${job.jobNumber} (${job.printerBrand} ${job.printerModel})`,
      dueAmount: round2(job.remainingPayment),
      date: job.createdAt,
    });
  }

  // Include any remaining standalone customer ledger balance (e.g. opening balance)
  for (const cust of customers) {
    if (cust.isArchived || cust.currentBalance <= 0) {
      continue;
    }
    const coveredByInvoices = invoiceDueByCustomerId.get(cust.id) ?? 0;
    const extraLedgerDue = round2(cust.currentBalance - coveredByInvoices);
    if (extraLedgerDue <= 0) {
      continue;
    }
    const key = `id:${cust.id}`;
    const entry = getOrCreate(key, cust.id, cust.name, cust.mobile);
    entry.totalDue = round2(entry.totalDue + extraLedgerDue);
    entry.items.push({
      kind: 'opening',
      id: cust.id,
      refNumber: 'LEDGER',
      title: 'Opening / Ledger Balance',
      dueAmount: extraLedgerDue,
      date: cust.createdAt,
    });
  }

  const list = Array.from(map.values())
    .filter(c => c.totalDue > 0)
    .sort((a, b) => b.totalDue - a.totalDue);

  const totalPendingAmount = round2(
    list.reduce((sum, item) => sum + item.totalDue, 0),
  );

  return {
    totalPendingAmount,
    customersWithDueCount: list.length,
    customers: list,
  };
}
