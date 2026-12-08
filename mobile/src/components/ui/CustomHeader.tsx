import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing, typography } from '../../theme/tokens';
import { useResponsiveLayout } from '../../utils/responsive';

export interface CustomHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  leftAccessory?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function CustomHeader({
  title,
  subtitle,
  onBack,
  leftAccessory,
  rightAccessory,
  style,
}: CustomHeaderProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + spacing.sm,
          paddingLeft: Math.max(insets.left, layout.horizontalPadding),
          paddingRight: Math.max(insets.right, layout.horizontalPadding),
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
        },
        style,
      ]}
    >
      <View style={[styles.row, layout.containerStyle]}>
        <View style={styles.leftRow}>
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              hitSlop={10}
              style={[
                styles.backBtn,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <ArrowLeft size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          ) : leftAccessory ? (
            leftAccessory
          ) : null}

          <View style={styles.titleBlock}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: colors.textPrimary }]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightAccessory ? (
          <View style={styles.rightRow}>{rightAccessory}</View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.h3,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
