import type {
  ExpenseRecord,
  PaymentRecord,
  RepairJob,
  SaleInvoice,
} from '../types/models';
import { round2 } from './formatters';

export interface ProfitLossSummary {
  productSalesRevenue: number;
  repairServiceRevenue: number;
  totalRevenue: number;
  refundsTotal: number;
  netRevenue: number;
  productCostOfGoods: number;
  repairPartsCost: number;
  totalDirectCost: number;
  grossProfit: number;
  operatingExpenses: number;
  netProfit: number;
  cashCollectedIn: number;
  cashPaidOut: number;
  netCashFlow: number;
  totalGstCollected: number;
}

export function calculateProfitAndLoss(params: {
  sales: SaleInvoice[];
  repairs: RepairJob[];
  expenses: ExpenseRecord[];
  payments: PaymentRecord[];
}): ProfitLossSummary {
  const { sales, repairs, expenses, payments } = params;

  let productSalesRevenue = 0;
  let serviceBilledInSales = 0;
  let productCostOfGoods = 0;
  let refundsTotal = 0;
  let totalGstCollected = 0;

  for (const sale of sales) {
    if (sale.status === 'cancelled') {
      continue;
    }
    if (sale.status === 'refunded') {
      refundsTotal = round2(refundsTotal + (sale.refundedAmount || sale.grandTotal));
      continue;
    }

    totalGstCollected = round2(totalGstCollected + sale.totalTax);

    for (const item of sale.items) {
      if (item.itemType === 'product') {
        productSalesRevenue = round2(productSalesRevenue + item.taxableAmount);
        productCostOfGoods = round2(
          productCostOfGoods + item.costPrice * item.quantity,
        );
      } else {
        serviceBilledInSales = round2(serviceBilledInSales + item.taxableAmount);
      }
    }
  }

  let directRepairRevenue = 0;
  let repairPartsCost = 0;

  for (const job of repairs) {
    if (job.status === 'cancelled') {
      continue;
    }
    if (job.status === 'delivered' || job.status === 'ready') {
      directRepairRevenue = round2(directRepairRevenue + job.finalCost);
    }
    for (const part of job.parts) {
      repairPartsCost = round2(repairPartsCost + part.unitCost * part.quantity);
    }
  }

  const repairServiceRevenue = round2(serviceBilledInSales + directRepairRevenue);
  const totalRevenue = round2(productSalesRevenue + repairServiceRevenue);
  const netRevenue = round2(Math.max(0, totalRevenue - refundsTotal));
  const totalDirectCost = round2(productCostOfGoods + repairPartsCost);
  const grossProfit = round2(netRevenue - totalDirectCost);

  const operatingExpenses = round2(
    expenses.reduce((sum, e) => sum + e.amount, 0),
  );
  const netProfit = round2(grossProfit - operatingExpenses);

  let cashCollectedIn = 0;
  let cashPaidOut = 0;

  for (const p of payments) {
    if (p.status !== 'completed') {
      continue;
    }
    if (p.direction === 'in') {
      cashCollectedIn = round2(cashCollectedIn + p.amount);
    } else {
      cashPaidOut = round2(cashPaidOut + p.amount);
    }
  }

  const netCashFlow = round2(cashCollectedIn - cashPaidOut - operatingExpenses);

  return {
    productSalesRevenue,
    repairServiceRevenue,
    totalRevenue,
    refundsTotal,
    netRevenue,
    productCostOfGoods,
    repairPartsCost,
    totalDirectCost,
    grossProfit,
    operatingExpenses,
    netProfit,
    cashCollectedIn,
    cashPaidOut,
    netCashFlow,
    totalGstCollected,
  };
}
