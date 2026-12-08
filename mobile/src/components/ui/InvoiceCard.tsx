import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FileText } from 'lucide-react-native';
import type { SaleInvoice } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { StatusBadge, type BadgeVariant } from './StatusBadge';

export interface InvoiceCardProps {
  invoice: SaleInvoice;
  onPress?: () => void;
}

export function InvoiceCard({ invoice, onPress }: InvoiceCardProps) {
  const { colors } = useAppTheme();

  const statusConfig: { label: string; variant: BadgeVariant } =
    invoice.status === 'cancelled'
      ? { label: 'CANCELLED', variant: 'danger' }
      : invoice.status === 'refunded'
      ? { label: 'REFUNDED', variant: 'purple' }
      : invoice.balanceDue > 0
      ? { label: 'PENDING', variant: 'danger' }
      : invoice.paymentMode === 'upi'
      ? { label: 'UPI', variant: 'primary' }
      : { label: 'CASH', variant: 'success' };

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
      <View style={styles.topRow}>
        <View style={styles.leftHead}>
          <View
            style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}
          >
            <FileText size={18} color={colors.primary} />
          </View>
          <View style={styles.titleWrap}>
            <Text style={[styles.invoiceNo, { color: colors.textPrimary }]}>
              {invoice.invoiceNumber}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.customer, { color: colors.textSecondary }]}
            >
              {invoice.customerName}
            </Text>
          </View>
        </View>
        <StatusBadge label={statusConfig.label} variant={statusConfig.variant} />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

      <View style={styles.footerRow}>
        <View style={styles.footerMeta}>
          <Text
            numberOfLines={1}
            style={[styles.metaLabel, { color: colors.textMuted }]}
          >
            {formatDisplayDate(invoice.saleDate)} •{' '}
            {invoice.invoiceType === 'gst' ? 'GST' : 'Non-GST'} •{' '}
            {invoice.items.length} item(s)
          </Text>
          {invoice.balanceDue > 0 && invoice.status === 'finalized' ? (
            <Text style={[styles.dueText, { color: colors.danger }]}>
              Balance Due: {formatINR(invoice.balanceDue)}
            </Text>
          ) : null}
        </View>

        <Text style={[styles.amount, { color: colors.textPrimary }]}>
          {formatINR(invoice.grandTotal)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  leftHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    flex: 1,
    minWidth: 0,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  invoiceNo: {
    ...typography.subtitle,
  },
  customer: {
    ...typography.caption,
  },
  divider: {
    height: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  footerMeta: {
    flex: 1,
    minWidth: 0,
  },
  metaLabel: {
    ...typography.caption,
  },
  dueText: {
    ...typography.micro,
    marginTop: 2,
  },
  amount: {
    ...typography.h3,
    fontWeight: '700',
    flexShrink: 0,
  },
});
