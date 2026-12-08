import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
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
import { useResponsiveLayout } from '../../utils/responsive';

const PILL_PADDING = 6;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function renderTabIcon(routeName: string, color: string, focused: boolean) {
  const size = focused ? 20 : 21;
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
  const innerWidth = Math.max(0, barWidth - PILL_PADDING * 2);
  const slotWidth = tabCount > 0 ? innerWidth / tabCount : 0;

  // Fluid liquid droplet position & stretch animation (runs on UI thread)
  const translateX = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const iconScales = useRef(
    state.routes.map((_, idx) => new Animated.Value(idx === state.index ? 1 : 0)),
  ).current;

  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const latestRef = useRef({
    index: state.index,
    slotWidth,
    routes: state.routes,
    navigation,
  });
  latestRef.current = {
    index: state.index,
    slotWidth,
    routes: state.routes,
    navigation,
  };

  useEffect(() => {
    if (slotWidth <= 0 || isDraggingRef.current) {
      return;
    }
    const targetX = state.index * slotWidth;

    // Liquid stretch-and-snap droplet effect
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        damping: 15,
        stiffness: 170,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(stretchX, {
          toValue: 1.18,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.spring(stretchX, {
          toValue: 1,
          damping: 10,
          stiffness: 200,
          useNativeDriver: true,
        }),
      ]),
      ...iconScales.map((anim, idx) =>
        Animated.spring(anim, {
          toValue: idx === state.index ? 1 : 0,
          damping: 14,
          stiffness: 180,
          useNativeDriver: true,
        }),
      ),
    ]).start();
  }, [state.index, slotWidth, translateX, stretchX, iconScales]);

  const snapPillToIndex = (targetIdx: number) => {
    const { slotWidth: sw } = latestRef.current;
    if (sw <= 0) {
      return;
    }
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetIdx * sw,
        damping: 15,
        stiffness: 180,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.spring(stretchX, {
        toValue: 1,
        damping: 12,
        stiffness: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        latestRef.current.slotWidth > 0 &&
        Math.abs(gs.dx) > 8 &&
        Math.abs(gs.dx) > Math.abs(gs.dy) * 1.2,
      onPanResponderGrant: () => {
        const { index, slotWidth: sw } = latestRef.current;
        isDraggingRef.current = true;
        dragStartXRef.current = index * sw;
        stretchX.setValue(1.12);
      },
      onPanResponderMove: (_, gs) => {
        const { slotWidth: sw, routes } = latestRef.current;
        if (sw <= 0 || routes.length === 0) {
          return;
        }
        const maxX = (routes.length - 1) * sw;
        const nextX = clamp(dragStartXRef.current + gs.dx, 0, maxX);
        translateX.setValue(nextX);
      },
      onPanResponderRelease: (_, gs) => {
        const {
          index,
          slotWidth: sw,
          routes,
          navigation: nav,
        } = latestRef.current;
        isDraggingRef.current = false;
        if (sw <= 0 || routes.length === 0) {
          return;
        }
        const maxIdx = routes.length - 1;
        const maxX = maxIdx * sw;
        const currentX = clamp(dragStartXRef.current + gs.dx, 0, maxX);

        let targetIdx = clamp(Math.round(currentX / sw), 0, maxIdx);
        if (
          targetIdx === index &&
          Math.abs(gs.vx) > 0.3 &&
          Math.abs(gs.dx) > 16
        ) {
          targetIdx = clamp(index + (gs.dx > 0 ? 1 : -1), 0, maxIdx);
        }

        const targetRoute = routes[targetIdx];
        if (targetRoute && targetIdx !== index) {
          nav.navigate(targetRoute.name);
        } else {
          snapPillToIndex(index);
        }
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        snapPillToIndex(latestRef.current.index);
      },
    }),
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== barWidth) {
      setBarWidth(w);
      const initialSlot = (w - PILL_PADDING * 2) / Math.max(1, tabCount);
      translateX.setValue(state.index * initialSlot);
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
                transform: [{ translateX }, { scaleX: stretchX }],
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
              navigation.navigate(route.name);
            }
          };

          const iconColor = isFocused
            ? colors.textInverse
            : colors.textSecondary;

          const animVal = iconScales[index];
          const iconScale = animVal
            ? animVal.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.08],
              })
            : 1;
          const iconLift = animVal
            ? animVal.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -1],
              })
            : 0;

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
                {renderTabIcon(route.name, iconColor, isFocused)}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={[
                    styles.tabLabel,
                    layout.isSmallPhone && styles.tabLabelCompact,
                    isFocused ? styles.tabLabelActive : styles.tabLabelIdle,
                    { color: iconColor },
                  ]}
                >
                  {label}
                </Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    fontSize: 10.5,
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
