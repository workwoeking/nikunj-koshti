import React, { useEffect, useRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomNavigation } from '../components/ui';
import { useAppTheme } from '../theme/ThemeProvider';
import { triggerTabHaptic } from '../utils/haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useBusinessStore } from '../store/useBusinessStore';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { BillingScreen } from '../screens/billing/BillingScreen';
import { RepairScreen } from '../screens/repair/RepairScreen';
import { MenuScreen } from '../screens/stock/StockScreen';
import { MoreScreen } from '../screens/more/MoreScreen';
import { CustomersScreen } from '../screens/customers/CustomersScreen';
import { SuppliersScreen } from '../screens/suppliers/SuppliersScreen';
import { PurchasesScreen } from '../screens/purchases/PurchasesScreen';
import { PaymentsScreen } from '../screens/payments/PaymentsScreen';
import { ExpensesScreen } from '../screens/expenses/ExpensesScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { BusinessProfileScreen } from '../screens/settings/BusinessProfileScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import type {
  AppStackParamList,
  AuthStackParamList,
  MainTabParamList,
} from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

function renderTabBar(props: BottomTabBarProps) {
  return <BottomNavigation {...props} />;
}

function MainTabNavigator() {
  const tabBridgeRef = useRef<{
    index: number;
    routeNames: string[];
    navigate?: (name: string) => void;
  }>({
    index: 0,
    routeNames: ['Home', 'Billing', 'Repair', 'Menu', 'More'],
  });

  const screenSwipeResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // Strict horizontal lock: never interrupt vertical ScrollViews
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 40 &&
        Math.abs(gs.dy) < 28 &&
        Math.abs(gs.dx) > Math.abs(gs.dy) * 2.4,
      onPanResponderRelease: (_, gs) => {
        const { index, routeNames, navigate } = tabBridgeRef.current;
        if (!navigate) {
          return;
        }
        // Confirm predominantly horizontal gesture on release as well
        if (Math.abs(gs.dx) < Math.abs(gs.dy) * 1.8) {
          return;
        }
        const swipedLeft = gs.dx < -48 || (gs.vx < -0.32 && gs.dx < -24);
        const swipedRight = gs.dx > 48 || (gs.vx > 0.32 && gs.dx > 24);
        if (swipedLeft && index < routeNames.length - 1) {
          triggerTabHaptic('impact');
          navigate(routeNames[index + 1]);
        } else if (swipedRight && index > 0) {
          triggerTabHaptic('impact');
          navigate(routeNames[index - 1]);
        }
      },
    }),
  ).current;

  return (
    <View style={navStyles.tabHost} {...screenSwipeResponder.panHandlers}>
      <Tab.Navigator
        tabBar={props => {
          tabBridgeRef.current = {
            index: props.state.index,
            routeNames: props.state.routes.map(r => r.name),
            navigate: name => props.navigation.navigate(name),
          };
          return renderTabBar(props);
        }}
        screenOptions={{ headerShown: false, animation: 'shift' }}
      >
        <Tab.Screen name="Home" component={DashboardScreen} />
        <Tab.Screen name="Billing" component={BillingScreen} />
        <Tab.Screen name="Repair" component={RepairScreen} />
        <Tab.Screen name="Menu" component={MenuScreen} />
        <Tab.Screen name="More" component={MoreScreen} />
      </Tab.Navigator>
    </View>
  );
}

const navStyles = StyleSheet.create({
  tabHost: { flex: 1 },
});

export function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const { hydrated, isAuthenticated, user, business, hydrate } = useAuthStore();
  const { loadBusinessData, resetInMemory } = useBusinessStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isAuthenticated) {
      loadBusinessData(business?.id || user?.id || 'personal-nk-business');
    } else {
      resetInMemory();
    }
  }, [isAuthenticated, business?.id, user?.id, loadBusinessData, resetInMemory]);

  if (!hydrated) {
    return <SplashScreen />;
  }

  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      {!isAuthenticated ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen
            name="ForgotPassword"
            component={ForgotPasswordScreen}
          />
          <AuthStack.Screen
            name="ResetPassword"
            component={ResetPasswordScreen}
          />
        </AuthStack.Navigator>
      ) : (
        <AppStack.Navigator screenOptions={{ headerShown: false }}>
          <AppStack.Screen name="MainTabs" component={MainTabNavigator} />
          <AppStack.Screen name="Customers" component={CustomersScreen} />
          <AppStack.Screen name="Suppliers" component={SuppliersScreen} />
          <AppStack.Screen name="Purchases" component={PurchasesScreen} />
          <AppStack.Screen name="Payments" component={PaymentsScreen} />
          <AppStack.Screen name="Expenses" component={ExpensesScreen} />
          <AppStack.Screen name="Reports" component={ReportsScreen} />
          <AppStack.Screen
            name="BusinessProfile"
            component={BusinessProfileScreen}
          />
          <AppStack.Screen
            name="Notifications"
            component={NotificationsScreen}
          />
        </AppStack.Navigator>
      )}
    </NavigationContainer>
  );
}
