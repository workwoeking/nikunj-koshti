import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Download, FileSpreadsheet } from 'lucide-react-native';
import {
  CustomHeader,
  DashboardCard,
  DateRangePicker,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import {
  getDateRangeForPreset,
  isDateWithinRange,
  type DateRange,
} from '../../utils/dateFilters';
import { calculateProfitAndLoss } from '../../utils/profitCalculations';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import {
  buildCsvReport,
  buildExcelBase64Report,
} from '../../services/invoiceTemplates';
import { sharePrintableDocument } from '../../services/bluetoothPrinter';

const REPORT_TYPES = [
  { id: 'profit_loss', label: 'Profit & Loss' },
  { id: 'daily_sales', label: 'Daily Sales' },
  { id: 'weekly_sales', label: 'Weekly Sales' },
  { id: 'monthly_sales', label: 'Monthly Sales' },
  { id: 'yearly_sales', label: 'Yearly Sales' },
  { id: 'gst', label: 'GST Report' },
  { id: 'purchase', label: 'Purchase Report' },
  { id: 'repair', label: 'Repairing Report' },
  { id: 'product_sales', label: 'Product Sales' },
  { id: 'stock', label: 'Stock Report' },
  { id: 'customer_ledger', label: 'Customer Ledger' },
  { id: 'supplier_ledger', label: 'Supplier Ledger' },
  { id: 'payment_collection', label: 'Payment Collection' },
  { id: 'expense', label: 'Expense Report' },
] as const;

type ReportId = (typeof REPORT_TYPES)[number]['id'];

export function ReportsScreen() {
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const {
    sales,
    purchases,
    repairs,
    products,
    customers,
    suppliers,
    payments,
    expenses,
  } = useBusinessStore();

  const [selectedReport, setSelectedReport] = useState<ReportId>('profit_loss');
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    getDateRangeForPreset('this_month'),
  );

  const activeRange = useMemo(() => {
    if (selectedReport === 'daily_sales') {
      return getDateRangeForPreset('today');
    }
    if (selectedReport === 'weekly_sales') {
      return getDateRangeForPreset('this_week');
    }
    if (selectedReport === 'monthly_sales') {
      return getDateRangeForPreset('this_month');
    }
    if (selectedReport === 'yearly_sales') {
      return getDateRangeForPreset('this_year');
    }
    return dateRange;
  }, [selectedReport, dateRange]);

  const rangedSales = useMemo(
    () => sales.filter(s => isDateWithinRange(s.saleDate, activeRange)),
    [sales, activeRange],
  );
  const rangedPurchases = useMemo(
    () => purchases.filter(p => isDateWithinRange(p.purchaseDate, activeRange)),
    [purchases, activeRange],
  );
  const rangedRepairs = useMemo(
    () => repairs.filter(r => isDateWithinRange(r.createdAt, activeRange)),
    [repairs, activeRange],
  );
  const rangedPayments = useMemo(
    () => payments.filter(p => isDateWithinRange(p.paymentDate, activeRange)),
    [payments, activeRange],
  );
  const rangedExpenses = useMemo(
    () => expenses.filter(e => isDateWithinRange(e.expenseDate, activeRange)),
    [expenses, activeRange],
  );

  const pnl = useMemo(
    () =>
      calculateProfitAndLoss({
        sales: rangedSales,
        repairs: rangedRepairs,
        expenses: rangedExpenses,
        payments: rangedPayments,
      }),
    [rangedSales, rangedRepairs, rangedExpenses, rangedPayments],
  );

  const tableRows: Array<Record<string, string | number>> = useMemo(() => {
    switch (selectedReport) {
      case 'profit_loss':
        return [
          { Metric: 'Product Sales Revenue', Amount: pnl.productSalesRevenue },
          { Metric: 'Repair & Service Revenue', Amount: pnl.repairServiceRevenue },
          { Metric: 'Refunds', Amount: -pnl.refundsTotal },
          { Metric: 'Net Revenue', Amount: pnl.netRevenue },
          { Metric: 'Product Cost (COGS)', Amount: -pnl.productCostOfGoods },
          { Metric: 'Repair Parts Cost', Amount: -pnl.repairPartsCost },
          { Metric: 'Gross Profit', Amount: pnl.grossProfit },
          { Metric: 'Operating Expenses', Amount: -pnl.operatingExpenses },
          { Metric: 'Net Profit', Amount: pnl.netProfit },
          { Metric: 'Cash Collected In', Amount: pnl.cashCollectedIn },
          { Metric: 'Cash Paid Out', Amount: pnl.cashPaidOut },
          { Metric: 'GST Collected', Amount: pnl.totalGstCollected },
        ];
      case 'gst':
        return rangedSales
          .filter(s => s.status === 'finalized' && s.invoiceType === 'gst')
          .map(s => ({
            Invoice: s.invoiceNumber,
            Date: s.saleDate,
            Customer: s.customerName,
            Taxable: s.taxableAmount,
            CGST: s.cgstAmount,
            SGST: s.sgstAmount,
            IGST: s.igstAmount,
            TotalTax: s.totalTax,
          }));
      case 'purchase':
        return rangedPurchases.map(p => ({
          Invoice: p.purchaseInvoiceNumber,
          Supplier: p.supplierName,
          Date: p.purchaseDate,
          Total: p.totalAmount,
          Paid: p.paidAmount,
          Due: p.dueAmount,
        }));
      case 'repair':
        return rangedRepairs.map(r => ({
          JobID: r.jobNumber,
          Customer: r.customerName,
          Printer: `${r.printerBrand} ${r.printerModel}`,
          Status: r.status,
          FinalCost: r.finalCost,
          Remaining: r.remainingPayment,
        }));
      case 'product_sales': {
        const agg = new Map<string, { qty: number; rev: number }>();
        rangedSales
          .filter(s => s.status === 'finalized')
          .forEach(s => {
            s.items.forEach(i => {
              const cur = agg.get(i.description) ?? { qty: 0, rev: 0 };
              agg.set(i.description, {
                qty: cur.qty + i.quantity,
                rev: cur.rev + i.lineTotal,
              });
            });
          });
        return Array.from(agg.entries()).map(([Product, v]) => ({
          Product,
          Quantity: v.qty,
          Revenue: v.rev,
        }));
      }
      case 'stock':
        return products.map(p => ({
          Product: p.name,
          Category: p.category,
          Stock: p.currentStock,
          MinStock: p.minStock,
          Valuation: p.currentStock * p.purchasePrice,
        }));
      case 'customer_ledger':
        return customers.map(c => ({
          Customer: c.name,
          Mobile: c.mobile,
          Outstanding: c.currentBalance,
        }));
      case 'supplier_ledger':
        return suppliers.map(s => ({
          Supplier: s.name,
          Mobile: s.mobile,
          Payable: s.currentBalance,
        }));
      case 'payment_collection':
        return rangedPayments.map(p => ({
          Ref: p.referenceNumber,
          Party: p.partyName,
          Direction: p.direction.toUpperCase(),
          Mode: p.paymentMode.toUpperCase(),
          Date: p.paymentDate,
          Amount: p.amount,
        }));
      case 'expense':
        return rangedExpenses.map(e => ({
          Title: e.title,
          Category: e.category,
          Date: e.expenseDate,
          Mode: e.paymentMode,
          Amount: e.amount,
        }));
      default:
        return rangedSales
          .filter(s => s.status === 'finalized')
          .map(s => ({
            Invoice: s.invoiceNumber,
            Customer: s.customerName,
            Date: s.saleDate,
            Total: s.grandTotal,
            Received: s.amountReceived,
            Due: s.balanceDue,
          }));
    }
  }, [
    selectedReport,
    pnl,
    rangedSales,
    rangedPurchases,
    rangedRepairs,
    products,
    customers,
    suppliers,
    rangedPayments,
    rangedExpenses,
  ]);

  const reportTitle =
    REPORT_TYPES.find(r => r.id === selectedReport)?.label ?? 'Report';

  const handleExportExcel = async () => {
    if (tableRows.length === 0) {
      Alert.alert('No Data', 'No records available in this date range to export.');
      return;
    }
    // Generates valid XLSX workbook + CSV for instant Android sharing
    buildExcelBase64Report(reportTitle, tableRows);
    const csv = buildCsvReport(tableRows);
    await sharePrintableDocument(`${reportTitle} (${activeRange.startDate})`, csv);
  };

  const handleExportPdfSummary = async () => {
    const lines = [
      `PRINTER BUSINESS PRO — ${reportTitle.toUpperCase()}`,
      `Period: ${formatDisplayDate(activeRange.startDate)} to ${formatDisplayDate(activeRange.endDate)}`,
      '-------------------------------------------',
      ...tableRows.map(row =>
        Object.entries(row)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | '),
      ),
    ];
    await sharePrintableDocument(`${reportTitle} Summary`, lines.join('\n'));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Reports & Analytics"
        subtitle="14 Live Business Reports"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <DateRangePicker value={dateRange} onChange={setDateRange} />

        {/* 14 Report Selector Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {REPORT_TYPES.map(rep => {
            const active = selectedReport === rep.id;
            return (
              <TouchableOpacity
                key={rep.id}
                onPress={() => setSelectedReport(rep.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.textInverse : colors.textPrimary },
                  ]}
                >
                  {rep.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Financial Clarity KPI Cards (Gross Profit vs Net Profit vs Cash Collection) */}
        <View style={styles.kpiRow}>
          <DashboardCard
            title="Gross Profit"
            value={formatINR(pnl.grossProfit)}
            subtitle={`Net Rev: ${formatINR(pnl.netRevenue)}`}
            tone="primary"
            style={styles.flex}
          />
          <DashboardCard
            title="Net Profit"
            value={formatINR(pnl.netProfit)}
            subtitle={`Exp: ${formatINR(pnl.operatingExpenses)}`}
            tone={pnl.netProfit >= 0 ? 'success' : 'danger'}
            style={styles.flex}
          />
        </View>
        <View style={styles.kpiRow}>
          <DashboardCard
            title="Cash Collection"
            value={formatINR(pnl.cashCollectedIn)}
            subtitle={`Paid Out: ${formatINR(pnl.cashPaidOut)}`}
            tone="success"
            style={styles.flex}
          />
          <DashboardCard
            title="GST Collected"
            value={formatINR(pnl.totalGstCollected)}
            subtitle={`Refunds: ${formatINR(pnl.refundsTotal)}`}
            tone="purple"
            style={styles.flex}
          />
        </View>

        {/* Export Actions */}
        <View style={styles.kpiRow}>
          <View style={styles.flex}>
            <PrimaryButton
              title="Export Excel / CSV"
              leftIcon={<FileSpreadsheet size={16} color="#FFFFFF" />}
              onPress={handleExportExcel}
            />
          </View>
          <View style={styles.flex}>
            <SecondaryButton
              title="Export PDF Text"
              leftIcon={<Download size={16} color={colors.primary} />}
              onPress={handleExportPdfSummary}
            />
          </View>
        </View>

        {/* Live Report Rows */}
        <View
          style={[
            styles.tableCard,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.tableTitle, { color: colors.textPrimary }]}>
            {reportTitle} ({tableRows.length} rows)
          </Text>
          {tableRows.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No actual business records found in {formatDisplayDate(activeRange.startDate)} – {formatDisplayDate(activeRange.endDate)}.
            </Text>
          ) : (
            tableRows.map((row, idx) => (
              <View
                key={idx}
                style={[
                  styles.dataRow,
                  { borderBottomColor: colors.borderSubtle },
                ]}
              >
                {Object.entries(row).map(([k, v]) => (
                  <View key={k} style={styles.kvRow}>
                    <Text style={[styles.kText, { color: colors.textSecondary }]}>
                      {k}
                    </Text>
                    <Text style={[styles.vText, { color: colors.textPrimary }]}>
                      {typeof v === 'number' &&
                      !['Quantity', 'Stock', 'MinStock'].includes(k)
                        ? formatINR(v)
                        : String(v)}
                    </Text>
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  chipRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 2 },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { ...typography.micro },
  kpiRow: { flexDirection: 'row', gap: spacing.md },
  tableCard: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  tableTitle: { ...typography.h3 },
  emptyText: { ...typography.body },
  dataRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, gap: 4 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  kText: { ...typography.caption },
  vText: { ...typography.caption, fontWeight: '700' },
});
