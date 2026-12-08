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
  BarChart3,
  ChevronRight,
  PackagePlus,
  ReceiptText,
  Wrench,
} from 'lucide-react-native';
import { BrandLogo, InvoiceCard } from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import {
  getDateRangeForPreset,
  isDateWithinRange,
} from '../../utils/dateFilters';
import { computePendingPaymentsOverview } from '../../utils/pendingPayments';
import { formatDateISO, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';
import type { AppStackParamList } from '../../navigation/types';

export function DashboardScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const rootNav =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user, business } = useAuthStore();
  const { sales, repairs, products, customers, payments } =
    useBusinessStore();

  const [period, setPeriod] = useState<'today' | 'this_month'>('today');

  const todayISO = formatDateISO();

  const pendingOverview = useMemo(
    () => computePendingPaymentsOverview({ customers, sales, repairs }),
    [customers, sales, repairs],
  );

  const summary = useMemo(() => {
    const range = getDateRangeForPreset(period);
    const validSales = sales.filter(s => s.status === 'finalized');
    const periodSales = validSales
      .filter(s => isDateWithinRange(s.saleDate, range))
      .reduce((sum, s) => sum + s.grandTotal, 0);

    const periodCollection = payments
      .filter(
        p =>
          p.direction === 'in' &&
          p.status === 'completed' &&
          isDateWithinRange(p.paymentDate, range),
      )
      .reduce((sum, p) => sum + p.amount, 0);

    const pendingDue = pendingOverview.totalPendingAmount;
    const activeRepairs = repairs.filter(
      r => !['delivered', 'cancelled'].includes(r.status),
    ).length;
    const menuItemsCount = products.filter(p => p.isActive).length;
    const activeCustomers = customers.filter(c => !c.isArchived).length;

    return {
      periodSales,
      periodCollection,
      pendingDue,
      activeRepairs,
      menuItemsCount,
      activeCustomers,
    };
  }, [sales, repairs, products, customers, payments, period, pendingOverview]);

  const tabNav = rootNav as unknown as {
    navigate: (screen: string, params?: object) => void;
  };

  const recentSales = sales.slice(0, 3);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          layout.containerStyle,
          {
            paddingTop: insets.top + spacing.md,
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: layout.tabBottomPadding,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Clean Top Header */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <BrandLogo size={40} variant="primary" />
            <View style={styles.titleBlock}>
              <Text
                numberOfLines={1}
                style={[styles.bizName, { color: colors.textPrimary }]}
              >
                {business?.name || 'N.K Technologies Billing App'}
              </Text>
              <Text style={[styles.subGreeting, { color: colors.textSecondary }]}>
                Hi, {user?.fullName?.split(' ')[0] || 'Owner'} • {todayISO}
              </Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <TouchableOpacity
              onPress={() => rootNav.navigate('BusinessProfile')}
              activeOpacity={0.8}
              style={[
                styles.avatarPill,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {(user?.fullName?.[0] || 'P').toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Single Sleek Hero Revenue Spotlight Card */}
        <View style={[styles.heroCard, shadows.elevated]}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroLabel}>
              {period === 'today' ? "Today's Sales" : 'This Month Sales'}
            </Text>

            <View style={styles.periodSwitch}>
              {(['today', 'this_month'] as const).map(key => {
                const active = period === key;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setPeriod(key)}
                    style={[
                      styles.periodPill,
                      active && styles.periodPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        active
                          ? styles.periodTextActive
                          : styles.periodTextIdle,
                      ]}
                    >
                      {key === 'today' ? 'Today' : 'Month'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.heroValue, { fontSize: layout.scaleFont(34) }]}
          >
            {formatINR(summary.periodSales)}
          </Text>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroMiniStat}>
              <Text style={styles.heroMiniLabel}>Collected</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.heroMiniVal}
              >
                {formatINR(summary.periodCollection)}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <TouchableOpacity
              onPress={() => rootNav.navigate('Payments')}
              style={styles.heroMiniStat}
            >
              <Text style={styles.heroMiniLabel}>Pending Due</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.heroMiniVal}
              >
                {formatINR(summary.pendingDue)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Live Payment Pending Alert Banner */}
        {pendingOverview.customersWithDueCount > 0 ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => rootNav.navigate('Payments')}
            style={[
              styles.pendingAlertCard,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
              },
            ]}
          >
            <View
              style={[
                styles.pendingAlertIcon,
                { backgroundColor: colors.danger },
              ]}
            >
              <AlertTriangle size={18} color={colors.textInverse} />
            </View>
            <View style={styles.titleBlock}>
              <Text
                style={[styles.pendingAlertTitle, { color: colors.danger }]}
              >
                Payment Pending Alert ({pendingOverview.customersWithDueCount}{' '}
                Customer{pendingOverview.customersWithDueCount > 1 ? 's' : ''})
              </Text>
              <Text
                style={[
                  styles.pendingAlertSub,
                  { color: colors.textPrimary },
                ]}
              >
                {formatINR(pendingOverview.totalPendingAmount)} baki hai — tap
                to view pending list
              </Text>
            </View>
            <ChevronRight size={18} color={colors.danger} />
          </TouchableOpacity>
        ) : null}

        {/* Clean 4 Quick Actions Row */}
        <View style={styles.quickRow}>
          {[
            {
              label: 'New Bill',
              icon: <ReceiptText size={20} color={colors.primary} />,
              bg: colors.primarySoft,
              onPress: () => tabNav.navigate('Billing', { openNewBill: true }),
            },
            {
              label: 'New Repair',
              icon: <Wrench size={20} color={colors.purple} />,
              bg: colors.purpleSoft,
              onPress: () => tabNav.navigate('Repair', { openNewJob: true }),
            },
            {
              label: 'Create Item',
              icon: <PackagePlus size={20} color={colors.success} />,
              bg: colors.successSoft,
              onPress: () => tabNav.navigate('Menu', { openCreateItem: true }),
            },
            {
              label: 'Reports',
              icon: <BarChart3 size={20} color={colors.warning} />,
              bg: colors.warningSoft,
              onPress: () => rootNav.navigate('Reports'),
            },
          ].map(item => (
            <TouchableOpacity
              key={item.label}
              onPress={item.onPress}
              activeOpacity={0.8}
              style={styles.quickItem}
            >
              <View
                style={[
                  styles.quickCircle,
                  shadows.card,
                  layout.isSmallPhone && styles.quickCircleCompact,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.quickInner,
                    layout.isSmallPhone && styles.quickInnerCompact,
                    { backgroundColor: item.bg },
                  ]}
                >
                  {item.icon}
                </View>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={[styles.quickText, { color: colors.textPrimary }]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Single Sleek 3-Column Live Status Strip (Replaces 8 Cluttered Cards!) */}
        <View
          style={[
            styles.stripCard,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => tabNav.navigate('Repair')}
            style={styles.stripCol}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.stripNum, { color: colors.purple }]}
            >
              {summary.activeRepairs}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[styles.stripLabel, { color: colors.textSecondary }]}
            >
              Active Repairs
            </Text>
          </TouchableOpacity>

          <View
            style={[styles.stripSep, { backgroundColor: colors.borderSubtle }]}
          />

          <TouchableOpacity
            onPress={() => tabNav.navigate('Menu')}
            style={styles.stripCol}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.stripNum, { color: colors.success }]}
            >
              {summary.menuItemsCount}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[styles.stripLabel, { color: colors.textSecondary }]}
            >
              Menu Items
            </Text>
          </TouchableOpacity>

          <View
            style={[styles.stripSep, { backgroundColor: colors.borderSubtle }]}
          />

          <TouchableOpacity
            onPress={() => rootNav.navigate('Customers')}
            style={styles.stripCol}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.stripNum, { color: colors.primary }]}
            >
              {summary.activeCustomers}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[styles.stripLabel, { color: colors.textSecondary }]}
            >
              Customers
            </Text>
          </TouchableOpacity>
        </View>

        {/* Minimal Recent Invoices Section */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Recent Bills
          </Text>
          <TouchableOpacity
            onPress={() => tabNav.navigate('Billing')}
            style={styles.seeAllBtn}
          >
            <Text style={[styles.seeAllText, { color: colors.primary }]}>
              See All
            </Text>
            <ChevronRight size={15} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {recentSales.length === 0 ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => tabNav.navigate('Billing', { openNewBill: true })}
            style={[
              styles.minimalEmpty,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <ReceiptText size={22} color={colors.primary} />
            <View style={styles.titleBlock}>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No bills created yet
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Tap here to create your first GST or Non-GST invoice
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : (
          <View style={styles.recentList}>
            {recentSales.map(inv => (
              <InvoiceCard
                key={inv.id}
                invoice={inv}
                onPress={() => tabNav.navigate('Billing')}
              />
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
  content: {
    gap: spacing.xl,
  },
  topBar: {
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
    minWidth: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  bizName: {
    ...typography.h3,
    fontWeight: '700',
  },
  subGreeting: {
    ...typography.caption,
    marginTop: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatarPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#155EEF',
    borderRadius: 24,
    padding: spacing.xl,
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    color: '#D1E0FF',
    fontSize: 13,
    fontWeight: '600',
  },
  periodSwitch: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: radius.pill,
    padding: 3,
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  periodPillActive: {
    backgroundColor: '#FFFFFF',
  },
  periodText: {
    fontSize: 11,
    fontWeight: '700',
  },
  periodTextActive: {
    color: '#155EEF',
  },
  periodTextIdle: {
    color: '#E0EAFF',
  },
  heroValue: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 24, 40, 0.24)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    marginTop: 4,
  },
  heroMiniStat: {
    flex: 1,
    gap: 2,
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: spacing.md,
  },
  heroMiniLabel: {
    fontSize: 11,
    color: '#D1E0FF',
  },
  heroMiniVal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pendingAlertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
  pendingAlertIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingAlertTitle: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  pendingAlertSub: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: 1,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  quickCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCircleCompact: {
    width: 52,
    height: 52,
    borderRadius: 17,
  },
  quickInner: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickInnerCompact: {
    width: 36,
    height: 36,
    borderRadius: 12,
  },
  quickText: {
    ...typography.caption,
    fontWeight: '600',
  },
  stripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: spacing.lg,
  },
  stripCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  stripSep: {
    width: 1,
    height: 32,
  },
  stripNum: {
    fontSize: 20,
    fontWeight: '800',
  },
  stripLabel: {
    ...typography.caption,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    ...typography.caption,
    fontWeight: '700',
  },
  minimalEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
  },
  emptyTitle: {
    ...typography.subtitle,
  },
  emptySub: {
    ...typography.caption,
    marginTop: 2,
  },
  recentList: {
    gap: spacing.md,
  },
});
