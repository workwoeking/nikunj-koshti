import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '../../components/ui';
import { spacing, typography } from '../../theme/tokens';
import { useResponsiveLayout } from '../../utils/responsive';

export function SplashScreen() {
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 24) + spacing.xl,
          paddingBottom: Math.max(insets.bottom, 24) + spacing.xl,
          paddingHorizontal: layout.horizontalPadding,
        },
      ]}
    >
      <View style={styles.center}>
        <BrandLogo size={layout.isSmallPhone ? 72 : 84} variant="light" />
        <Text
          numberOfLines={2}
          adjustsFontSizeToFit
          style={[styles.brandTitle, { fontSize: layout.scaleFont(22) }]}
        >
          N.K Technologies Billing App
        </Text>
        <Text style={styles.tagline}>
          Billing Made Simple • Sales & Service
        </Text>
      </View>

      <View style={styles.footer}>
        <ActivityIndicator color="#FFFFFF" size="small" />
        <Text style={styles.loadingText}>Initializing workspace...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#155EEF',
    justifyContent: 'space-between',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  tagline: {
    ...typography.body,
    color: '#D1E0FF',
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    ...typography.caption,
    color: '#D1E0FF',
  },
});
