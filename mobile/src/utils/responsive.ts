import { useMemo } from 'react';
import { useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../theme/tokens';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isSmallPhone: boolean;
  isCompactHeight: boolean;
  isLandscape: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  cardPadding: number;
  contentMaxWidth: number | undefined;
  authCardMaxWidth: number | undefined;
  modalMaxWidth: number | undefined;
  modalMaxHeight: number;
  tabBarHeight: number;
  tabBarBottomOffset: number;
  tabBottomPadding: number;
  stackBottomPadding: number;
  scaleFont: (size: number) => number;
  scaleSpace: (size: number) => number;
  containerStyle: ViewStyle;
}

export function useResponsiveLayout(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const minSide = Math.min(width, height);
    const isSmallPhone = width < 360;
    const isCompactHeight = height < 680;
    const isLandscape = width > height;
    const isTablet = minSide >= 600 || width >= 680;

    const horizontalPadding = isSmallPhone
      ? spacing.md
      : isTablet
      ? spacing.xxl
      : spacing.lg;

    const cardPadding = isSmallPhone
      ? spacing.md
      : isTablet
      ? spacing.xl
      : spacing.lg;

    const contentMaxWidth = isTablet
      ? 720
      : width >= 540
      ? 540
      : undefined;

    const authCardMaxWidth = isTablet || isLandscape ? 480 : undefined;
    const modalMaxWidth = isTablet || width >= 560 ? 540 : undefined;
    const modalMaxHeight = Math.round(
      height * (isCompactHeight ? 0.92 : 0.88),
    );

    const tabBarHeight = isSmallPhone ? 60 : 66;
    const tabBarBottomOffset = Math.max(
      insets.bottom,
      isCompactHeight ? 8 : 12,
    );
    const tabBottomPadding = tabBarHeight + tabBarBottomOffset + 22;
    const stackBottomPadding =
      Math.max(insets.bottom, spacing.md) + spacing.xxl;

    const widthFactor = Math.min(1.08, Math.max(0.88, width / 390));
    const scaleFont = (size: number) => Math.round(size * widthFactor * 10) / 10;
    const scaleSpace = (size: number) => Math.round(size * widthFactor);

    const containerStyle: ViewStyle = contentMaxWidth
      ? {
          width: '100%',
          maxWidth: contentMaxWidth,
          alignSelf: 'center',
        }
      : {
          width: '100%',
        };

    return {
      width,
      height,
      isSmallPhone,
      isCompactHeight,
      isLandscape,
      isTablet,
      horizontalPadding,
      cardPadding,
      contentMaxWidth,
      authCardMaxWidth,
      modalMaxWidth,
      modalMaxHeight,
      tabBarHeight,
      tabBarBottomOffset,
      tabBottomPadding,
      stackBottomPadding,
      scaleFont,
      scaleSpace,
      containerStyle,
    };
  }, [width, height, insets.bottom]);
}
