export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { email: string };
};

export type MainTabParamList = {
  Home: undefined;
  Billing: { openNewBill?: boolean } | undefined;
  Repair: { openNewJob?: boolean } | undefined;
  Stock: { openAddProduct?: boolean } | undefined;
  More: undefined;
};

export type AppStackParamList = {
  MainTabs: undefined;
  Customers: { openAdd?: boolean } | undefined;
  Suppliers: undefined;
  Payments: undefined;
  Purchases: undefined;
  Expenses: undefined;
  Reports: undefined;
  Technicians: undefined;
  Settings: undefined;
  BusinessProfile: undefined;
  Notifications: undefined;
};
