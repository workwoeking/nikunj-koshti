import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Bell, CheckCheck } from 'lucide-react-native';
import { CustomHeader, EmptyState, StatusBadge } from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import { formatDisplayDate } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';

export function NotificationsScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { notifications, markNotificationRead, markAllNotificationsRead } =
    useBusinessStore();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Notifications"
        subtitle={`${notifications.filter(n => !n.isRead).length} unread`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          notifications.length > 0 ? (
            <TouchableOpacity
              onPress={() => markAllNotificationsRead()}
              style={styles.markAll}
            >
              <CheckCheck size={16} color={colors.primary} />
              <Text style={[styles.markText, { color: colors.primary }]}>
                Read All
              </Text>
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          layout.containerStyle,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: layout.stackBottomPadding,
          },
        ]}
      >
        {notifications.length === 0 ? (
          <EmptyState
            title="All Caught Up"
            description="Repair alerts, payment receipts, low-stock warnings, and sync notifications appear here."
            icon={<Bell size={26} color={colors.primary} />}
          />
        ) : (
          notifications.map(item => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              onPress={() => markNotificationRead(item.id)}
              style={[
                styles.card,
                shadows.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: item.isRead ? colors.border : colors.primary,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>
                  {item.title}
                </Text>
                {!item.isRead ? (
                  <StatusBadge label="NEW" variant="primary" />
                ) : null}
              </View>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                {item.body}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {formatDisplayDate(item.createdAt)}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: spacing.lg, gap: spacing.md },
  markAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  markText: { ...typography.caption, fontWeight: '700' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.subtitle, flex: 1 },
  body: { ...typography.body },
  meta: { ...typography.micro, marginTop: 2 },
});
