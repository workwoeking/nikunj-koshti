import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  IndianRupee,
  PackagePlus,
  ReceiptText,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react-native';
import {
  BrandLogo,
  DashboardCard,
  DateRangePicker,
  EmptyState,
  InvoiceCard,
  StatusBadge,
} from '../../components/ui';
import { BarChartCard } from '../../components/charts/BarChartCard';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import {
  getDateRangeForPreset,
  isDateWithinRange,
  type DateRange,
} from '../../utils/dateFilters';
import { formatDateISO, formatINR } from '../../utils/formatters';
import type { AppStackParamList } from '../../navigation/types';

export function DashboardScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const rootNav =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user, business } = useAuthStore();
  const {
    sales,
    repairs,
    products,
    customers,
    payments,
    notifications,
    syncQueue,
  } = useBusinessStore();

  const [dateRange, setDateRange] = useState<DateRange>(() =>
    getDateRangeForPreset('this_month'),
  );

  const todayISO = formatDateISO();
  const unreadCount = notifications.filter(n => !n.isRead).length;
  const pendingSyncCount = syncQueue.filter(q => q.status === 'pending').length;

  const metrics = useMemo(() => {
    const validSales = sales.filter(s => s.status === 'finalized');
    const rangedSales = validSales.filter(s =>
      isDateWithinRange(s.saleDate, dateRange),
    );
    const todaySalesList = validSales.filter(s => s.saleDate === todayISO);
    const todaySalesTotal = todaySalesList.reduce(
      (sum, s) => sum + s.grandTotal,
      0,
    );
    const totalSales = rangedSales.reduce((sum, s) => sum + s.grandTotal, 0);

    const todayCollection = payments
      .filter(
        p =>
          p.direction === 'in' &&
          p.status === 'completed' &&
          p.paymentDate === todayISO,
      )
      .reduce((sum, p) => sum + p.amount, 0);

    const pendingPayments = validSales.reduce((sum, s) => sum + s.balanceDue, 0);
    const totalCustomers = customers.filter(c => !c.isArchived).length;
    const activeRepairs = repairs.filter(
      r => !['delivered', 'cancelled'].includes(r.status),
    ).length;
    const completedRepairs = repairs.filter(
      r => r.status === 'delivered' || r.status === 'ready',
    ).length;
    const lowStockCount = products.filter(
      p => p.isActive && p.currentStock <= p.minStock,
    ).length;

    const repairRevenue = repairs
      .filter(
        r =>
          r.status !== 'cancelled' &&
          isDateWithinRange(r.createdAt, dateRange),
      )
      .reduce((sum, r) => sum + r.finalCost, 0);

    const paymentModes = {
      Cash: 0,
      UPI: 0,
      Bank: 0,
    };
    payments
      .filter(
        p =>
          p.direction === 'in' &&
          p.status === 'completed' &&
          isDateWithinRange(p.paymentDate, dateRange),
      )
      .forEach(p => {
        if (p.paymentMode === 'cash') {
          paymentModes.Cash += p.amount;
        } else if (p.paymentMode === 'upi') {
          paymentModes.UPI += p.amount;
        } else {
          paymentModes.Bank += p.amount;
        }
      });

    // Last 5 days bar data
    const dailyBars = Array.from({ length: 5 }).map((_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (4 - idx));
      const iso = formatDateISO(d);
      const val = validSales
        .filter(s => s.saleDate === iso)
        .reduce((sum, s) => sum + s.grandTotal, 0);
      return {
        label: iso.slice(5),
        value: val,
      };
    });

    return {
      todaySalesTotal,
      totalSales,
      todayCollection,
      pendingPayments,
      totalCustomers,
      activeRepairs,
      completedRepairs,
      lowStockCount,
      repairRevenue,
      paymentModes,
      dailyBars,
    };
  }, [sales, repairs, products, customers, payments, dateRange, todayISO]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      return 'Good Morning';
    }
    if (hour < 17) {
      return 'Good Afternoon';
    }
    return 'Good Evening';
  }, []);

  const recentSales = sales.slice(0, 5);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Premium Top Bar */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + spacing.md,
            backgroundColor: colors.darkNavy,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <BrandLogo size={42} variant="primary" />
            <View style={styles.headerText}>
              <Text style={styles.greetingText}>
                {greeting}, {user?.fullName || 'Owner'}
              </Text>
              <Text numberOfLines={1} style={styles.businessName}>
                {business?.name || 'Printer Business Pro'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => rootNav.navigate('Notifications')}
              style={styles.iconCircle}
            >
              <Bell size={19} color="#FFFFFF" />
              {unreadCount > 0 ? (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => rootNav.navigate('BusinessProfile')}
              style={styles.profileCircle}
            >
              <Text style={styles.profileInitial}>
                {(user?.fullName?.[0] || 'P').toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.syncStrip}>
          <StatusBadge
            label={
              pendingSyncCount > 0
                ? `${pendingSyncCount} Pending Offline Sync`
                : 'Offline-Ready • All Synced'
            }
            variant={pendingSyncCount > 0 ? 'warning' : 'success'}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Date Filter Strip */}
        <DateRangePicker
          value={dateRange}
          onChange={setDateRange}
          presets={['today', 'yesterday', 'this_week', 'this_month', 'custom']}
        />

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Quick Actions
          </Text>
        </View>
        <View style={styles.quickGrid}>
          {[
            {
              label: 'New Bill',
              icon: <ReceiptText size={20} color={colors.primary} />,
              bg: colors.primarySoft,
              onPress: () =>
                (rootNav as unknown as { navigate: (s: string, p?: object) => void }).navigate(
                  'Billing',
                  { openNewBill: true },
                ),
            },
            {
              label: 'New Repair',
              icon: <Wrench size={20} color={colors.purple} />,
              bg: colors.purpleSoft,
              onPress: () =>
                (rootNav as unknown as { navigate: (s: string, p?: object) => void }).navigate(
                  'Repair',
                  { openNewJob: true },
                ),
            },
            {
              label: 'Add Product',
              icon: <PackagePlus size={20} color={colors.success} />,
              bg: colors.successSoft,
              onPress: () =>
                (rootNav as unknown as { navigate: (s: string, p?: object) => void }).navigate(
                  'Stock',
                  { openAddProduct: true },
                ),
            },
            {
              label: 'Add Customer',
              icon: <UserPlus size={20} color={colors.warning} />,
              bg: colors.warningSoft,
              onPress: () => rootNav.navigate('Customers', { openAdd: true }),
            },
          ].map(action => (
            <TouchableOpacity
              key={action.label}
              onPress={action.onPress}
              activeOpacity={0.85}
              style={[
                styles.quickBtn,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: action.bg }]}>
                {action.icon}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.quickLabel, { color: colors.textPrimary }]}
              >
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 8 KPI Dashboard Cards */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Business Overview
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <DashboardCard
            title="Today's Sales"
            value={formatINR(metrics.todaySalesTotal)}
            tone="primary"
            icon={<IndianRupee size={16} color={colors.primary} />}
            style={styles.kpiCard}
          />
          <DashboardCard
            title="Total Sales"
            value={formatINR(metrics.totalSales)}
            tone="success"
            icon={<TrendingUp size={16} color={colors.success} />}
            style={styles.kpiCard}
          />
        </View>

        <View style={styles.kpiRow}>
          <DashboardCard
            title="Today's Collection"
            value={formatINR(metrics.todayCollection)}
            tone="success"
            icon={<Wallet size={16} color={colors.success} />}
            style={styles.kpiCard}
          />
          <DashboardCard
            title="Pending Payments"
            value={formatINR(metrics.pendingPayments)}
            tone="danger"
            icon={<Clock size={16} color={colors.danger} />}
            onPress={() => rootNav.navigate('Payments')}
            style={styles.kpiCard}
          />
        </View>

        <View style={styles.kpiRow}>
          <DashboardCard
            title="Total Customers"
            value={String(metrics.totalCustomers)}
            tone="primary"
            icon={<Users size={16} color={colors.primary} />}
            onPress={() => rootNav.navigate('Customers')}
            style={styles.kpiCard}
          />
          <DashboardCard
            title="Active Repairs"
            value={String(metrics.activeRepairs)}
            tone="purple"
            icon={<Wrench size={16} color={colors.purple} />}
            style={styles.kpiCard}
          />
        </View>

        <View style={styles.kpiRow}>
          <DashboardCard
            title="Completed Repairs"
            value={String(metrics.completedRepairs)}
            tone="success"
            icon={<CheckCircle2 size={16} color={colors.success} />}
            style={styles.kpiCard}
          />
          <DashboardCard
            title="Low Stock Alerts"
            value={String(metrics.lowStockCount)}
            tone={metrics.lowStockCount > 0 ? 'warning' : 'success'}
            icon={<AlertTriangle size={16} color={colors.warning} />}
            style={styles.kpiCard}
          />
        </View>

        {/* Live Analytics Charts */}
        <BarChartCard
          title="Recent Sales Trend"
          subtitle="Last 5 days finalized invoice totals"
          data={metrics.dailyBars}
          emptyMessage="Create your first bill to view live sales trends."
        />

        <BarChartCard
          title="Sales vs Repair Revenue"
          subtitle="Selected date range comparison"
          data={[
            { label: 'Sales', value: metrics.totalSales, color: colors.primary },
            {
              label: 'Repairs',
              value: metrics.repairRevenue,
              color: colors.purple,
            },
            {
              label: 'Cash In',
              value: metrics.paymentModes.Cash,
              color: colors.success,
            },
            {
              label: 'UPI In',
              value: metrics.paymentModes.UPI,
              color: colors.secondaryBlue,
            },
          ]}
          emptyMessage="Record sales, repairs, or payments to populate revenue analytics."
        />

        {/* Recent Transactions */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Recent Transactions
          </Text>
          <TouchableOpacity onPress={() => rootNav.navigate('Reports')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>
              View Reports
            </Text>
          </TouchableOpacity>
        </View>

        {recentSales.length === 0 ? (
          <EmptyState
            title="No Invoices Yet"
            description="Create your first GST or Non-GST bill to see live sales and collection records here."
            actionLabel="Create First Bill"
            onAction={() =>
              (rootNav as unknown as { navigate: (s: string, p?: object) => void }).navigate(
                'Billing',
                { openNewBill: true },
              )
            }
          />
        ) : (
          <View style={styles.listGap}>
            {recentSales.map(inv => (
              <InvoiceCard key={inv.id} invoice={inv} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  headerText: {
    flex: 1,
  },
  greetingText: {
    ...typography.caption,
    color: '#98A2B3',
  },
  businessName: {
    ...typography.h3,
    color: '#FFFFFF',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F04438',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  profileCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2E90FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    ...typography.subtitle,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  syncStrip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
  },
  seeAll: {
    ...typography.caption,
    fontWeight: '700',
  },
  quickGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickBtn: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: spacing.sm,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    ...typography.micro,
    textAlign: 'center',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  kpiCard: {
    flex: 1,
  },
  listGap: {
    gap: spacing.md,
  },
});
