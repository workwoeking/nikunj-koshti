export type ThemeMode = 'light' | 'dark' | 'system';

export type ThemeColors = {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  secondaryBlue: string;
  darkNavy: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  purple: string;
  purpleSoft: string;
  shadow: string;
  overlay: string;
};

export const lightPalette: ThemeColors = {
  primary: '#155EEF',
  primaryDark: '#004EEB',
  primarySoft: '#EFF4FF',
  secondaryBlue: '#2E90FA',
  darkNavy: '#101828',
  background: '#F5F7FC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E4E7EC',
  borderSubtle: '#F2F4F7',
  textPrimary: '#101828',
  textSecondary: '#667085',
  textMuted: '#98A2B3',
  textInverse: '#FFFFFF',
  success: '#12B76A',
  successSoft: '#ECFDF3',
  warning: '#F79009',
  warningSoft: '#FFFAEB',
  danger: '#F04438',
  dangerSoft: '#FEF3F2',
  purple: '#7A5AF8',
  purpleSoft: '#F4F3FF',
  shadow: '#101828',
  overlay: 'rgba(16, 24, 40, 0.52)',
};

export const darkPalette: ThemeColors = {
  primary: '#3B82F6',
  primaryDark: '#155EEF',
  primarySoft: '#172554',
  secondaryBlue: '#60A5FA',
  darkNavy: '#0B1220',
  background: '#0B1220',
  surface: '#111827',
  surfaceElevated: '#1A2438',
  border: '#243047',
  borderSubtle: '#1D273B',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',
  success: '#32D583',
  successSoft: '#052E1C',
  warning: '#FDB022',
  warningSoft: '#352204',
  danger: '#F97066',
  dangerSoft: '#3A110F',
  purple: '#9B8AFB',
  purpleSoft: '#221848',
  shadow: '#000000',
  overlay: 'rgba(0, 0, 0, 0.72)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  h1: { fontSize: 26, fontWeight: '700' as const, lineHeight: 32 },
  h2: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  h3: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  subtitle: { fontSize: 15, fontWeight: '600' as const, lineHeight: 20 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyMedium: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  micro: { fontSize: 11, fontWeight: '600' as const, lineHeight: 14 },
} as const;

export const shadows = {
  card: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
} as const;

export function getPalette(isDark: boolean): ThemeColors {
  return isDark ? darkPalette : lightPalette;
}
