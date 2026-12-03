import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing, typography } from '../../theme/tokens';

export interface LoadingViewProps {
  message?: string;
  mode?: 'spinner' | 'skeleton';
  skeletonCount?: number;
}

export function LoadingView({
  message = 'Loading...',
  mode = 'spinner',
  skeletonCount = 3,
}: LoadingViewProps) {
  const { colors } = useAppTheme();

  if (mode === 'skeleton') {
    return (
      <View style={styles.skeletonWrap}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.skeletonCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.skeletonLineLg,
                { backgroundColor: colors.borderSubtle },
              ]}
            />
            <View
              style={[
                styles.skeletonLineMd,
                { backgroundColor: colors.borderSubtle },
              ]}
            />
            <View
              style={[
                styles.skeletonLineSm,
                { backgroundColor: colors.borderSubtle },
              ]}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  message: {
    ...typography.bodyMedium,
  },
  skeletonWrap: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  skeletonCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  skeletonLineLg: {
    height: 16,
    width: '65%',
    borderRadius: 6,
  },
  skeletonLineMd: {
    height: 12,
    width: '90%',
    borderRadius: 6,
  },
  skeletonLineSm: {
    height: 12,
    width: '40%',
    borderRadius: 6,
  },
});
