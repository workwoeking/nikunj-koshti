import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import {
  Boxes,
  Home,
  LayoutGrid,
  ReceiptText,
  Wrench,
} from 'lucide-react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerTabHaptic } from '../../utils/haptics';
import { useResponsiveLayout } from '../../utils/responsive';

const PILL_PADDING = 6;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function renderTabIcon(routeName: string, color: string, size: number) {
  switch (routeName) {
    case 'Home':
      return <Home size={size} color={color} />;
    case 'Billing':
      return <ReceiptText size={size} color={color} />;
    case 'Repair':
      return <Wrench size={size} color={color} />;
    case 'Menu':
      return <Boxes size={size} color={color} />;
    default:
      return <LayoutGrid size={size} color={color} />;
  }
}

export function BottomNavigation({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { colors, isDark } = useAppTheme();
  const layout = useResponsiveLayout();
  const [barWidth, setBarWidth] = useState(0);

  const tabCount = state.routes.length;
  const maxIdx = Math.max(0, tabCount - 1);
  const innerWidth = Math.max(0, barWidth - PILL_PADDING * 2);
  const slotWidth = tabCount > 0 ? innerWidth / tabCount : 0;

  // Normalized progress (0 .. tabCount - 1) drives BOTH pill & continuous icon/label morphing on UI thread
  const pillProgress = useRef(new Animated.Value(state.index)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const stretchY = useRef(new Animated.Value(1)).current;

  const isDraggingRef = useRef(false);
  const skipNextSpringRef = useRef(false);
  const dragStartProgressRef = useRef(state.index);
  const lastHoverIdxRef = useRef(state.index);

  const latestRef = useRef({
    index: state.index,
    slotWidth,
    maxIdx,
    routes: state.routes,
    navigation,
  });
  latestRef.current = {
    index: state.index,
    slotWidth,
    maxIdx,
    routes: state.routes,
    navigation,
  };

  const animateLiquidToIndex = (targetIdx: number, velocityPxPerMs = 0) => {
    const { slotWidth: sw } = latestRef.current;
    const progressVelocity =
      sw > 0 ? clamp((velocityPxPerMs * 1000) / sw, -10, 10) : 0;

    Animated.parallel([
      Animated.spring(pillProgress, {
        toValue: targetIdx,
        velocity: progressVelocity,
        damping: 18,
        stiffness: 210,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.parallel([
          Animated.timing(stretchX, {
            toValue: 1.15,
            duration: 95,
            useNativeDriver: true,
          }),
          Animated.timing(stretchY, {
            toValue: 0.96,
            duration: 95,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.spring(stretchX, {
            toValue: 1,
            damping: 12,
            stiffness: 220,
            useNativeDriver: true,
          }),
          Animated.spring(stretchY, {
            toValue: 1,
            damping: 12,
            stiffness: 220,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  };

  useEffect(() => {
    if (isDraggingRef.current) {
      return;
    }
    if (skipNextSpringRef.current) {
      skipNextSpringRef.current = false;
      return;
    }
    animateLiquidToIndex(state.index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index]);

  const settleSquash = () => {
    Animated.parallel([
      Animated.spring(stretchX, {
        toValue: 1,
        damping: 13,
        stiffness: 220,
        useNativeDriver: true,
      }),
      Animated.spring(stretchY, {
        toValue: 1,
        damping: 13,
        stiffness: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        latestRef.current.slotWidth > 0 &&
        Math.abs(gs.dx) > 7 &&
        Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { index } = latestRef.current;
        isDraggingRef.current = true;
        dragStartProgressRef.current = index;
        lastHoverIdxRef.current = index;
        Animated.parallel([
          Animated.spring(stretchX, {
            toValue: 1.1,
            damping: 16,
            stiffness: 260,
            useNativeDriver: true,
          }),
          Animated.spring(stretchY, {
            toValue: 0.97,
            damping: 16,
            stiffness: 260,
            useNativeDriver: true,
          }),
        ]).start();
      },
      onPanResponderMove: (_, gs) => {
        const { slotWidth: sw, maxIdx: upperIdx } = latestRef.current;
        if (sw <= 0 || upperIdx <= 0) {
          return;
        }
        const nextProgress = clamp(
          dragStartProgressRef.current + gs.dx / sw,
          0,
          upperIdx,
        );
        pillProgress.setValue(nextProgress);

        // Velocity-reactive fluid droplet stretch
        const dynamicStretch = clamp(1.06 + Math.abs(gs.vx) * 0.06, 1.06, 1.18);
        stretchX.setValue(dynamicStretch);

        const hoverIdx = clamp(Math.round(nextProgress), 0, upperIdx);
        if (hoverIdx !== lastHoverIdxRef.current) {
          lastHoverIdxRef.current = hoverIdx;
          triggerTabHaptic('selection');
        }
      },
      onPanResponderRelease: (_, gs) => {
        const {
          index,
          slotWidth: sw,
          maxIdx: upperIdx,
          routes,
          navigation: nav,
        } = latestRef.current;
        isDraggingRef.current = false;

        if (sw <= 0 || routes.length === 0) {
          return;
        }

        const currentProgress = clamp(
          dragStartProgressRef.current + gs.dx / sw,
          0,
          upperIdx,
        );
        // Project iOS flick momentum for natural fast swipe switching
        const projected = clamp(currentProgress + gs.vx * 0.22, 0, upperIdx);
        let targetIdx = clamp(Math.round(projected), 0, upperIdx);

        if (
          targetIdx === index &&
          Math.abs(gs.vx) > 0.25 &&
          Math.abs(gs.dx) > 12
        ) {
          targetIdx = clamp(index + (gs.dx > 0 ? 1 : -1), 0, upperIdx);
        }

        const targetRoute = routes[targetIdx];
        if (targetRoute && targetIdx !== index) {
          skipNextSpringRef.current = true;
          animateLiquidToIndex(targetIdx, gs.vx);
          triggerTabHaptic('impact');
          nav.navigate(targetRoute.name);
        } else {
          animateLiquidToIndex(index, gs.vx);
        }
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        settleSquash();
        animateLiquidToIndex(latestRef.current.index);
      },
    }),
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== barWidth) {
      setBarWidth(w);
    }
  };

  const glassBg = isDark
    ? 'rgba(17, 24, 39, 0.92)'
    : 'rgba(255, 255, 255, 0.94)';
  const glassBorder = isDark
    ? 'rgba(96, 165, 250, 0.24)'
    : 'rgba(21, 94, 239, 0.14)';
  const sheenColor = isDark
    ? 'rgba(255, 255, 255, 0.07)'
    : 'rgba(255, 255, 255, 0.85)';
  const useWideCapsule = layout.isTablet || layout.isLandscape;

  const pillTranslateX =
    slotWidth > 0 && maxIdx > 0
      ? pillProgress.interpolate({
        inputRange: [0, maxIdx],
        outputRange: [0, maxIdx * slotWidth],
        extrapolate: 'clamp',
      })
      : 0;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrap,
        layout.isSmallPhone ? styles.outerWrapCompact : styles.outerWrapStandard,
        { bottom: layout.tabBarBottomOffset },
      ]}
    >
      <View
        onLayout={handleLayout}
        {...panResponder.panHandlers}
        style={[
          styles.capsule,
          useWideCapsule && styles.capsuleWide,
          {
            height: layout.tabBarHeight,
            backgroundColor: glassBg,
            borderColor: glassBorder,
            shadowColor: colors.primary,
          },
        ]}
      >
        {/* Top liquid glass specular sheen */}
        <View
          pointerEvents="none"
          style={[styles.topSheen, { backgroundColor: sheenColor }]}
        />

        {/* Sliding Liquid Droplet Indicator */}
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.liquidBlob,
              {
                width: slotWidth,
                backgroundColor: colors.primary,
                shadowColor: colors.primary,
                transform: [
                  { translateX: pillTranslateX },
                  { scaleX: stretchX },
                  { scaleY: stretchY },
                ],
              },
            ]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              triggerTabHaptic('impact');
              navigation.navigate(route.name);
            }
          };

          // Smooth continuous proximity curve driven by pillProgress
          const activeOpacity = pillProgress.interpolate({
            inputRange: [index - 0.72, index, index + 0.72],
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          });
          const idleOpacity = pillProgress.interpolate({
            inputRange: [index - 0.72, index, index + 0.72],
            outputRange: [1, 0, 1],
            extrapolate: 'clamp',
          });
          const iconScale = pillProgress.interpolate({
            inputRange: [index - 0.75, index, index + 0.75],
            outputRange: [1, 1.09, 1],
            extrapolate: 'clamp',
          });
          const iconLift = pillProgress.interpolate({
            inputRange: [index - 0.75, index, index + 0.75],
            outputRange: [0, -1.5, 0],
            extrapolate: 'clamp',
          });

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              activeOpacity={0.85}
              style={styles.tabButton}
            >
              <Animated.View
                style={[
                  styles.tabInner,
                  {
                    transform: [
                      { scale: iconScale },
                      { translateY: iconLift },
                    ],
                  },
                ]}
              >
                <View style={styles.iconSlot}>
                  <Animated.View style={{ opacity: idleOpacity }}>
                    {renderTabIcon(route.name, colors.textSecondary, 21)}
                  </Animated.View>
                  <Animated.View
                    style={[styles.activeOverlay, { opacity: activeOpacity }]}
                  >
                    {renderTabIcon(route.name, colors.textInverse, 20)}
                  </Animated.View>
                </View>

                <View style={styles.labelSlot}>
                  <Animated.Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={[
                      styles.tabLabel,
                      layout.isSmallPhone && styles.tabLabelCompact,
                      styles.tabLabelIdle,
                      { color: colors.textSecondary, opacity: idleOpacity },
                    ]}
                  >
                    {label}
                  </Animated.Text>
                  <Animated.Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={[
                      styles.tabLabel,
                      layout.isSmallPhone && styles.tabLabelCompact,
                      styles.tabLabelActive,
                      styles.activeLabelOverlay,
                      { color: colors.textInverse, opacity: activeOpacity },
                    ]}
                  >
                    {label}
                  </Animated.Text>
                </View>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    zIndex: 50,
    alignItems: 'center',
  },
  outerWrapStandard: {
    left: 14,
    right: 14,
  },
  outerWrapCompact: {
    left: 10,
    right: 10,
  },
  capsule: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PILL_PADDING,
    borderRadius: 34,
    borderWidth: 1.2,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 14,
    overflow: 'hidden',
  },
  capsuleWide: {
    maxWidth: 520,
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 1.5,
    borderRadius: 2,
  },
  liquidBlob: {
    position: 'absolute',
    left: PILL_PADDING,
    top: 6,
    bottom: 6,
    borderRadius: 28,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconSlot: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelSlot: {
    width: '100%',
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabelOverlay: {
    position: 'absolute',
  },
  tabLabel: {
    fontSize: 10.5,
    textAlign: 'center',
  },
  tabLabelCompact: {
    fontSize: 9.5,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
  tabLabelIdle: {
    fontWeight: '500',
  },
});
