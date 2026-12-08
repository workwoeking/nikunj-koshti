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
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.brandTitle, { fontSize: layout.scaleFont(24) }]}
        >
          PRINTER BUSINESS PRO
        </Text>
        <Text style={styles.tagline}>
          Smart Sales • Repair • Service Management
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
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
    marginTop: spacing.sm,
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
