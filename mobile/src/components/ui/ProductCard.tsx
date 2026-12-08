import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Package } from 'lucide-react-native';
import type { Product } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { shadows, spacing, typography } from '../../theme/tokens';
import { formatINR } from '../../utils/formatters';
import { StatusBadge } from './StatusBadge';

export interface ProductCardProps {
  product: Product;
  onPress?: () => void;
  actionButton?: React.ReactNode;
}

export function ProductCard({
  product,
  onPress,
  actionButton,
}: ProductCardProps) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      disabled={!onPress}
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
        <View
          style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}
        >
          <Package size={20} color={colors.primary} />
        </View>

        <View style={styles.info}>
          <Text
            numberOfLines={1}
            style={[styles.name, { color: colors.textPrimary }]}
          >
            {product.name}
          </Text>
          <View style={styles.metaRow}>
            <StatusBadge label={product.category || 'General'} variant="primary" />
            {product.gstRate > 0 ? (
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                GST {product.gstRate}%
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.rightCol}>
          <Text style={[styles.price, { color: colors.primary }]}>
            {formatINR(product.sellingPrice)}
          </Text>
          {actionButton ? actionButton : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  name: {
    ...typography.subtitle,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  meta: {
    ...typography.caption,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  price: {
    ...typography.h3,
    fontWeight: '800',
  },
});
