import React from 'react';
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
  Receipt,
  Settings,
  ShoppingBag,
  Truck,
  Users,
  Wrench,
} from 'lucide-react-native';
import { CustomHeader, StatusBadge } from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import type { AppStackParamList } from '../../navigation/types';

export function MoreScreen() {
  const { colors } = useAppTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { business, user, logout } = useAuthStore();
  const { syncQueue, isSyncing, syncNow } = useBusinessStore();

  const pendingCount = syncQueue.filter(q => q.status === 'pending').length;

  const menuItems: Array<{
    title: string;
    subtitle: string;
    route: keyof Omit<AppStackParamList, 'MainTabs' | 'Notifications'>;
    icon: React.ReactNode;
    bg: string;
  }> = [
    {
      title: 'Customers',
      subtitle: 'Directory, ledgers & dues',
      route: 'Customers',
      icon: <Users size={20} color={colors.primary} />,
      bg: colors.primarySoft,
    },
    {
      title: 'Suppliers',
      subtitle: 'Vendors, payables & GSTIN',
      route: 'Suppliers',
      icon: <Truck size={20} color={colors.secondaryBlue} />,
      bg: colors.primarySoft,
    },
    {
      title: 'Payments',
      subtitle: 'Customer receipts & supplier payouts',
      route: 'Payments',
      icon: <CreditCard size={20} color={colors.success} />,
      bg: colors.successSoft,
    },
    {
      title: 'Purchases',
      subtitle: 'Stock inward & supplier bills',
      route: 'Purchases',
      icon: <ShoppingBag size={20} color={colors.purple} />,
      bg: colors.purpleSoft,
    },
    {
      title: 'Expenses',
      subtitle: 'Shop rent, salary, tools & utility',
      route: 'Expenses',
      icon: <Receipt size={20} color={colors.warning} />,
      bg: colors.warningSoft,
    },
    {
      title: 'Reports & Analytics',
      subtitle: '14 business reports • PDF & Excel',
      route: 'Reports',
      icon: <BarChart3 size={20} color={colors.primary} />,
      bg: colors.primarySoft,
    },
    {
      title: 'Technicians',
      subtitle: 'Repair staff & assignments',
      route: 'Technicians',
      icon: <Wrench size={20} color={colors.purple} />,
      bg: colors.purpleSoft,
    },
    {
      title: 'Business Profile',
      subtitle: 'Logo, GSTIN, address & owner details',
      route: 'BusinessProfile',
      icon: <Building2 size={20} color={colors.secondaryBlue} />,
      bg: colors.primarySoft,
    },
    {
      title: 'Settings & Printer',
      subtitle: 'Bluetooth 58/80mm, Invoice, Dark Mode, Cloud Sync',
      route: 'Settings',
      icon: <Settings size={20} color={colors.textPrimary} />,
      bg: colors.borderSubtle,
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="More Modules"
        subtitle={business?.name || 'Printer Business Pro'}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Sync & Account Banner */}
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
            <Cloud size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.syncTitle, { color: colors.textPrimary }]}>
              {user?.fullName || 'Owner'} ({user?.role.toUpperCase()})
            </Text>
            <Text style={[styles.syncSub, { color: colors.textSecondary }]}>
              {isSyncing
                ? 'Synchronizing with Supabase...'
                : pendingCount > 0
                ? `${pendingCount} offline record(s) queued — tap to sync`
                : 'Offline storage active • Tap to sync with cloud'}
            </Text>
          </View>
          <StatusBadge
            label={pendingCount > 0 ? `${pendingCount} Pending` : 'Ready'}
            variant={pendingCount > 0 ? 'warning' : 'success'}
          />
        </TouchableOpacity>

        {/* Menu List */}
        <View style={styles.menuList}>
          {menuItems.map(item => (
            <TouchableOpacity
              key={item.title}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(item.route)}
              style={[
                styles.menuRow,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                {item.icon}
              </View>
              <View style={styles.flex}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.rowSub, { color: colors.textSecondary }]}
                >
                  {item.subtitle}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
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
          <LogOut size={18} color={colors.danger} />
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
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  syncIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTitle: {
    ...typography.subtitle,
  },
  syncSub: {
    ...typography.caption,
  },
  menuList: {
    gap: spacing.sm + 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    ...typography.subtitle,
  },
  rowSub: {
    ...typography.caption,
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  logoutText: {
    ...typography.subtitle,
  },
});
