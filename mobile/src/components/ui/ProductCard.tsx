import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Package } from 'lucide-react-native';
import type { Product } from '../../types/models';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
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
  const isOutOfStock = product.currentStock <= 0;
  const isLowStock =
    !isOutOfStock && product.currentStock <= product.minStock;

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
          <Text
            numberOfLines={1}
            style={[styles.meta, { color: colors.textSecondary }]}
          >
            {[product.brand, product.category, product.sku]
              .filter(Boolean)
              .join(' • ')}
          </Text>
          <View style={styles.bottomRow}>
            <Text style={[styles.price, { color: colors.primary }]}>
              {formatINR(product.sellingPrice)}
            </Text>
            <StatusBadge
              label={
                isOutOfStock
                  ? 'Out of Stock'
                  : isLowStock
                  ? `Low: ${product.currentStock}`
                  : `Stock: ${product.currentStock}`
              }
              variant={
                isOutOfStock ? 'danger' : isLowStock ? 'warning' : 'success'
              }
            />
          </View>
        </View>

        {actionButton ? <View style={styles.action}>{actionButton}</View> : null}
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
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 4,
  },
  name: {
    ...typography.subtitle,
  },
  meta: {
    ...typography.caption,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  price: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  action: {
    marginLeft: spacing.xs,
  },
});
