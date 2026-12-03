import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';

export type DashboardTone =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple';

export interface DashboardCardProps {
  title: string;
  value: string;
  subtitle?: string;
  tone?: DashboardTone;
  icon?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function DashboardCard({
  title,
  value,
  subtitle,
  tone = 'primary',
  icon,
  onPress,
  style,
}: DashboardCardProps) {
  const { colors } = useAppTheme();

  const toneBg =
    tone === 'success'
      ? colors.successSoft
      : tone === 'warning'
      ? colors.warningSoft
      : tone === 'danger'
      ? colors.dangerSoft
      : tone === 'purple'
      ? colors.purpleSoft
      : colors.primarySoft;

  const content = (
    <View
      style={[
        styles.card,
        shadows.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <View style={styles.topRow}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: colors.textSecondary }]}
        >
          {title}
        </Text>
        {icon ? (
          <View style={[styles.iconBadge, { backgroundColor: toneBg }]}>
            {icon}
          </View>
        ) : null}
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.value, { color: colors.textPrimary }]}
      >
        {value}
      </Text>

      {subtitle ? (
        <Text
          numberOfLines={1}
          style={[styles.subtitle, { color: colors.textMuted }]}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.flex}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.caption,
    flex: 1,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
  },
  subtitle: {
    ...typography.micro,
  },
});
