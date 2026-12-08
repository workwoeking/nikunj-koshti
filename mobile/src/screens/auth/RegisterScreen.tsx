import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Mail, Phone, User } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  CustomHeader,
  CustomInput,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useResponsiveLayout } from '../../utils/responsive';
import type { AuthStackParamList } from '../../navigation/types';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Enter a valid email address'),
    mobile: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid 10-digit mobile number'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm your password'),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;
type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const { register, loading, error, clearError } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterForm) => {
    clearError();
    await register({
      fullName: values.fullName,
      email: values.email,
      mobile: values.mobile,
      password: values.password,
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Create Account"
        subtitle="Step 1 of 2 • Owner Registration"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingHorizontal: layout.horizontalPadding,
              paddingBottom: layout.stackBottomPadding,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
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
              name="fullName"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Full Name"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="Rajesh Sharma"
                  leftIcon={<User size={18} color={colors.textSecondary} />}
                  error={errors.fullName?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Email Address"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="rajesh@printerpro.in"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  leftIcon={<Mail size={18} color={colors.textSecondary} />}
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="mobile"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Mobile Number"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="9876543210"
                  keyboardType="phone-pad"
                  leftIcon={<Phone size={18} color={colors.textSecondary} />}
                  error={errors.mobile?.message}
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
                  placeholder="Minimum 6 characters"
                  secureTextEntry
                  leftIcon={<Lock size={18} color={colors.textSecondary} />}
                  error={errors.password?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Confirm Password"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="Re-enter password"
                  secureTextEntry
                  leftIcon={<Lock size={18} color={colors.textSecondary} />}
                  error={errors.confirmPassword?.message}
                />
              )}
            />

            <PrimaryButton
              title="Register & Continue"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
            />

            <SecondaryButton
              title="Already have an account? Login"
              onPress={() => navigation.goBack()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingTop: spacing.xl,
  },
  card: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.lg,
  },
  errorBox: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
  },
});
