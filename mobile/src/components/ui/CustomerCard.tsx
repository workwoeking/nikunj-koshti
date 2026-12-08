import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Phone } from 'lucide-react-native';
import type { Customer } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { formatINR } from '../../utils/formatters';
import { StatusBadge } from './StatusBadge';

export interface CustomerCardProps {
  customer: Customer;
  onPress?: () => void;
}

export function CustomerCard({ customer, onPress }: CustomerCardProps) {
  const { colors } = useAppTheme();
  const initials = customer.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() ?? '')
    .join('');

  const hasDue = customer.currentBalance > 0;

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.card,
        shadows.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {initials || 'CU'}
          </Text>
        </View>

        <View style={styles.info}>
          <Text
            numberOfLines={1}
            style={[styles.name, { color: colors.textPrimary }]}
          >
            {customer.name}
          </Text>
          {customer.businessName ? (
            <Text
              numberOfLines={1}
              style={[styles.meta, { color: colors.textSecondary }]}
            >
              {customer.businessName}
            </Text>
          ) : null}
          <View style={styles.phoneRow}>
            <Phone size={12} color={colors.textMuted} />
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              {customer.mobile}
            </Text>
          </View>
        </View>

        <View style={styles.rightCol}>
          <Text
            style={[
              styles.balance,
              { color: hasDue ? colors.danger : colors.success },
            ]}
          >
            {formatINR(customer.currentBalance)}
          </Text>
          <StatusBadge
            label={hasDue ? 'Due' : 'Settled'}
            variant={hasDue ? 'warning' : 'success'}
          />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    ...typography.subtitle,
  },
  meta: {
    ...typography.caption,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  balance: {
    ...typography.subtitle,
    fontWeight: '700',
  },
});
