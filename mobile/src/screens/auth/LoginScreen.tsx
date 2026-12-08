import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckSquare, Eye, EyeOff, Lock, Mail, Square } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  BrandLogo,
  CustomInput,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useResponsiveLayout } from '../../utils/responsive';
import type { AuthStackParamList } from '../../navigation/types';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;
type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const { login, continuePersonalMode, loading, error, clearError } =
    useAuthStore();
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    clearError();
    await login({
      email: values.email,
      password: values.password,
      rememberMe,
    });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingTop: insets.top + spacing.xl,
            paddingBottom: Math.max(insets.bottom, spacing.xl),
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <BrandLogo size={layout.isSmallPhone ? 58 : 70} variant="primary" />
          <Text
            adjustsFontSizeToFit
            numberOfLines={2}
            style={[
              styles.brand,
              {
                color: colors.textPrimary,
                fontSize: layout.scaleFont(22),
              },
            ]}
          >
            N.K Technologies Billing App
          </Text>
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            Billing Made Simple • Sales & Service
          </Text>
        </View>

        <View
          style={[
            styles.card,
            shadows.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              maxWidth: layout.authCardMaxWidth,
              padding: layout.cardPadding,
            },
          ]}
        >
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            Sign In
          </Text>
          <Text style={[styles.subtext, { color: colors.textSecondary }]}>
            Access your POS billing, repair jobs, and stock
          </Text>

          {error ? (
            <View
              style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {error}
              </Text>
            </View>
          ) : null}

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <CustomInput
                label="Email Address"
                required
                value={value}
                onChangeText={onChange}
                placeholder="owner@printershop.in"
                autoCapitalize="none"
                keyboardType="email-address"
                leftIcon={<Mail size={18} color={colors.textSecondary} />}
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <CustomInput
                label="Password"
                required
                value={value}
                onChangeText={onChange}
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                leftIcon={<Lock size={18} color={colors.textSecondary} />}
                rightAccessory={
                  <TouchableOpacity
                    onPress={() => setShowPassword(p => !p)}
                    hitSlop={8}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={colors.textSecondary} />
                    ) : (
                      <Eye size={18} color={colors.textSecondary} />
                    )}
                  </TouchableOpacity>
                }
                error={errors.password?.message}
              />
            )}
          />

          <View style={styles.optionsRow}>
            <TouchableOpacity
              onPress={() => setRememberMe(v => !v)}
              style={styles.rememberRow}
              activeOpacity={0.8}
            >
              {rememberMe ? (
                <CheckSquare size={18} color={colors.primary} />
              ) : (
                <Square size={18} color={colors.textSecondary} />
              )}
              <Text style={[styles.rememberText, { color: colors.textPrimary }]}>
                Remember Me
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>
                Forgot Password?
              </Text>
            </TouchableOpacity>
          </View>

          <PrimaryButton
            title="Login"
            onPress={handleSubmit(onSubmit)}
            loading={loading}
          />

          <View style={styles.dividerRow}>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
            <Text style={[styles.orText, { color: colors.textMuted }]}>OR</Text>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
          </View>

          <SecondaryButton
            title="Create New Account"
            onPress={() => {
              clearError();
              navigation.navigate('Register');
            }}
          />

          <SecondaryButton
            title="Skip Login (Personal Use)"
            onPress={() => {
              clearError();
              continuePersonalMode();
            }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  brand: {
    ...typography.h1,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  tagline: {
    ...typography.caption,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.lg,
  },
  heading: {
    ...typography.h2,
  },
  subtext: {
    ...typography.body,
    marginTop: -spacing.sm,
  },
  errorBox: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rememberText: {
    ...typography.bodyMedium,
  },
  linkText: {
    ...typography.caption,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  line: {
    flex: 1,
    height: 1,
  },
  orText: {
    ...typography.micro,
  },
});
