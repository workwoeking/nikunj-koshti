import React, { useEffect } from 'react';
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
import { useAuthStore } from '../store/useAuthStore';
import { useBusinessStore } from '../store/useBusinessStore';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { BusinessRegistrationScreen } from '../screens/auth/BusinessRegistrationScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { BillingScreen } from '../screens/billing/BillingScreen';
import { RepairScreen } from '../screens/repair/RepairScreen';
import { StockScreen } from '../screens/stock/StockScreen';
import { MoreScreen } from '../screens/more/MoreScreen';
import { CustomersScreen } from '../screens/customers/CustomersScreen';
import { SuppliersScreen } from '../screens/suppliers/SuppliersScreen';
import { PurchasesScreen } from '../screens/purchases/PurchasesScreen';
import { PaymentsScreen } from '../screens/payments/PaymentsScreen';
import { ExpensesScreen } from '../screens/expenses/ExpensesScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { TechniciansScreen } from '../screens/technicians/TechniciansScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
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
  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Billing" component={BillingScreen} />
      <Tab.Screen name="Repair" component={RepairScreen} />
      <Tab.Screen name="Stock" component={StockScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const { hydrated, isAuthenticated, business, hydrate } = useAuthStore();
  const { loadBusinessData, resetInMemory } = useBusinessStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isAuthenticated && business?.id) {
      loadBusinessData(business.id);
    } else if (!isAuthenticated) {
      resetInMemory();
    }
  }, [isAuthenticated, business?.id, loadBusinessData, resetInMemory]);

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
      ) : !business ? (
        <BusinessRegistrationScreen />
      ) : (
        <AppStack.Navigator screenOptions={{ headerShown: false }}>
          <AppStack.Screen name="MainTabs" component={MainTabNavigator} />
          <AppStack.Screen name="Customers" component={CustomersScreen} />
          <AppStack.Screen name="Suppliers" component={SuppliersScreen} />
          <AppStack.Screen name="Purchases" component={PurchasesScreen} />
          <AppStack.Screen name="Payments" component={PaymentsScreen} />
          <AppStack.Screen name="Expenses" component={ExpensesScreen} />
          <AppStack.Screen name="Reports" component={ReportsScreen} />
          <AppStack.Screen name="Technicians" component={TechniciansScreen} />
          <AppStack.Screen name="Settings" component={SettingsScreen} />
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
