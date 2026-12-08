import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  BarChart3,
  Building2,
  ChevronRight,
  Cloud,
  CreditCard,
  LogOut,
  Moon,
  Receipt,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react-native';
import { CustomHeader, StatusBadge } from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import { computePendingPaymentsOverview } from '../../utils/pendingPayments';
import { useResponsiveLayout } from '../../utils/responsive';
import type { AppStackParamList } from '../../navigation/types';

type MenuRoute = keyof Omit<AppStackParamList, 'MainTabs' | 'Notifications'>;

export function MoreScreen() {
  const { colors, isDark, toggleTheme } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { business, user, logout } = useAuthStore();
  const { customers, sales, repairs, syncQueue, isSyncing, syncNow } =
    useBusinessStore();

  const pendingCount = syncQueue.filter(q => q.status === 'pending').length;
  const pendingOverview = useMemo(
    () => computePendingPaymentsOverview({ customers, sales, repairs }),
    [customers, sales, repairs],
  );

  const operationsGroup: Array<{
    title: string;
    route: MenuRoute;
    icon: React.ReactNode;
    bg: string;
    badge?: string;
  }> = [
      {
        title: 'Payments',
        route: 'Payments',
        icon: <CreditCard size={18} color={colors.success} />,
        bg: colors.successSoft,
        badge:
          pendingOverview.customersWithDueCount > 0
            ? `${pendingOverview.customersWithDueCount} Due`
            : undefined,
      },
      {
        title: 'Customers',
        route: 'Customers',
        icon: <Users size={18} color={colors.primary} />,
        bg: colors.primarySoft,
      },
      {
        title: 'Suppliers',
        route: 'Suppliers',
        icon: <Truck size={18} color={colors.secondaryBlue} />,
        bg: colors.primarySoft,
      },
      {
        title: 'Purchases',
        route: 'Purchases',
        icon: <ShoppingBag size={18} color={colors.purple} />,
        bg: colors.purpleSoft,
      },
      {
        title: 'Expenses',
        route: 'Expenses',
        icon: <Receipt size={18} color={colors.warning} />,
        bg: colors.warningSoft,
      },
    ];

  const systemGroup: Array<{
    title: string;
    route: MenuRoute;
    icon: React.ReactNode;
    bg: string;
  }> = [
      {
        title: 'Reports & Analytics',
        route: 'Reports',
        icon: <BarChart3 size={18} color={colors.primary} />,
        bg: colors.primarySoft,
      },
      {
        title: 'Business Profile',
        route: 'BusinessProfile',
        icon: <Building2 size={18} color={colors.secondaryBlue} />,
        bg: colors.primarySoft,
      },
    ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Menu"
        subtitle={business?.name || 'N.K Technologies Billing App'}
        rightAccessory={
          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.syncIcon,
              {
                backgroundColor: isDark
                  ? colors.primarySoft
                  : colors.borderSubtle,
              },
            ]}
          >
            <Moon size={18} color={colors.primary} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          layout.containerStyle,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: layout.tabBottomPadding,
          },
        ]}
      >
        {/* Compact Cloud Sync Row */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => syncNow()}
          style={[
            styles.syncCard,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[styles.syncIcon, { backgroundColor: colors.primarySoft }]}
          >
            <Cloud size={18} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.syncTitle, { color: colors.textPrimary }]}>
              {user?.fullName || 'Owner'}
            </Text>
            <Text style={[styles.syncSub, { color: colors.textSecondary }]}>
              {isSyncing
                ? 'Syncing with Supabase...'
                : pendingCount > 0
                  ? `${pendingCount} offline item(s) — tap to sync`
                  : 'Cloud sync ready'}
            </Text>
          </View>
          <StatusBadge
            label={pendingCount > 0 ? `${pendingCount}` : 'Synced'}
            variant={pendingCount > 0 ? 'warning' : 'success'}
          />
        </TouchableOpacity>

        {/* Grouped Section 1: Business Operations */}
        <View style={styles.groupWrap}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
            BUSINESS
          </Text>
          <View
            style={[
              styles.groupCard,
              shadows.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {operationsGroup.map((item, idx) => (
              <TouchableOpacity
                key={item.title}
                activeOpacity={0.75}
                onPress={() => navigation.navigate(item.route)}
                style={[
                  styles.menuRow,
                  idx < operationsGroup.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                  {item.icon}
                </View>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {item.title}
                </Text>
                {item.badge ? (
                  <StatusBadge label={item.badge} variant="danger" />
                ) : null}
                <ChevronRight size={17} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Grouped Section 2: Analytics & Preferences */}
        <View style={styles.groupWrap}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
            INSIGHTS & SETTINGS
          </Text>
          <View
            style={[
              styles.groupCard,
              shadows.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {systemGroup.map((item, idx) => (
              <TouchableOpacity
                key={item.title}
                activeOpacity={0.75}
                onPress={() => navigation.navigate(item.route)}
                style={[
                  styles.menuRow,
                  idx < systemGroup.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                  {item.icon}
                </View>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {item.title}
                </Text>
                <ChevronRight size={17} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          onPress={() => logout()}
          activeOpacity={0.85}
          style={[
            styles.logoutBtn,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: colors.danger,
            },
          ]}
        >
          <LogOut size={17} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>
            Sign Out
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  content: {
    paddingTop: spacing.lg,
    gap: spacing.xl,
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
  syncIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTitle: {
    ...typography.subtitle,
  },
  syncSub: {
    ...typography.caption,
  },
  groupWrap: {
    gap: spacing.xs + 2,
  },
  groupLabel: {
    ...typography.micro,
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    ...typography.bodyMedium,
    fontWeight: '600',
    flex: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  logoutText: {
    ...typography.subtitle,
  },
});
