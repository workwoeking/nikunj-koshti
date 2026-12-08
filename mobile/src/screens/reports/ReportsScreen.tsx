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
import { FileSpreadsheet, ReceiptText } from 'lucide-react-native';
import {
  CustomHeader,
  DateRangePicker,
  EmptyState,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import {
  getDateRangeForPreset,
  isDateWithinRange,
  type DateRange,
} from '../../utils/dateFilters';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';
import {
  buildCsvReport,
  buildExcelBase64Report,
} from '../../services/invoiceTemplates';
import { sharePrintableDocument } from '../../services/bluetoothPrinter';

type ModeFilter = 'all' | 'cash' | 'upi' | 'pending';

export function ReportsScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { sales } = useBusinessStore();

  const [dateRange, setDateRange] = useState<DateRange>(() =>
    getDateRangeForPreset('today'),
  );
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');

  // All finalized bills within selected date range
  const dateSales = useMemo(
    () =>
      sales.filter(
        s =>
          s.status === 'finalized' && isDateWithinRange(s.saleDate, dateRange),
      ),
    [sales, dateRange],
  );

  // Totals across selected date range
  const totals = useMemo(() => {
    let totalSales = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let pendingTotal = 0;

    for (const bill of dateSales) {
      totalSales += bill.grandTotal;
      if (bill.balanceDue > 0) {
        pendingTotal += bill.balanceDue;
      }
      if (bill.amountReceived > 0) {
        if (bill.paymentMode === 'upi') {
          upiTotal += bill.amountReceived;
        } else {
          cashTotal += bill.amountReceived;
        }
      }
    }

    return { totalSales, cashTotal, upiTotal, pendingTotal };
  }, [dateSales]);

  const visibleBills = useMemo(() => {
    return dateSales.filter(bill => {
      if (modeFilter === 'cash') {
        return bill.paymentMode === 'cash' && bill.balanceDue <= 0;
      }
      if (modeFilter === 'upi') {
        return bill.paymentMode === 'upi' && bill.balanceDue <= 0;
      }
      if (modeFilter === 'pending') {
        return bill.balanceDue > 0;
      }
      return true;
    });
  }, [dateSales, modeFilter]);

  const handleExport = async () => {
    if (visibleBills.length === 0) {
      Alert.alert('No Entries', 'Selected date mein koi bill entry nahi hai.');
      return;
    }
    const rows = visibleBills.map(b => ({
      BillNo: b.invoiceNumber,
      Date: formatDisplayDate(b.saleDate),
      Customer: b.customerName,
      Mobile: b.customerMobile,
      Items: b.items.map(i => `${i.description} x${i.quantity}`).join('; '),
      Mode: b.balanceDue > 0 ? 'PENDING' : b.paymentMode.toUpperCase(),
      Total: b.grandTotal,
      Received: b.amountReceived,
      Pending: b.balanceDue,
    }));
    buildExcelBase64Report('Sales Report', rows);
    const csv = buildCsvReport(rows);
    await sharePrintableDocument(
      `Sales Report (${dateRange.startDate})`,
      csv,
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Sales Report"
        subtitle={`${formatDisplayDate(dateRange.startDate)}${
          dateRange.startDate !== dateRange.endDate
            ? ` → ${formatDisplayDate(dateRange.endDate)}`
            : ''
        }`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={handleExport}
            style={[styles.exportBtn, { backgroundColor: colors.primary }]}
          >
            <FileSpreadsheet size={15} color={colors.textInverse} />
            <Text style={[styles.exportText, { color: colors.textInverse }]}>
              Export
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          layout.containerStyle,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: layout.stackBottomPadding,
          },
        ]}
      >
        {/* Date Picker Strip */}
        <DateRangePicker
          value={dateRange}
          onChange={setDateRange}
          presets={['today', 'yesterday', 'this_week', 'this_month', 'custom']}
        />

        {/* Hero Total Sales + Cash / UPI / Pending Breakdown */}
        <View style={[styles.heroCard, shadows.elevated]}>
          <View style={styles.heroHead}>
            <Text style={styles.heroLabel}>Total Sales</Text>
            <Text style={styles.heroCount}>{dateSales.length} Bill(s)</Text>
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.heroTotal, { fontSize: layout.scaleFont(32) }]}
          >
            {formatINR(totals.totalSales)}
          </Text>

          <View style={styles.breakdownRow}>
            <View style={styles.breakCol}>
              <Text style={styles.breakLabel}>Cash</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.breakVal}
              >
                {formatINR(totals.cashTotal)}
              </Text>
            </View>
            <View style={styles.breakSep} />
            <View style={styles.breakCol}>
              <Text style={styles.breakLabel}>UPI</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.breakVal}
              >
                {formatINR(totals.upiTotal)}
              </Text>
            </View>
            <View style={styles.breakSep} />
            <View style={styles.breakCol}>
              <Text style={styles.breakLabel}>Pending</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.breakVal}
              >
                {formatINR(totals.pendingTotal)}
              </Text>
            </View>
          </View>
        </View>

        {/* Mode Filter Pills */}
        <View style={styles.modeRow}>
          {(
            [
              { key: 'all', label: `All (${dateSales.length})` },
              { key: 'cash', label: 'Cash' },
              { key: 'upi', label: 'UPI' },
              { key: 'pending', label: 'Pending' },
            ] as const
          ).map(item => {
            const active = modeFilter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setModeFilter(item.key)}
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
                    {
                      color: active ? colors.textInverse : colors.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Bill Entries List */}
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Bill Entries ({visibleBills.length})
        </Text>

        {visibleBills.length === 0 ? (
          <EmptyState
            title="No Bill Entries on This Date"
            description="Selected date ya filter mein koi sale bill nahi bana hai. Upar se dusri date select karein."
            icon={<ReceiptText size={26} color={colors.primary} />}
          />
        ) : (
          visibleBills.map(bill => {
            const isPending = bill.balanceDue > 0;
            const modeLabel = isPending
              ? 'PENDING'
              : bill.paymentMode === 'upi'
              ? 'UPI'
              : 'CASH';
            const badgeVariant = isPending
              ? 'danger'
              : bill.paymentMode === 'upi'
              ? 'primary'
              : 'success';

            return (
              <View
                key={bill.id}
                style={[
                  styles.entryCard,
                  shadows.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.entryTop}>
                  <View style={styles.flex}>
                    <Text
                      style={[styles.billNo, { color: colors.textPrimary }]}
                    >
                      {bill.invoiceNumber} • {bill.customerName}
                    </Text>
                    <Text
                      style={[styles.billMeta, { color: colors.textSecondary }]}
                    >
                      {formatDisplayDate(bill.saleDate)}
                      {bill.customerMobile ? ` • ${bill.customerMobile}` : ''}
                    </Text>
                  </View>
                  <StatusBadge label={modeLabel} variant={badgeVariant} />
                </View>

                <Text
                  numberOfLines={2}
                  style={[styles.itemsSummary, { color: colors.textSecondary }]}
                >
                  {bill.items
                    .map(i => `${i.description} × ${i.quantity}`)
                    .join(', ')}
                </Text>

                <View
                  style={[
                    styles.entryBottom,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  <Text
                    style={[styles.billMeta, { color: colors.textSecondary }]}
                  >
                    {isPending
                      ? `Baki: ${formatINR(bill.balanceDue)}`
                      : `Paid via ${modeLabel}`}
                  </Text>
                  <Text
                    style={[styles.entryAmount, { color: colors.primary }]}
                  >
                    {formatINR(bill.grandTotal)}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  exportText: {
    ...typography.caption,
    fontWeight: '700',
  },
  content: {
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  heroCard: {
    backgroundColor: '#155EEF',
    borderRadius: 22,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  heroHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLabel: {
    color: '#D1E0FF',
    fontSize: 13,
    fontWeight: '600',
  },
  heroCount: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  heroTotal: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 24, 40, 0.24)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    marginTop: 4,
  },
  breakCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  breakSep: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  breakLabel: {
    fontSize: 11,
    color: '#D1E0FF',
  },
  breakVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipText: {
    ...typography.micro,
    fontWeight: '700',
  },
  sectionTitle: {
    ...typography.h3,
    marginTop: 2,
  },
  entryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  billNo: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  billMeta: {
    ...typography.caption,
  },
  itemsSummary: {
    ...typography.body,
  },
  entryBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  entryAmount: {
    ...typography.h3,
    fontWeight: '800',
  },
});
