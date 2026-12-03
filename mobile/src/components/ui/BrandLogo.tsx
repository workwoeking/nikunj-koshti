import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';

export interface BrandLogoProps {
  size?: number;
  variant?: 'light' | 'primary';
}

export function BrandLogo({ size = 56, variant = 'primary' }: BrandLogoProps) {
  const bg = variant === 'primary' ? '#155EEF' : '#FFFFFF';
  const stroke = variant === 'primary' ? '#FFFFFF' : '#155EEF';
  const accent = variant === 'primary' ? '#2E90FA' : '#EFF4FF';

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: bg,
        },
      ]}
    >
      <Svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 32 32"
        fill="none"
      >
        <Rect
          x="8"
          y="4"
          width="16"
          height="7"
          rx="1.5"
          stroke={stroke}
          strokeWidth="2.2"
        />
        <Rect
          x="4"
          y="11"
          width="24"
          height="11"
          rx="3"
          fill={accent}
          stroke={stroke}
          strokeWidth="2.2"
        />
        <Path
          d="M9 19H23V27C23 27.5523 22.5523 28 22 28H10C9.44772 28 9 27.5523 9 27V19Z"
          fill={bg}
          stroke={stroke}
          strokeWidth="2.2"
        />
        <Circle cx="22.5" cy="15" r="1.4" fill={stroke} />
        <Path
          d="M12.5 22.5H19.5M12.5 25.2H17"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
