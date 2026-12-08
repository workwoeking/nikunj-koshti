import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

export interface BrandLogoProps {
  size?: number;
  variant?: 'light' | 'primary';
}

const APP_LOGO = require('../../assets/nk_app_logo.png');

export function BrandLogo({ size = 56, variant = 'primary' }: BrandLogoProps) {
  const borderColor =
    variant === 'light' ? 'rgba(255,255,255,0.45)' : 'rgba(21,94,239,0.16)';

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          borderColor,
        },
      ]}
    >
      <Image source={APP_LOGO} resizeMode="cover" style={styles.img} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
  },
  img: {
    width: '100%',
    height: '100%',
  },
});
