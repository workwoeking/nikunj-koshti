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
import { Building2, FileBadge, Mail, MapPin, Phone, User } from 'lucide-react-native';
import {
  BrandLogo,
  CustomHeader,
  CustomInput,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useResponsiveLayout } from '../../utils/responsive';

const businessSchema = z.object({
  name: z.string().trim().min(2, 'Business name is required'),
  ownerName: z.string().trim().min(2, 'Owner name is required'),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, 'Valid mobile number required'),
  email: z.string().trim().email('Valid business email required').or(z.literal('')),
  address: z.string().trim().min(4, 'Business address is required'),
  state: z.string().trim(),
  pinCode: z.string().trim(),
  gstin: z.string().trim(),
});

type BusinessForm = z.infer<typeof businessSchema>;

export function BusinessRegistrationScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const { user, registerBusiness, logout, loading, error } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BusinessForm>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: '',
      ownerName: user?.fullName ?? '',
      mobile: user?.mobile ?? '',
      email: user?.email ?? '',
      address: '',
      state: '',
      pinCode: '',
      gstin: '',
    },
  });

  const onSubmit = async (values: BusinessForm) => {
    await registerBusiness(values);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Business Setup"
        subtitle="Step 2 of 2 • Register Your Printer Shop"
        leftAccessory={<BrandLogo size={36} variant="primary" />}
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
            <Text style={[styles.intro, { color: colors.textSecondary }]}>
              These details appear on GST invoices, thermal receipts, and repair
              job cards.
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
              name="name"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Business Name"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="Apex Printer Sales & Service"
                  leftIcon={<Building2 size={18} color={colors.textSecondary} />}
                  error={errors.name?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="ownerName"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Owner Name"
                  required
                  value={value}
                  onChangeText={onChange}
                  placeholder="Rajesh Sharma"
                  leftIcon={<User size={18} color={colors.textSecondary} />}
                  error={errors.ownerName?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="mobile"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Business Mobile"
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
              name="email"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Business Email"
                  value={value}
                  onChangeText={onChange}
                  placeholder="billing@apexprinters.in"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  leftIcon={<Mail size={18} color={colors.textSecondary} />}
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="address"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="Shop Address"
                  required
                  multiline
                  value={value}
                  onChangeText={onChange}
                  placeholder="Shop 12, Tech Plaza, Main Market"
                  leftIcon={<MapPin size={18} color={colors.textSecondary} />}
                  error={errors.address?.message}
                />
              )}
            />

            <View style={styles.row}>
              <View style={styles.flex}>
                <Controller
                  control={control}
                  name="state"
                  render={({ field: { onChange, value } }) => (
                    <CustomInput
                      label="State"
                      value={value}
                      onChangeText={onChange}
                      placeholder="Maharashtra"
                    />
                  )}
                />
              </View>
              <View style={styles.flex}>
                <Controller
                  control={control}
                  name="pinCode"
                  render={({ field: { onChange, value } }) => (
                    <CustomInput
                      label="PIN Code"
                      value={value}
                      onChangeText={onChange}
                      placeholder="400001"
                      keyboardType="number-pad"
                    />
                  )}
                />
              </View>
            </View>

            <Controller
              control={control}
              name="gstin"
              render={({ field: { onChange, value } }) => (
                <CustomInput
                  label="GSTIN (Optional)"
                  value={value}
                  onChangeText={onChange}
                  placeholder="27ABCDE1234F1Z5"
                  autoCapitalize="characters"
                  leftIcon={<FileBadge size={18} color={colors.textSecondary} />}
                />
              )}
            />

            <PrimaryButton
              title="Complete Setup & Launch App"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
            />

            <SecondaryButton
              title="Sign Out"
              tone="danger"
              onPress={() => logout()}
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
    minWidth: 0,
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
  intro: {
    ...typography.body,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  errorBox: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.caption,
  },
});
