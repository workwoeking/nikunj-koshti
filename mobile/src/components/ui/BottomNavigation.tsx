import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
   type LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Boxes,
  Home,
  LayoutGrid,
  ReceiptText,
  Wrench,
} from 'lucide-react-native';
import { useAppTheme } from '../../theme/ThemeProvider';

const PILL_PADDING = 6;

function renderTabIcon(routeName: string, color: string, focused: boolean) {
  const size = focused ? 20 : 21;
  switch (routeName) {
    case 'Home':
      return <Home size={size} color={color} />;
    case 'Billing':
      return <ReceiptText size={size} color={color} />;
    case 'Repair':
      return <Wrench size={size} color={color} />;
    case 'Stock':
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
  const insets = useSafeAreaInsets();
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

  useEffect(() => {
    if (slotWidth <= 0) {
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

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrap,
        { bottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View
        onLayout={handleLayout}
        style={[
          styles.capsule,
          {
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
                  style={[
                    styles.tabLabel,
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
    left: 14,
    right: 14,
    zIndex: 50,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 66,
    paddingHorizontal: PILL_PADDING,
    borderRadius: 34,
    borderWidth: 1.2,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 14,
    overflow: 'hidden',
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
  tabLabelActive: {
    fontWeight: '700',
  },
  tabLabelIdle: {
    fontWeight: '500',
  },
});
