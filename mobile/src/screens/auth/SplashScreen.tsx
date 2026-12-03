import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../../components/ui';
import { spacing, typography } from '../../theme/tokens';

export function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.center}>
        <BrandLogo size={84} variant="light" />
        <Text style={styles.brandTitle}>PRINTER BUSINESS PRO</Text>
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
    paddingVertical: 56,
    paddingHorizontal: spacing.xxl,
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
