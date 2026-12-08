import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useResponsiveLayout } from '../../utils/responsive';

export interface CustomModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  variant?: 'sheet' | 'dialog';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function CustomModal({
  visible,
  onClose,
  title,
  subtitle,
  variant = 'sheet',
  children,
  footer,
}: CustomModalProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();

    const modalBottomPad =
      variant === 'sheet'
        ? Math.max(insets.bottom + spacing.md, spacing.xl)
        : 0;
    const modalSafeMaxHeight = Math.min(
      layout.modalMaxHeight,
      Math.max(
        320,
        layout.height -
          insets.top -
          Math.max(insets.bottom, spacing.md) -
          spacing.lg,
      ),
    );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType={variant === 'sheet' ? 'slide' : 'fade'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[
          styles.backdrop,
          variant === 'dialog' && [
            styles.dialogBackdrop,
            {
              paddingHorizontal: layout.isSmallPhone
                ? spacing.md
                : spacing.xl,
            },
          ],
          { backgroundColor: colors.overlay },
        ]}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          style={styles.dismissLayer}
        />

        <View
          style={[
            styles.surface,
            shadows.elevated,
            variant === 'sheet'
              ? [styles.sheetSurface, { paddingBottom: modalBottomPad }]
              : styles.dialogSurface,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              maxHeight: modalSafeMaxHeight,
              maxWidth: layout.modalMaxWidth,
            },
          ]}
        >
          {variant === 'sheet' ? (
            <View
              style={[styles.handle, { backgroundColor: colors.border }]}
            />
          ) : null}

          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.borderSubtle,
                paddingHorizontal: layout.cardPadding,
              },
            ]}
          >
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {title}
              </Text>
              {subtitle ? (
                <Text
                  style={[styles.subtitle, { color: colors.textSecondary }]}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.background },
              ]}
            >
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={[
              styles.bodyContent,
              { padding: layout.cardPadding },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          {footer ? (
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.borderSubtle,
                  paddingHorizontal: layout.cardPadding,
                },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dialogBackdrop: {
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  dismissLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  surface: {
    width: '100%',
    alignSelf: 'center',
    borderWidth: 1,
  },
  sheetSurface: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  dialogSurface: {
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.h3,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    gap: spacing.md,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
});
