import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  CustomHeader,
  CustomInput,
  PrimaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation, route }: Props) {
  const { colors } = useAppTheme();
  const { resetPassword } = useAuthStore();
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (newPassword.length < 6) {
      setFeedback({ ok: false, msg: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirm) {
      setFeedback({ ok: false, msg: 'Passwords do not match.' });
      return;
    }
    setLoading(true);
    const res = await resetPassword(route.params.email, newPassword);
    setLoading(false);
    if (!res.ok) {
      setFeedback({ ok: false, msg: res.error ?? 'Reset failed.' });
      return;
    }
    setFeedback({
      ok: true,
      msg: 'Password updated successfully. You can now sign in.',
    });
    setTimeout(() => navigation.navigate('Login'), 800);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Reset Password"
        subtitle={route.params.email}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.card,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <CustomInput
            label="New Password"
            required
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 6 characters"
            secureTextEntry
            leftIcon={<Lock size={18} color={colors.textSecondary} />}
          />

          <CustomInput
            label="Confirm New Password"
            required
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Re-enter new password"
            secureTextEntry
            leftIcon={<Lock size={18} color={colors.textSecondary} />}
          />

          {feedback ? (
            <View
              style={[
                styles.box,
                {
                  backgroundColor: feedback.ok
                    ? colors.successSoft
                    : colors.dangerSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.boxText,
                  { color: feedback.ok ? colors.success : colors.danger },
                ]}
              >
                {feedback.msg}
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            title="Update Password"
            onPress={handleReset}
            loading={loading}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: spacing.xl,
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  box: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
  boxText: {
    ...typography.caption,
  },
});
