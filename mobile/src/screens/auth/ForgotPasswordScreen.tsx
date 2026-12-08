import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Mail } from 'lucide-react-native';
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

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const { requestPasswordReset } = useAuthStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim().includes('@')) {
      setStatus({ ok: false, message: 'Enter a valid registered email address.' });
      return;
    }
    setLoading(true);
    const res = await requestPasswordReset(email);
    setStatus(res);
    setLoading(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Forgot Password"
        subtitle="Recover account access"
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
          <Text style={[styles.desc, { color: colors.textSecondary }]}>
            Enter your registered email address to receive a password reset
            verification.
          </Text>

          <CustomInput
            label="Registered Email"
            required
            value={email}
            onChangeText={setEmail}
            placeholder="owner@printershop.in"
            autoCapitalize="none"
            keyboardType="email-address"
            leftIcon={<Mail size={18} color={colors.textSecondary} />}
          />

          {status ? (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: status.ok
                    ? colors.successSoft
                    : colors.dangerSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: status.ok ? colors.success : colors.danger },
                ]}
              >
                {status.message}
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            title="Verify Email"
            onPress={handleSubmit}
            loading={loading}
          />

          {status?.ok ? (
            <SecondaryButton
              title="Proceed to Reset Password"
              onPress={() =>
                navigation.navigate('ResetPassword', { email: email.trim() })
              }
            />
          ) : null}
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
  desc: {
    ...typography.body,
  },
  statusBox: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
  statusText: {
    ...typography.caption,
  },
});
